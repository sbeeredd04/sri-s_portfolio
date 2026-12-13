"""Rebuild public/sri_resume.pdf with uv run scripts/build-resume.py [--check].

The web page and PDF share resume.json. Role dates, titles and outcomes come
from the October 4 résumé and its evidence notes under output/resume. The
personal Software Factory example is documented in app/lib/work-history.mjs.
"""
# /// script
# requires-python = ">=3.10"
# dependencies = ["reportlab==4.4.9"]
# ///
import argparse
from datetime import datetime, timezone
from io import BytesIO
import os
import json
from pathlib import Path

import reportlab
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "app/resume/resume.json").read_text(encoding="utf8"))
OUTPUT = ROOT / "public/sri_resume.pdf"
WIDTH, HEIGHT = letter
LEFT, RIGHT = 38, WIDTH - 38
INK, MUTED, ACCENT = "#19232b", "#3d515e", "#175769"
REGULAR, BOLD = "Vera", "VeraBd"
for face in (REGULAR, BOLD):
    pdfmetrics.registerFont(TTFont(face, str(Path(reportlab.__file__).parent / "fonts" / f"{face}.ttf")))


def width(value, size, face=REGULAR):
    return pdfmetrics.stringWidth(value, face, size)


def build():
    revision = datetime.fromisoformat(DATA["revision"]).replace(hour=12, tzinfo=timezone.utc)
    os.environ["SOURCE_DATE_EPOCH"] = str(int(revision.timestamp()))
    buf = BytesIO()
    page = Canvas(buf, pagesize=letter, invariant=True, pageCompression=0)
    page.setTitle(f"{DATA['name']} - Resume")
    page.setAuthor(DATA["name"])
    page.setCreator(DATA["website"])
    page.setSubject("AI agents, harness engineering and software development")
    y = HEIGHT - 46

    def text(value, x=LEFT, size=10, face=REGULAR, color=INK, link=None):
        end = x + width(value, size, face)
        if x < LEFT - 0.1 or end > RIGHT + 0.1 or y < 29:
            raise ValueError(f"Outside one-page layout at {x:.1f}, {y:.1f}: {value}")
        page.setFillColor(HexColor(color))
        page.setFont(face, size)
        page.drawString(x, y, value)
        if link:
            page.linkURL(link, (x, y - 2, end, y + size), relative=0, thickness=0)
        return end

    def contacts(items):
        size = 9.4
        gap = 16
        span = sum(width(title, size) for title, _ in items) + gap * (len(items) - 1)
        x = (WIDTH - span) / 2
        for i, (title, url) in enumerate(items):
            if i:
                text("|", x - gap / 2 - 1.5, size, color=MUTED)
            x = text(title, x, size, color=ACCENT if url else MUTED, link=url) + gap

    def section(title):
        nonlocal y
        y -= 8
        text(title.upper(), size=9.5, face=BOLD, color=ACCENT)
        y -= 16

    def row(title, right, sub="", url=None):
        nonlocal y
        right_x = RIGHT - width(right, 9)
        end = text(title, size=10.5, face=BOLD)
        if sub:
            end = text(sub, end + 8, 9.5, color=MUTED)
        if end + 8 > right_x:
            raise ValueError(f"Overlapping heading: {title}")
        text(right, right_x, 9, color=ACCENT if url else MUTED, link=url)
        y -= 13

    def point(value):
        nonlocal y
        text("•", size=10, color=ACCENT)
        for line in simpleSplit(value, REGULAR, 10, RIGHT - LEFT - 12):
            text(line, LEFT + 12, 10)
            y -= 13
        y -= 2

    name = DATA["name"]
    text(name, (WIDTH - width(name, 26, "Times-Roman")) / 2, 26, "Times-Roman")
    y -= 19
    contacts([(DATA["location"], None), (DATA["email"], "mailto:" + DATA["email"]),
              (DATA["website"].removeprefix("https://www."), DATA["website"])])
    y -= 14
    contacts([(DATA[k].split("://")[1].removeprefix("www."), DATA[k]) for k in ("github", "linkedin")])
    y -= 10
    page.setStrokeColor(HexColor("#9bafb6"))
    page.setLineWidth(0.6)
    page.line(LEFT, y, RIGHT, y)
    y -= 9
    section("Experience")
    for job in DATA["experience"]:
        row(job["name"], job["period"])
        text(job["role"], size=10, color=MUTED)
        y -= 14
        for bullet in job["points"]:
            point(bullet)
        y -= 4

    section("Selected projects")
    for project in DATA["projects"]:
        url = project.get("source", project["href"])
        row(project["name"], url.removeprefix("https://").rstrip("/"), project["focus"], url)
        point(project["detail"])
        y -= 4

    section("Leadership and awards")
    lead = DATA["leadership"]
    row(lead["role"], lead["period"], lead["name"])
    point(lead["detail"])
    y -= 4

    award = DATA["award"]
    row(award["name"], award["source"].removeprefix("https://"), award["result"], award["source"])
    y -= 2

    section("Technical skills")
    for title, skills in DATA["skills"]:
        text(title, size=10, face=BOLD)
        text(skills, LEFT + 72, 10)
        y -= 14

    section("Education")
    edu = DATA["education"]
    row(edu["name"], edu["period"], edu["degree"])
    page.showPage()
    page.save()
    return buf.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check the committed PDF without writing it")
    args = parser.parse_args()
    pdf = build()
    if args.check:
        if OUTPUT.read_bytes() != pdf:
            raise SystemExit("Public PDF is stale. Rebuild it with uv run scripts/build-resume.py")
    else:
        OUTPUT.write_bytes(pdf)
