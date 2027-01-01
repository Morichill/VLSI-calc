"""Run from the repository root with 'python tests/plotter_pdf_geometry.py chrome'.

Requires the assembled ICECREM.html, Playwright, Chrome and pypdf. The
offline browser renders to memory. No operating system print jobs are sent.
"""
import hashlib
from io import BytesIO
from itertools import product
import json
import math
from pathlib import Path
import re

from pypdf import PdfReader
from science import studio


MM = 25.4 / 72
MARGIN = 12
LIMITS = dict(line_mm=.02, text_mm=.02, pen_mm=.001, font_mm=.02, length_mm=.02)
EX8 = json.loads(Path(__file__).with_name("plotter_gdi.json").read_bytes())["ex8.ice"][-1]


def fixed_clock(row):
    if row[0] == "TEXTOUT":
        if re.fullmatch(r"\d\d:\d\d:\d\d", row[4]):
            return row[:4] + ["09:46:59"]
        if re.fullmatch(r"[ \d]\d-[A-Z]{3}-\d\d", row[4]):
            return row[:4] + ["21-JAN-98"]
    return row


def verify_trace(job):
    """Canonicalise only the live clock and viewport to match the Win386 test."""
    viewport = [row.copy() for row in job["viewport"]]
    dots = [math.floor((job[k]-2*MARGIN)*job["dpi"]/25.4) for k in ("width", "height")]
    assert dots == [job["w"], job["h"]]
    assert viewport[2] == ["SETVIEWPORTEXT", 1, job["w"], -job["h"]]
    assert viewport[3] == ["SETVIEWPORTORG", 1, 0, job["h"]]
    viewport[2][2:] = [2196, -3224]
    viewport[3][3] = 3224
    events = dict(sheet=job["sheet"], primitives=list(map(fixed_clock, job["primitives"])),
                  viewport=viewport)
    data = json.dumps(events, separators=(",", ":")).encode()
    assert hashlib.sha256(data).hexdigest() == EX8["sha256"]


def original_marks(job):
    """Project verified GDI coordinates directly into A4 millimetres."""
    dot = 25.4 / job["dpi"]
    width, height = job["w"]*dot, job["h"]*dot
    if job["mode"] == "screen":
        sx, sy = width / 1900, height / 2500
    else:
        sx = sy = min(width/2000, height/2600)
    palette = [row[3] for row in job["sheet"] if row[0] == "CREATEPEN"]
    previous, pen, vertical = None, 0, False
    for op, dc, *args in job["primitives"]:
        if dc != 1:
            continue
        if op == "SELECTOBJECT":
            handle = args[0]
            if handle in (8, 9):
                vertical = handle == 9
            else:
                pen = palette[handle-1]
            continue
        x, y = args[:2]
        point = MARGIN + width/2 + (x-950)*sx, MARGIN + height/2 - (y-1250)*sy
        if op == "TEXTOUT":
            along, across = (sy, sx) if vertical else (sx, sy)
            yield dict(point=point, text=args[2], angle=90*vertical, color=0,
                       font=70*across, length=16*along*len(args[2]))
            continue
        if op == "LINETO":
            yield {"point": point, "from": previous, "width": max(dot, min(sx, sy)), "color": pen}
        previous = point


def vectors(page):
    """Chromium emits one stroked path or one BT...ET section per SVG object."""
    marks, labels = [], []
    resources = page["/Resources"]
    top = float(page.mediabox.height)
    colors, stroke, label = {}, {}, {}
    width = None

    def inspect(op, args, matrix, _text_matrix):
        nonlocal width
        a, b, c, d, x, y = matrix

        def point(u=0, v=0):
            return (x + a*u + c*v)*MM, (top - y - b*u - d*v)*MM

        if op in (b"RG", b"rg"):
            colors[op] = sum(round(v*255) << (8*i) for i, v in enumerate(args))
        elif op == b"gs":
            width = resources["/ExtGState"][args[0]].get("/LW")
        elif op == b"m":
            # A zero-length SVG path is a single 'm S' without an 'l'.
            stroke["from"] = stroke["point"] = point(*args)
        elif op == b"l":
            stroke["point"] = point(*args)
        elif op == b"S":
            marks.append(dict(stroke, color=colors[b"RG"], width=width*math.hypot(a, b)*MM))
        elif op == b"BT":
            label.clear()
            label.update(shift=0, glyphs=0)
        elif op == b"Tf":
            font_id, font = args
            face = resources["/Font"][font_id]
            assert face["/Encoding"] == "/Identity-H", "expected two-byte glyphs"
            widths = face["/DescendantFonts"][0].get_object()["/W"]
            assert len(widths) == 3, "expected a single fixed-pitch range"
            label["advance"] = widths[2]*font/1000
            label["font"] = font*math.hypot(c, d)*MM
        elif op == b"Tm":
            # The SVG text origin is in the outer transform. The baseline
            # offset in the sixth Tm entry is specific to the installed font.
            assert list(args[:5]) == [1, 0, 0, -1, 0] and args[5] > 0
        elif op == b"Td":
            label["shift"] += args[0]
        elif op == b"Tj":
            # Last chunk may hold the whole label, or just its final glyph.
            count = len(args[0].original_bytes)//2
            label["glyphs"] += count
            label["length"] = (label["shift"]+label["advance"]*count)*math.hypot(a, b)*MM
        elif op == b"ET":
            marks.append(dict(label, point=point(), angle=math.degrees(math.atan2(b, a)),
                              color=colors[b"rg"]))

    def collect(value, *_):
        if value.strip():
            labels.append(value)

    page.extract_text(visitor_operand_before=inspect, visitor_text=collect)
    for mark, value in zip((m for m in marks if "font" in m), labels, strict=True):
        mark["text"] = value
    return marks


