#!/usr/bin/env python3
"""Generate the academic CV (LaTeX -> PDF) from the content/ directory.

Pipeline: content JSON -> load -> validate -> aggregate -> render LaTeX
          -> cv/generated/cv-<locale>.tex -> XeLaTeX/Tectonic -> website/public/cv/cv-<locale>.pdf

The output follows the RenderCV-style layout defined in cv/templates/cv.tex
(twocolentry / onecolentry / highlights environments).

Usage:
    python3 cv/scripts/generate_cv.py --locale en
    python3 cv/scripts/generate_cv.py --locale all --no-compile

Only the Python standard library is used. Content files are never modified.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
TEMPLATE = ROOT / "cv" / "templates" / "cv.tex"
GENERATED = ROOT / "cv" / "generated"
PUBLIC_CV = ROOT / "website" / "public" / "cv"
SITE_CONFIG = ROOT / "website" / "site.json"

DEFAULT_LOCALE = "en"

MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sep", "Oct", "Nov", "Dec"]
MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
               "October", "November", "December"]

LABELS = {
    "en": {
        "education": "Education",
        "experience": "Experience",
        "research_projects": "Research Projects",
        "additional_projects": "Additional Relevant Projects",
        "publications": "Publications",
        "awards": "Honors and Awards",
        "activities": "Activities",
        "teaching": "Teaching",
        "present": "Present",
        "advisor": "Advisor",
        "gpa": "GPA",
        "etc": "etc",
        "accept_rate": "Accept Rate",
        "in": "in",
        "and": "and",
        "last_updated": "Last updated in {month} {year}",
        "cv_title": "{name} CV",
        "scope": {"international": "International", "domestic": "Domestic"},
        "service_category": {
            "conference-committee": "Conference Committee",
            "program-committee": "Program Committee",
            "organizing-committee": "Organizing Committee",
            "journal-reviewer": "Journal Reviewer",
            "conference-reviewer": "Conference Reviewer",
            "editorial-board": "Editorial Board",
            "workshop-organizer": "Workshop Organizer",
            "community": "Community Service",
            "other": "Other Activities",
        },
        "status": {
            "accepted": "Accepted",
            "to-appear": "To appear",
            "in-press": "In press",
            "under-review": "Under review",
            "preprint": "Preprint",
        },
    },
    "ko": {
        "education": "학력",
        "experience": "경력",
        "research_projects": "연구 프로젝트",
        "additional_projects": "기타 프로젝트",
        "publications": "논문",
        "awards": "수상",
        "activities": "학술 활동",
        "teaching": "강의",
        "present": "현재",
        "advisor": "지도교수",
        "gpa": "GPA",
        "etc": "등",
        "accept_rate": "채택률",
        "in": "in",
        "and": "and",
        "last_updated": "최종 수정 {year}년 {month_num}월",
        "cv_title": "{name} CV",
        "scope": {"international": "국제", "domestic": "국내"},
        "service_category": {
            "conference-committee": "학술대회 위원회",
            "program-committee": "프로그램 위원회",
            "organizing-committee": "조직 위원회",
            "journal-reviewer": "학술지 심사위원",
            "conference-reviewer": "학술대회 심사위원",
            "editorial-board": "편집 위원회",
            "workshop-organizer": "워크숍 조직",
            "community": "커뮤니티 활동",
            "other": "기타 활동",
        },
        "status": {
            "accepted": "게재 승인",
            "to-appear": "게재 예정",
            "in-press": "인쇄 중",
            "under-review": "심사 중",
            "preprint": "프리프린트",
        },
    },
}

SERVICE_ORDER = list(LABELS["en"]["service_category"].keys())

# Korean font candidates tried in order (first installed one wins).
HANGUL_FONTS = ["Noto Serif CJK KR", "Noto Sans CJK KR", "Nanum Myeongjo", "Apple SD Gothic Neo", "UnBatang"]


class CVError(Exception):
    """Raised for invalid content or compilation failures."""


# --------------------------------------------------------------------------
# Loading
# --------------------------------------------------------------------------
def read_json(path: Path):
    try:
        with path.open(encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        raise CVError(f"{path.relative_to(ROOT)}: file not found")
    except json.JSONDecodeError as exc:
        raise CVError(f"{path.relative_to(ROOT)}: invalid JSON ({exc})")


def load_content() -> dict:
    def optional(path: Path, key: str):
        return read_json(path)[key] if path.exists() else []

    # All publication files live directly in content/publications/ (type is a field inside each file).
    publications = [(path, read_json(path)) for path in sorted((CONTENT / "publications").glob("*.json"))]

    return {
        "profile": (CONTENT / "home" / "profile.json", read_json(CONTENT / "home" / "profile.json")),
        "education": optional(CONTENT / "home" / "education.json", "education"),
        "experience": optional(CONTENT / "home" / "experience.json", "experience"),
        "teaching": optional(CONTENT / "home" / "teaching.json", "teaching"),
        "projects": optional(CONTENT / "research" / "projects.json", "projects"),
        "publications": publications,
        "awards": [(p, read_json(p)) for p in sorted((CONTENT / "awards").glob("*.json"))],
        "service": optional(CONTENT / "academic-service" / "academic-service.json", "activities"),
    }


# --------------------------------------------------------------------------
# Validation (fields the CV relies on; full schema checks: npm run validate:data)
# --------------------------------------------------------------------------
def validate(data: dict) -> None:
    errors: list[str] = []

    def need(obj, dotted: str, where: str):
        node = obj
        for part in dotted.split("."):
            if not isinstance(node, dict) or node.get(part) in (None, ""):
                errors.append(f"{where}: missing required field '{dotted}'")
                return
            node = node[part]

    profile_path, profile = data["profile"]
    need(profile, "name.en", str(profile_path.relative_to(ROOT)))

    checks = {
        "education": ("degree.en", "institution.en"),
        "experience": ("position.en", "organization.en", "start.year"),
        "teaching": ("role", "course", "organization", "start_date"),
        "projects": ("title.en", "start.year", "category"),
        "service": ("role", "organization", "year", "category"),
    }
    for key, fields in checks.items():
        for item in data[key]:
            if include(item):
                for field in fields:
                    need(item, field, f"{key}[{item.get('id')}]")
    for path, pub in data["publications"]:
        if include(pub):
            for field in ("title.en", "venue.name", "venue.full_name", "publication.year", "type"):
                need(pub, field, str(path.relative_to(ROOT)))
            if not pub.get("authors"):
                errors.append(f"{path.relative_to(ROOT)}: 'authors' must not be empty")
    for path, award in data["awards"]:
        if include(award):
            for field in ("name.en", "organization.en", "date.year"):
                need(award, field, str(path.relative_to(ROOT)))

    if errors:
        raise CVError("CV content validation failed:\n" + "\n".join(f"  - {e}" for e in errors))


# --------------------------------------------------------------------------
# Text helpers
# --------------------------------------------------------------------------
def include(record) -> bool:
    cv = record.get("cv") if isinstance(record, dict) else None
    return bool(cv and cv.get("include", False))


_LATEX_SPECIAL = {
    "\\": r"\textbackslash{}",
    "&": r"\&",
    "%": r"\%",
    "$": r"\$",
    "#": r"\#",
    "_": r"\_",
    "{": r"\{",
    "}": r"\}",
    "~": r"\textasciitilde{}",
    "^": r"\textasciicircum{}",
}
_LATEX_RE = re.compile("|".join(re.escape(k) for k in _LATEX_SPECIAL))


_TEX_QUOTES = {"\u2018": "`", "\u2019": "'", "\u201c": "``", "\u201d": "''"}


def tex(value) -> str:
    """Escape LaTeX special characters in plain text.

    Curly quotes become TeX quote ligatures so they always use the Latin font
    (the Korean font would otherwise render them full-width).
    """
    if value is None:
        return ""
    text = _LATEX_RE.sub(lambda m: _LATEX_SPECIAL[m.group()], str(value))
    return "".join(_TEX_QUOTES.get(ch, ch) for ch in text)


def tex_url(url: str) -> str:
    return url.replace("\\", "").replace("%", r"\%").replace("#", r"\#").replace("{", "").replace("}", "")


def tex_quotes(text: str) -> str:
    """Turn straight double quotes into TeX quotes: "x" -> ``x''."""
    return re.sub(r'"([^"]*)"', r"``\1''", text)


_MD_LINK = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
_MD_BOLD = re.compile(r"\*\*(.+?)\*\*")
_MD_ITALIC = re.compile(r"(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])")


def tex_markdown(text: str) -> str:
    """Escape text and convert a small Markdown subset (links, **bold**, *italic*)."""
    if not text:
        return ""
    out, last = [], 0
    for m in _MD_LINK.finditer(text):
        out.append(_inline(text[last : m.start()]))
        out.append(r"\href{%s}{%s}" % (tex_url(m.group(2)), _inline(m.group(1))))
        last = m.end()
    out.append(_inline(text[last:]))
    return re.sub(r"\s*\n\s*\n\s*", r" \\newline ", "".join(out).strip())


def _inline(text: str) -> str:
    escaped = tex_quotes(tex(text))
    escaped = _MD_BOLD.sub(r"\\textbf{\1}", escaped)
    escaped = _MD_ITALIC.sub(r"\\textit{\1}", escaped)
    return escaped


class Localizer:
    def __init__(self, locale: str):
        self.locale = locale
        self.labels = LABELS.get(locale, LABELS[DEFAULT_LOCALE])

    def text(self, value) -> str:
        """Pick the current language from a language-keyed object, falling back to English."""
        if value is None:
            return ""
        if isinstance(value, str):
            return value
        own = value.get(self.locale)
        if own:
            return own
        return value.get(DEFAULT_LOCALE) or ""

    def items(self, value) -> list[str]:
        """Language-keyed list with English fallback."""
        if not value:
            return []
        return value.get(self.locale) or value.get(DEFAULT_LOCALE) or []

    def ym(self, d) -> str:
        if not d:
            return ""
        if not d.get("month"):
            return str(d["year"])
        if self.locale == "ko":
            return f"{d['year']}.{d['month']:02d}"
        return f"{MONTHS_SHORT[d['month'] - 1]} {d['year']}"

    def period(self, start, end, open_ended=True) -> str:
        begin = self.ym(start)
        if end:
            finish = self.ym(end)
            if finish == begin:
                return begin
        elif open_ended:
            finish = self.labels["present"]
        else:
            return begin
        return f"{begin} – {finish}" if begin else finish

    def month_year(self, year, month) -> str:
        if not month:
            return str(year)
        if self.locale == "ko":
            return f"{year}.{month:02d}"
        return f"{MONTHS_LONG[month - 1]} {year}"

    def day_range(self, start_iso: str, end_iso: str | None) -> str:
        """2024-09-05..2024-09-06 -> 'September 5–6, 2024'."""
        y1, m1, d1 = map(int, start_iso.split("-"))
        if not end_iso or end_iso == start_iso:
            y2, m2, d2 = y1, m1, d1
        else:
            y2, m2, d2 = map(int, end_iso.split("-"))
        if self.locale == "ko":
            first = f"{y1}.{m1:02d}.{d1:02d}"
            if (y2, m2, d2) == (y1, m1, d1):
                return first
            return f"{first} – {y2}.{m2:02d}.{d2:02d}" if y2 != y1 else f"{first} – {m2:02d}.{d2:02d}"
        name1, name2 = MONTHS_LONG[m1 - 1], MONTHS_LONG[m2 - 1]
        if (y2, m2, d2) == (y1, m1, d1):
            return f"{name1} {d1}, {y1}"
        if y1 != y2:
            return f"{name1} {d1}, {y1} – {name2} {d2}, {y2}"
        if m1 != m2:
            return f"{name1} {d1} – {name2} {d2}, {y1}"
        return f"{name1} {d1}–{d2}, {y1}"


def ym_key(d) -> int:
    return d["year"] * 100 + (d.get("month") or 0) if d else 0


# --------------------------------------------------------------------------
# RenderCV-style building blocks (environments defined in cv/templates/cv.tex)
# --------------------------------------------------------------------------
def section(title: str, entries: list[str], gap: str = "0.2 cm") -> str:
    entries = [e for e in entries if e]
    if not entries:
        return ""
    joined = f"\n\n        \\vspace{{{gap}}}\n\n".join(entries)
    return f"    \\section{{{tex(title)}}}\n\n{joined}\n\n"


def highlights(items: list[str]) -> str:
    if not items:
        return ""
    body = "\n".join(f"                \\item {item}" for item in items)
    return (
        "        \\vspace{0.10 cm}\n"
        "        \\begin{onecolentry}\n"
        "            \\begin{highlights}\n"
        f"{body}\n"
        "            \\end{highlights}\n"
        "        \\end{onecolentry}"
    )


def twocol(right: str, left: str, below: str = "") -> str:
    entry = f"        \\begin{{twocolentry}}{{\n            {right}\n        }}\n            {left}\\end{{twocolentry}}"
    return entry + ("\n\n" + below if below else "")


# --------------------------------------------------------------------------
# Sections
# --------------------------------------------------------------------------
def render_contact(profile, loc: Localizer) -> str:
    cv = profile.get("cv") or {}
    items = []
    place = ", ".join(x for x in (loc.text(profile.get("affiliation")), loc.text(profile.get("location"))) if x)
    if place:
        items.append(r"\mbox{%s}" % tex(place))
    email = cv.get("email") or profile.get("email")
    if email:
        if re.fullmatch(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", email):
            items.append(r"\mbox{\hrefWithoutArrow{mailto:%s}{%s}}" % (email, tex(email)))
        else:
            items.append(r"\mbox{%s}" % tex(email))
    links = profile.get("links") or {}
    keys = cv.get("links") if cv.get("links") is not None else [k for k, v in links.items() if v]
    for key in keys:
        url = links.get(key)
        if url and url.startswith("http"):
            display = re.sub(r"^https?://(www\.)?", "", url).rstrip("/")
            items.append(r"\mbox{\hrefWithoutArrow{%s}{%s}}" % (tex_url(url), tex(display)))
    separator = "%\n        \\kern 5.0 pt%\n        \\AND%\n        \\kern 5.0 pt%\n        "
    return "        " + separator.join(items) + "%"


def render_education(data, loc: Localizer) -> str:
    labels = loc.labels
    items = [e for e in data["education"] if include(e)]
    items.sort(key=lambda e: (ym_key(e.get("end")) or 999999, ym_key(e.get("start"))), reverse=True)
    entries = []
    for e in items:
        bullets = []
        coursework = loc.items(e.get("coursework"))
        gpa = e.get("gpa")
        if gpa or coursework:
            line = r"\mbox{[%s %s]} " % (labels["gpa"], tex(gpa)) if gpa else ""
            if coursework:
                line += tex(", ".join(coursework)) + f", {labels['etc']}"
            bullets.append(line.strip())
        bullets += [tex_markdown(h) for h in loc.items(e.get("highlights"))]
        entries.append(
            twocol(
                tex(loc.period(e.get("start"), e.get("end"))),
                r"\textbf{%s}, %s" % (tex(loc.text(e["institution"])), tex(loc.text(e["degree"]))),
                highlights(bullets),
            )
        )
    return section(labels["education"], entries, gap="0.10 cm")


def render_experience(data, loc: Localizer) -> str:
    labels = loc.labels
    items = [e for e in data["experience"] if include(e) and e.get("type") != "teaching"]
    items.sort(key=lambda e: (ym_key(e.get("end")) or 999999, ym_key(e.get("start"))), reverse=True)
    entries = []
    for e in items:
        left = r"\textbf{%s}, %s" % (tex(loc.text(e["position"])), tex(loc.text(e["organization"])))
        advisor = loc.text(e.get("advisor"))
        location = loc.text(e.get("location"))
        if advisor:
            left += f" -- {tex(labels['advisor'])}: {tex(advisor)}"
        elif location:
            left += f" -- {tex(location)}"
        bullets = [tex_markdown(h) for h in loc.items(e.get("highlights"))]
        if not bullets and loc.text(e.get("description")):
            bullets = [tex_markdown(loc.text(e["description"]))]
        entries.append(twocol(tex(loc.period(e["start"], e.get("end"))), left, highlights(bullets)))
    return section(labels["experience"], entries)


def render_projects(data, loc: Localizer, category: str) -> str:
    entries = []
    for p in data["projects"]:
        if not include(p) or p.get("category") != category:
            continue
        title = r"\textbf{%s}" % tex(loc.text(p["title"]))
        code = (p.get("links") or {}).get("code")
        if code:
            title += r" \href{%s}{[git]}" % tex_url(code)
        bullets = [tex_markdown(h) for h in loc.items(p.get("highlights"))]
        role = loc.text(p.get("role"))
        if role:
            tag = (r"\textbf{[%s]}" if p.get("lead") else r"\mbox{[%s]}") % tex(role)
            bullets = [f"{tag} {bullets[0]}"] + bullets[1:] if bullets else [tag]
        entries.append(twocol(tex(loc.period(p["start"], p.get("end"))), title, highlights(bullets)))
    return section(loc.labels[f"{category}_projects"], entries)


def owner_names(profile) -> set[str]:
    names = {profile["name"].get("en", ""), profile["name"].get("ko", "")}
    names.update(profile.get("author_aliases", []))
    return {n.lower() for n in names if n}


def render_authors(pub, owners: set[str], loc: Localizer) -> str:
    corresponding = pub.get("author_roles", {}).get("corresponding_author", False)
    names = []
    for author in pub["authors"]:
        name = tex(author)
        if author.lower() in owners:
            name = r"\SY{%s}" % name
            if corresponding:
                name += "$^{*}$"
        names.append(name)
    if len(names) == 1:
        return names[0]
    if len(names) == 2:
        return f"{names[0]} {loc.labels['and']} {names[1]}"
    return ", ".join(names[:-1]) + f", {loc.labels['and']} {names[-1]}"


def render_publications(data, loc: Localizer, owners: set[str]) -> str:
    labels = loc.labels
    pubs = [pub for _, pub in data["publications"] if include(pub)]
    pubs.sort(
        key=lambda p: (-p["publication"]["year"], -(p["publication"].get("month") or 0), p["title"]["en"])
    )
    if not pubs:
        return ""
    items = []
    for pub in pubs:
        info = pub["publication"]
        if pub["type"] == "journal":
            # Standard citation order: Journal, vol. X, no. Y, pp. A--B, Month Year
            parts = [tex(pub["venue"]["full_name"])]
            if info.get("volume") not in (None, ""):
                parts.append(f"vol. {tex(info['volume'])}")
            if info.get("issue") not in (None, ""):
                parts.append(f"no. {tex(info['issue'])}")
            if info.get("pages"):
                parts.append("pp. " + tex(info["pages"]).replace("-", "--"))
            parts.append(tex(loc.month_year(info["year"], info.get("month"))))
            where = ", ".join(parts)
        else:
            where = r"\textit{%s %s}" % (tex(pub["venue"]["name"]), info["year"])
        title = tex(loc.text(pub["title"]))
        links = pub.get("links") or {}
        target = links.get("paper") or (f"https://doi.org/{links['doi']}" if links.get("doi") else "")
        if target.startswith("http"):
            title = r"\href{%s}{%s}" % (tex_url(target), title)
        line = r"%s, ``%s'' %s %s." % (render_authors(pub, owners, loc), title, labels["in"], where)
        status = info.get("status")
        if status and status != "published":
            line += f" ({tex(labels['status'].get(status, status))})"
        metrics = pub.get("metrics") or {}
        notes = []
        acceptance = metrics.get("acceptance")
        if acceptance:
            percent = acceptance.get("percent")
            if percent is None:
                percent = round(acceptance["accepted"] * 100 / acceptance["submitted"])
            percent_text = f"{percent:g}" if isinstance(percent, float) else str(percent)
            notes.append(
                r"%s: %s\%% (%d/%d)" % (tex(labels["accept_rate"]), percent_text, acceptance["accepted"], acceptance["submitted"])
            )
        if metrics.get("impact"):
            notes.append(tex(metrics["impact"]))
        if notes:
            line += r" -- \textbf{%s}" % "; ".join(notes)
        items.append(f"                \\item {line} \\\\")
    body = (
        "        \\begin{samepage}\n"
        "            \\begin{onecolentry}\n"
        "            \\begin{enumerate}\n"
        + "\n".join(items)
        + "\n            \\vspace{0.2 cm}\n"
        "            \\end{enumerate}\n"
        "        \\end{onecolentry}\n"
        "        \\end{samepage}"
    )
    return f"    \\section{{{tex(labels['publications'])}}}\n{body}\n\n"


def render_awards(data, loc: Localizer) -> str:
    awards = [a for _, a in data["awards"] if include(a)]
    awards.sort(key=lambda a: ym_key(a.get("end") or a["date"]), reverse=True)
    entries = []
    for a in awards:
        when = loc.period(a["date"], a.get("end"), open_ended=False)
        detail = ", ".join(x for x in (loc.text(a["organization"]), loc.text(a.get("description"))) if x)
        entries.append(
            twocol(tex(when), r"\textbf{%s}" % tex_quotes(tex(loc.text(a["name"]))), r"\entrydetail{%s}" % tex_markdown(detail))
        )
    return section(loc.labels["awards"], entries, gap="0.15 cm")


def render_grouped(title: str, groups: list[tuple[str, list[str]]]) -> str:
    entries = [twocol("", r"\textbf{%s}" % tex(name), highlights(items)) for name, items in groups if items]
    return section(title, entries, gap="0.10 cm")


def render_activities(data, loc: Localizer) -> str:
    labels = loc.labels
    acts = [a for a in data["service"] if include(a)]
    acts.sort(key=lambda a: (a["year"], a.get("month") or 0, a.get("start_date") or ""), reverse=True)
    groups: dict[tuple, list[str]] = {}
    for a in acts:
        scope = a.get("scope")
        category = a.get("category", "other")
        key = (scope or "", category)
        when = loc.month_year(a["year"], a.get("month"))
        groups.setdefault(key, []).append(
            f"{tex(loc.text(a['role']))}: {tex(loc.text(a['organization']))}, {tex(when)}"
        )
    ordered = sorted(groups.items(), key=lambda kv: (kv[0][0] != "international", SERVICE_ORDER.index(kv[0][1])))
    named = []
    for (scope, category), items in ordered:
        name = labels["service_category"][category]
        if scope:
            name = f"{labels['scope'][scope]} {name}"
        named.append((name, items))
    return render_grouped(labels["activities"], named)


def render_teaching(data, loc: Localizer) -> str:
    items = [t for t in data["teaching"] if include(t)]
    items.sort(key=lambda t: t["start_date"], reverse=True)
    groups: dict[str, list[str]] = {}
    for t in items:
        groups.setdefault(loc.text(t["role"]), []).append(
            ", ".join(
                tex(x)
                for x in (loc.text(t["course"]), loc.text(t["organization"]), loc.day_range(t["start_date"], t.get("end_date")))
                if x
            )
        )
    return render_grouped(loc.labels["teaching"], list(groups.items()))


def render_language_setup(locale: str) -> str:
    if locale != "ko":
        return ""
    chain = "{}"
    for font in reversed(HANGUL_FONTS):
        chain = r"{\IfFontExistsTF{%s}{\setmainhangulfont{%s}\setsanshangulfont{%s}}%s}" % (font, font, font, chain)
    return "\\usepackage{xetexko}\n" + chain[1:-1]


def build_replacements(data, locale: str) -> dict[str, str]:
    loc = Localizer(locale)
    labels = loc.labels
    _, profile = data["profile"]
    name = loc.text(profile["name"])
    today = date.today()
    return {
        "LANGUAGE_SETUP": render_language_setup(locale),
        "PDF_TITLE": tex(labels["cv_title"].format(name=name)),
        "NAME": tex(name),
        "CONTACT": render_contact(profile, loc),
        "LAST_UPDATED": tex(
            labels["last_updated"].format(month=MONTHS_LONG[today.month - 1], month_num=today.month, year=today.year)
        ),
        "EDUCATION": render_education(data, loc),
        "EXPERIENCE": render_experience(data, loc),
        "RESEARCH_PROJECTS": render_projects(data, loc, "research"),
        "ADDITIONAL_PROJECTS": render_projects(data, loc, "additional"),
        "PUBLICATIONS": render_publications(data, loc, owner_names(profile)),
        "AWARDS": render_awards(data, loc),
        "ACTIVITIES": render_activities(data, loc),
        "TEACHING": render_teaching(data, loc),
    }


_PLACEHOLDER = re.compile(r"@@([A-Z_]+)@@")


def render_template(replacements: dict[str, str]) -> str:
    """Fill @@NAME@@ placeholders. Comment lines (starting with %) are left untouched."""
    template = TEMPLATE.read_text(encoding="utf-8")
    lines = template.splitlines(keepends=True)
    is_comment = lambda line: line.lstrip().startswith("%")
    used = {name for line in lines if not is_comment(line) for name in _PLACEHOLDER.findall(line)}
    unknown = used - replacements.keys()
    if unknown:
        raise CVError(f"{TEMPLATE.relative_to(ROOT)}: unknown placeholder(s): {', '.join(sorted(unknown))}")
    return "".join(
        line if is_comment(line) else _PLACEHOLDER.sub(lambda m: replacements[m.group(1)], line) for line in lines
    )


# --------------------------------------------------------------------------
# Compilation
# --------------------------------------------------------------------------
ENGINES = ("xelatex", "tectonic")


def resolve_engine(requested: str) -> str:
    """'auto' picks xelatex, falling back to tectonic (also XeTeX-based)."""
    candidates = ENGINES if requested == "auto" else (requested,)
    for engine in candidates:
        if shutil.which(engine):
            return engine
    raise CVError(
        f"No LaTeX engine found ({', '.join(candidates)}). Install a TeX distribution with XeLaTeX "
        "(macOS: `brew install --cask mactex-no-gui` or `brew install tectonic`; "
        "Ubuntu: `apt install texlive-xetex texlive-lang-korean`), "
        "or rerun with --no-compile to only generate the .tex file."
    )


def compile_pdf(tex_path: Path, engine: str) -> Path:
    outdir = tex_path.parent
    if engine == "tectonic":
        commands = [["tectonic", "--keep-logs", "--outdir", str(outdir), str(tex_path)]]
    else:
        # Two passes so page references settle.
        cmd = [engine, "-interaction=nonstopmode", "-halt-on-error", f"-output-directory={outdir}", str(tex_path)]
        commands = [cmd, cmd]
    for cmd in commands:
        result = subprocess.run(cmd, cwd=outdir, capture_output=True, text=True, errors="replace")
        if result.returncode != 0:
            log_path = tex_path.with_suffix(".log")
            log = log_path.read_text(errors="replace") if log_path.exists() else ""
            lines = (log or (result.stdout + "\n" + result.stderr)).splitlines()
            excerpt = []
            for i, line in enumerate(lines):
                if line.startswith("!") or line.startswith("error:"):
                    excerpt.extend(lines[i : i + 6])
                    excerpt.append("")
            detail = "\n".join(excerpt[:40]) or "\n".join(lines[-30:])
            raise CVError(
                f"{engine} failed for {tex_path.relative_to(ROOT)} (log: {log_path.relative_to(ROOT)}):\n{detail}"
            )
    pdf = tex_path.with_suffix(".pdf")
    if not pdf.exists():
        raise CVError(f"{engine} finished but {pdf.relative_to(ROOT)} was not produced")
    return pdf


def generate(locale: str, data: dict, compile_: bool, engine: str | None) -> None:
    GENERATED.mkdir(parents=True, exist_ok=True)
    tex_path = GENERATED / f"cv-{locale}.tex"
    tex_path.write_text(render_template(build_replacements(data, locale)), encoding="utf-8")
    print(f"✔  wrote {tex_path.relative_to(ROOT)}")
    if not compile_:
        return
    pdf = compile_pdf(tex_path, engine)
    PUBLIC_CV.mkdir(parents=True, exist_ok=True)
    target = PUBLIC_CV / f"cv-{locale}.pdf"
    shutil.copyfile(pdf, target)
    print(f"✔  published {target.relative_to(ROOT)} ({engine})")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--locale", default="en", help="en, ko, or all (default: en)")
    parser.add_argument("--no-compile", action="store_true", help="only generate the .tex files")
    parser.add_argument(
        "--engine", default="auto", choices=("auto", *ENGINES), help="LaTeX engine (default: auto = xelatex, else tectonic)"
    )
    args = parser.parse_args()

    site = read_json(SITE_CONFIG)
    supported = site.get("supported_locales", ["en"])
    locales = supported if args.locale == "all" else [args.locale]
    for locale in locales:
        if locale not in supported or locale not in LABELS:
            print(f"✖  unsupported locale '{locale}' (choose from: {', '.join(supported)}, all)", file=sys.stderr)
            return 2

    try:
        data = load_content()
        validate(data)
        engine = None if args.no_compile else resolve_engine(args.engine)
        for locale in locales:
            generate(locale, data, compile_=not args.no_compile, engine=engine)
    except CVError as exc:
        print(f"✖  {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
