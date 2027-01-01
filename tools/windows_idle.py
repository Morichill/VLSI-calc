"""Measure a Windows Studio process tree on an inactive, private desktop.

Run in a separate Python process with pywin32 and psutil installed. The window
is shown and then minimized on the test desktop. We do not switch desktops.
No debugger, user project, process-wide Job limit or machine settings are used.
"""

import argparse
from collections import defaultdict
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
import tempfile
import time

import psutil
import uuid
import win32service
import win32api
import win32con
import win32event
import win32gui as gui
import win32process as proc


if __package__:
    from .idle_summary import STEP, check_timing
else:
    from idle_summary import STEP, check_timing


def role(process, root):
    if process.pid == root:
        return "browser"
    try:
        flags = process.cmdline()
    except psutil.AccessDenied:
        return "unknown"
    for kind in ("renderer", "gpu-process", "utility", "crashpad-handler", "zygote"):
        if "--type=" + kind in flags:
            return kind
    return "other"


def sample(root, roles):
    begin = time.perf_counter()
    rows, skipped = {}, []
    parent = psutil.Process(root)
    for process in [parent, *parent.children(recursive=True)]:
        pid = process.pid
        try:
            identity = f"{pid}:{process.create_time():.6f}"
            if identity not in roles:
                roles[identity] = role(process, root)
            times = process.cpu_times()
            private = process.memory_info().private
            if not process.is_running():
                raise psutil.NoSuchProcess(pid)
            rows[identity] = dict(
                pid=pid,
                role=roles[identity],
                privateBytes=private,
                cpus=process.cpu_affinity(),
                user=times.user,
                system=times.system,
            )
        except (psutil.NoSuchProcess, psutil.AccessDenied) as exc:
            skipped.append(dict(pid=pid, reason=type(exc).__name__))
    return dict(
        at=begin,
        scanMs=round((time.perf_counter() - begin) * 1000, 3),
        active=len(rows),
        privateBytes=sum(row["privateBytes"] for row in rows.values()),
        rows=rows,
        skipped=skipped,
    )


def interval(old, new):
    before, after = old["rows"], new["rows"]
    elapsed = new["at"] - old["at"]
    added, gone = sorted(after.keys() - before.keys()), sorted(before.keys() - after.keys())
    deltas = {}
    grouped = defaultdict(lambda: dict(user=0.0, system=0.0, privateBytes=0, matched=0))
    for identity, row in after.items():
        group = grouped[row["role"]]
        group["privateBytes"] += row["privateBytes"]
        if identity not in before:
            continue
        delta = {key: row[key] - before[identity][key] for key in ("user", "system", "privateBytes")}
        deltas[identity] = delta
        group["matched"] += 1
        for key in ("user", "system"):
            group[key] += delta[key]
    user = sum(r["user"] for r in deltas.values())
    system = sum(r["system"] for r in deltas.values())
    incomplete = bool(added or gone or old["skipped"] or new["skipped"])
    return dict(
        seconds=elapsed,
        user=user,
        system=system,
        percentOfOneCpu=100 * (user + system) / elapsed,
        percentOfTwoCpus=50 * (user + system) / elapsed,
        added=added,
        gone=gone,
        incompleteRoles=incomplete,
        byRole=grouped,
        processDeltas=deltas,
    )


def owned(hwnd, pid):
    return (
        hwnd
        and gui.IsWindow(hwnd)
        and proc.GetWindowThreadProcessId(hwnd)[1] == pid
        and gui.GetClassName(hwnd).startswith("Chrome_WidgetWin_")
    )


def find_window(pid):
    handles = []

    def collect(hwnd, _):
        if (
            owned(hwnd, pid)
            and not gui.GetWindow(hwnd, win32con.GW_OWNER)
            and gui.GetWindowTextLength(hwnd)
        ):
            handles.append(hwnd)
        return True

    win32api.SetLastError(0)
    try:
        gui.EnumWindows(collect, None)
    except gui.error as exc:
        # A new desktop may not have any top-level windows yet.
        if exc.winerror not in (0, 122):
            raise
    return handles[0] if len(handles) == 1 else None


