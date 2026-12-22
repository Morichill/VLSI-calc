"""Run offline browser regressions. Use --report for per-script JSON results."""
import argparse
import ast
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = {"science", "sheets_lab"}
BROWSER_MODULES = FIXTURES | {"playwright.sync_api"}


def browser_tests():
    for path in sorted((ROOT / "tests").glob("*.py")):
        if path.stem in FIXTURES or path.stem == "readme_images":
            continue
        tree = ast.parse(path.read_text(encoding="utf-8-sig"))
        if any(isinstance(node, ast.ImportFrom) and node.module in BROWSER_MODULES
               for node in ast.walk(tree)):
            yield path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("channel", nargs="?", default="chrome")
    parser.add_argument("--jobs", type=int, default=1)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    if args.jobs < 1:
        parser.error("--jobs must be positive")

    def run_test(path):
        start = time.monotonic()
        try:
            result = subprocess.run([sys.executable, str(path), args.channel], cwd=ROOT,
                                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=600)
            output = result.stdout.decode("utf-8", errors="replace")
            passed = result.returncode == 0
        except subprocess.TimeoutExpired:
            output = "Browser regression timed out after 600 seconds"
            passed = False
        row = dict(test=path.stem, passed=passed, seconds=round(time.monotonic() - start, 2))
        if not passed:
            row["failure"] = output[-4000:]
        print(path.stem, "PASS" if row["passed"] else output[-4000:], flush=True)
        return row

    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        rows = list(pool.map(run_test, browser_tests()))
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(dict(channel=args.channel, tests=rows),
                                          ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{sum(r['passed'] for r in rows)}/{len(rows)} passed")
    return int(any(not row["passed"] for row in rows))


if __name__ == "__main__":
    sys.exit(main())