def check(page, job):
    verify_trace(job)
    assert abs(float(page.mediabox.width)*MM - job["width"]) < .6
    assert abs(float(page.mediabox.height)*MM - job["height"]) < .6
    stats = dict.fromkeys(LIMITS, 0)
    stats.update(strokes=0, zero=0, labels=0, glyphs=0)

    def error(key, value):
        stats[key] = max(stats[key], abs(value))

    for pdf, raw in zip(vectors(page), original_marks(job), strict=True):
        line = "from" in raw
        assert line == ("from" in pdf)
        assert pdf["color"] == raw["color"]
        if line:
            stats["strokes"] += 1
            stats["zero"] += raw["from"] == raw["point"]
            error("line_mm", math.dist(pdf["from"], raw["from"]))
            error("line_mm", math.dist(pdf["point"], raw["point"]))
            error("pen_mm", pdf["width"] - raw["width"])
            continue
        stats["labels"] += 1
        stats["glyphs"] += pdf["glyphs"]
        # pypdf may insert a separator between text objects on the same line.
        assert pdf["text"] in (raw["text"], " "+raw["text"])
        assert pdf["glyphs"] == len(raw["text"])
        assert abs(pdf["angle"] - raw["angle"]) < .001
        error("text_mm", math.dist(pdf["point"], raw["point"]))
        error("length_mm", pdf["length"] - raw["length"])
        error("font_mm", pdf["font"] - raw["font"])
    for key, limit in LIMITS.items():
        assert stats[key] < limit, (key, stats[key], limit)
    return stats


def capture(page, mode, direction, dpi):
    page.click("#printing")
    page.click("#vecOpen")
    page.select_option("#vecSource", "gdi")
    page.select_option("#vecSize", "A4")
    page.select_option("#vecMode", mode)
    page.select_option("#vecDir", direction)
    page.select_option("#vecDpi", str(dpi))
    page.fill("#vecMargin", str(MARGIN))
    with page.expect_download() as job_file:
        page.click("#vecExport")
    job = json.loads(job_file.value.path().read_bytes())["job"]
    assert job["mode"] == mode and job["dpi"] == dpi and job["margin"] == MARGIN
    size = (210, 297) if direction == "portrait" else (297, 210)
    assert (job["width"], job["height"]) == size
    page.evaluate("window.queued = false")
    page.click("#vecPrint")
    assert page.evaluate("window.queued")
    page.emulate_media(media="print")
    page.evaluate("document.fonts.ready")
    raw = page.pdf(prefer_css_page_size=True, print_background=True)
    page.emulate_media(media="screen")
    page.evaluate("document.body.classList.remove('printSheet')")
    pdf = PdfReader(BytesIO(raw))
    assert len(pdf.pages) == 1 and b"/Subtype /Image" not in raw
    return check(pdf.pages[0], job)


if __name__ == "__main__":
    with studio() as p:
        p.set_default_timeout(30000)
        p.wait_for_function("!worker && current && current.gdi && current.hpgl")
        p.evaluate("window.print=()=>window.queued=true")
        results = []
        for options in product(("fit", "screen"), ("portrait", "landscape"), (96, 300, 600)):
            print(*options, flush=True)
            results.append(capture(p, *options))
    for key in results[0]:
        aggregate = max if key in LIMITS else sum
        print(key, round(aggregate(r[key] for r in results), 8))