def measure(exe, profile, seconds, emit, hidden=False):
    cpus = psutil.Process().cpu_affinity()[:2]
    if len(cpus) != 2:
        raise RuntimeError("Two logical CPUs required")
    handle = hwnd = pid = None
    roles = {}
    phases = ('hidden',) if hidden else ('visible', 'minimized')

    def alive():
        return (
            win32event.WaitForSingleObject(handle, 0) == win32event.WAIT_TIMEOUT
            and proc.GetExitCodeProcess(handle) == 259
        )  # STILL_ACTIVE

    def wait_until(deadline):
        while (remaining := deadline - time.perf_counter()) > 0:
            if (
                win32event.WaitForSingleObject(handle, max(1, int(remaining * 1000)))
                != win32event.WAIT_TIMEOUT
            ):
                raise RuntimeError("Early exit")

    def check_window(phase):
        if (
            not alive()
            or not owned(hwnd, pid)
            or bool(gui.IsWindowVisible(hwnd)) != (phase != 'hidden')
            or bool(gui.IsIconic(hwnd)) != (phase == 'minimized')
        ):
            raise RuntimeError("Unexpected window state")

    try:
        args = [str(exe), "--user-data-dir=" + str(profile), "--vlsi-compact"]
        name = "vlsi-idle-" + uuid.uuid4().hex
        desktop = win32service.CreateDesktop(name, 0, win32con.GENERIC_ALL, None)
        desktop.SetThreadDesktop()
        startup = proc.STARTUPINFO()
        startup.lpDesktop = name
        handle, thread, pid, _ = proc.CreateProcess(
            str(exe),
            subprocess.list2cmdline(args),
            None,
            None,
            False,
            proc.CREATE_SUSPENDED,
            None,
            str(exe.parent),
            startup,
        )
        try:
            psutil.Process(pid).cpu_affinity(cpus)
            proc.ResumeThread(thread)
        finally:
            thread.Close()
        emit(
            "start",
            pid=pid,
            seconds=seconds,
            cpus=cpus,
            memoryLimit=None,
            compact=True,
            windowSeconds=STEP,
            warmupSeconds=15,
            settleSeconds=10,
            cpuUnit="seconds",
            isolatedDesktop=True,
            windowMode="hidden" if hidden else "visible-minimized",
        )
        deadline = time.perf_counter() + 45
        report = time.perf_counter() + 5
        while time.perf_counter() < deadline:
            hwnd = find_window(pid)
            if hwnd and bool(gui.IsWindowVisible(hwnd)) != hidden and not gui.IsIconic(hwnd):
                break
            if time.perf_counter() >= report:
                emit("loading", window=bool(hwnd))
                report += 10
            wait_until(time.perf_counter() + 0.2)
        else:
            raise TimeoutError("No application window")
        emit("window", pid=pid)
        wait_until(time.perf_counter() + 15)
        for phase in phases:
            if phase == "minimized":
                check_window("visible")
                gui.ShowWindow(hwnd, win32con.SW_SHOWMINNOACTIVE)
                emit("minimize", pid=pid, operation="SW_SHOWMINNOACTIVE")
                wait_until(time.perf_counter() + 10)
            check_window(phase)
            prev = sample(pid, roles)
            anchor = previous_clocks = prev["at"], time.time()
            emit("baseline", phase=phase, snapshot=prev, utc=anchor[1])
            for index in range(1, seconds // (len(phases) * STEP) + 1):
                target = anchor[0] + index * STEP
                wait_until(target)
                check_window(phase)
                now = sample(pid, roles)
                clocks = now["at"], time.time()
                late_ms = round((now["at"] - target) * 1000, 3)
                try:
                    check_timing(phase, index, anchor, previous_clocks, clocks, late_ms)
                except ValueError as exc:
                    emit("timing-error", phase=phase, index=index, reason=str(exc), lateMs=late_ms)
                    raise
                emit(
                    "sample",
                    utc=clocks[1],
                    phase=phase,
                    index=index,
                    snapshot=now,
                    lateMs=late_ms,
                    delta=interval(prev, now),
                )
                prev = now
                previous_clocks = clocks
    finally:
        close = time.perf_counter()
        posted = False
        try:
            if handle and alive() and owned(hwnd, pid):
                gui.PostMessage(hwnd, win32con.WM_CLOSE, 0, 0)
                posted = True
                emit("close", pid=pid, operation="WM_CLOSE")
                while alive() and time.perf_counter() - close < 60:
                    win32event.WaitForSingleObject(handle, 50)
        finally:
            forced = bool(handle and alive())
            if handle:
                if forced:
                    try:
                        win32api.TerminateProcess(handle, 1)
                        win32event.WaitForSingleObject(handle, 10000)
                    except win32api.error as exc:
                        emit("terminate-error", winerror=exc.winerror)
                code = proc.GetExitCodeProcess(handle)
                handle.Close()
                emit(
                    "exit",
                    pid=pid,
                    code=code,
                    posted=posted,
                    forced=forced,
                    closeMs=round((time.perf_counter() - close) * 1000, 3),
                )
    return posted and not forced and code == 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exe", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("seconds", type=int)
    parser.add_argument("--hidden", action="store_true", help="Expect the test window to stay hidden")
    args = parser.parse_args()
    if not 30 <= args.seconds <= 1800 or args.seconds % (STEP if args.hidden else 2 * STEP):
        parser.error("Choose 30..1800 seconds in complete five-second intervals for each phase")
    exe = args.exe.resolve()
    if not exe.is_file() or exe.name.lower() != "vlsistudio.exe":
        parser.error("Expected VLSIStudio.exe")
    args.output.mkdir(parents=True, exist_ok=False)
    start = time.perf_counter()
    with (args.output / "idle.jsonl").open("x", encoding="utf8") as log:

        def emit(event, utc=None, **details):
            row = dict(
                event=event,
                utc=datetime.fromtimestamp(utc if utc is not None else time.time(), timezone.utc).isoformat(),
                elapsed=time.perf_counter() - start,
                **details,
            )
            log.write(json.dumps(row, separators=(",", ":"), allow_nan=False) + "\n")
            log.flush()
            print(event, round(row["elapsed"], 3), flush=True)

        try:
            with tempfile.TemporaryDirectory(
                dir=args.output.resolve(), prefix="profile-", ignore_cleanup_errors=True
            ) as folder:
                ok = measure(exe, Path(folder), args.seconds, emit, args.hidden)
            if Path(folder).exists():
                emit("profile-pending")
        except BaseException as exc:
            emit("error", kind=type(exc).__name__, winerror=getattr(exc, "winerror", None))
            raise
        return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
