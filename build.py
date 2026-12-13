"""Build static GitHub Pages files from templates and JSON with Python 3.9+."""
import json
import re
from html import escape as esc
from pathlib import Path
from string import Template
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
BASE = "https://maarab-sfu.github.io"
NAME = "Mohammad Amin Arab"
SITEMAP = []


def source(path):
    return (ROOT / path).read_text(encoding="utf-8")


def save(path, text):
    out = ROOT / path
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text.rstrip() + "\n", encoding="utf-8")


def records(name):
    items = json.loads(source(f"content/{name}.json"))
    slugs = [item["slug"] for item in items]
    if len(set(slugs)) != len(slugs) or any(not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", s) for s in slugs):
        raise ValueError(f"Invalid or duplicate slug in {name}")
    return items


def url(value):
    if not (value.startswith("https://") or value.startswith("/") and not urlsplit(value).netloc):
        raise ValueError(f"Unexpected URL {value}")
    return esc(value)


def page(path, title, description, body, *, head="", preview="portfolio.jpg", index=True):
    canonical = BASE + "/" + path.removesuffix("index.html")
    if index:
        SITEMAP.append(canonical)
    else:
        head += '<meta name="robots" content="noindex">'
    html = Template(source("templates/layout.html")).substitute(
        title=esc(title), description=esc(description), content=body,
        canonical=canonical, preview=f"{BASE}/images/{esc(preview)}", head="<!--head-->",
    )
    def icon(match):
        key = match[1]
        return f'<svg class="icon {key}" aria-hidden="true"><use href="/assets/icons.svg?v=2#{key}"></use></svg>'
    save(path, re.sub(r"(?<![\w.])@([a-z][a-z-]*)\b", icon, html).replace("<!--head-->", head))


def publication(p):
    key = p["slug"]
    actions = authors = ""
    submitted = "status" in p
    if not submitted:
        names = esc(p["authors"]).replace(NAME, f"<strong>{NAME}</strong>")
        authors = f'<p class="authors">{names}</p>'
        actions = f'<a class="link" href="{url("https://doi.org/" + p["doi"])}">Paper @up-right</a>'
        if p.get("code"):
            actions += f'<a class="link" href="{url(p["code"])}">@github Code</a>'
    summary = f'<p>{esc(p["summary"])}</p>'
    if not submitted:
        summary = f'<details><summary>Summary</summary>{summary}</details>'
    label = esc(p["status"] if submitted else p["venue"])
    state = "submitted" if submitted else "published"
    return f"""
    <article class="paper-row {state}" id="{key}">
      <div class="pub-meta"><span>{label}</span> {int(p["year"])}</div>
      <div class="paper-copy"><h3>{esc(p["title"])}</h3>{authors}{summary}</div>
      <div class="paper-links">{actions}</div>
    </article>"""


def table(t):
    head = "".join(f'<th scope="col">{esc(cell)}</th>' for cell in t["head"])
    rows = "".join("<tr>" + "".join(f"<td>{esc(cell)}</td>" for cell in row) + "</tr>" for row in t["rows"])
    return f'<table class="results"><caption>{esc(t["caption"])}</caption><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>'


def project(p, papers):
    slug = p["slug"]
    title, subtitle, summary = (esc(p[k]) for k in ("title", "subtitle", "summary"))
    image = p.get("image")
    if image and (Path(image).name != image or not (ROOT / "images" / image).is_file()):
        raise ValueError(f"Missing project image for {slug}")
    picture = f'<img src="/images/{esc(image)}" alt="" width="1024" height="507">' if image else ""
    tags = "".join(f'<li>{esc(tag)}</li>' for tag in p.get("tags", []))
    paper = papers[p["paper"]] if p.get("paper") else {}
    code = p.get("code", paper.get("code"))
    status = p.get("status") or (f'{paper["venue"]} · {paper["year"]}' if paper.get("venue") else "")
    path = f"projects/{slug}/"
    ctas = []
    if code:
        ctas.append(f'<a class="btn primary" href="{url(code)}">@github View code</a>')
    if paper.get("doi"):
        ctas.append(f'<a class="btn" href="{url("https://doi.org/" + paper["doi"])}">@paper Read paper</a>')
    if p.get("demo"):
        ctas.append(f'<a class="btn" href="{url(p["demo"])}">Try the demo @right</a>')
    if p.get("report"):
        ctas.append(f'<a class="btn" href="{url(p["report"])}">@paper Read report</a>')
    chart = p.get("table")
    if chart and chart["after"] not in [h for h, _ in p["sections"]]:
        raise ValueError(f"Unknown section for the table in {slug}")
    sections = "\n".join(f'<h2>{esc(h)}</h2><p>{esc(text)}</p>' + (table(chart) if chart and chart["after"] == h else "")
                         for h, text in p["sections"])
    body = f"""
    <article class="article container">
      <a class="link" href="/#projects">@back All projects</a>
      <div class="project-heading">
        <div>
          <span class="eyebrow">{esc(status)}</span>
          <h1>{title}</h1>
          <p class="lead">{subtitle}</p>
          <ul class="tags">{tags}</ul>
        </div>
        {picture}
      </div>
      <div class="article-body">
        <div class="actions">{" ".join(ctas)}</div>
        {sections}
        <a class="link" href="/#contact">Get in touch @right</a>
      </div>
    </article>"""
    page(path + "index.html", f'{p["title"]} — {p["subtitle"]} | {NAME}', p["summary"], body, preview=image or "portfolio.jpg")
    return f"""
    <article class="card">
      <a href="/{path}">
        <div class="cover {slug}">{picture}</div>
        <div class="card-body">
          <h3>{title} @up-right</h3>
          <p>{summary}</p>
          <ul class="tags">{tags}</ul>
        </div>
      </a>
    </article>"""


def build():
    papers = records("publications")
    by_id = {p["slug"]: p for p in papers}
    items = records("projects")
    cards = "".join(project(p, by_id) for p in items)
    pubs = "".join(publication(p) for p in papers)
    html = Template(source("templates/home.html")).substitute(projects=cards, publications=pubs)
    person = {
        "@context": "https://schema.org", "@type": "Person", "name": NAME,
        "jobTitle": "Machine Learning Engineer", "url": BASE + "/",
        "image": BASE + "/images/profile.png",
        "alumniOf": ["Simon Fraser University", "University of Tehran"],
        "sameAs": ["https://github.com/maarab-sfu", "https://www.linkedin.com/in/aminarab/",
                   "https://orcid.org/0000-0002-9708-0670", "https://scholar.google.com/citations?user=xC5cf88AAAAJ"],
    }
    page("index.html", NAME + " | Machine Learning Engineer",
         "Vancouver-based machine learning engineer and SFU PhD working on computer vision, media integrity and long-video question answering.",
         html, head='<script type="application/ld+json">' + json.dumps(person) + '</script>')
    page("Demo.html", "Image fingerprint demo | " + NAME,
         "Compare visual fingerprints before and after changes to a photo, entirely in the browser.",
         source("templates/demo.html"), head='<script type="module" src="/assets/demo.js"></script>', preview="flexmark.webp")
    page("projects/tempo/demo/index.html", "TEMPO demo: ask about a 30-minute video | " + NAME,
         "Pick a question about a 30-minute video and watch the moment that answers it.",
         source("templates/tempo-demo.html"), head='<script type="module" src="/assets/tempo-demo.js?v=2"></script>', preview="tempo-demo.webp")
    page("credits/index.html", "Credits | " + NAME, "Portfolio visual credits.", source("templates/credits.html"), index=False)
    page("404.html", "Page not found | " + NAME, "This page could not be found.",
         '<div class="article container"><span class="eyebrow">404</span><h1>Page not found</h1><p>The link may be out of date.</p><a class="link" href="/">@back Return home</a></div>', index=False)

    redirects = {
        "about/index.html": "/#about", "about.html": "/#about", "cv/index.html": "/files/CV.pdf",
        "resume/index.html": "/files/CV.pdf", "portfolio/index.html": "/#projects", "projects/index.html": "/#projects",
        "teaching/index.html": "/#about", "publications/index.html": "/#publications",
        "collection-archive/index.html": "/#publications", "sitemap/index.html": "/",
    }
    aliases = {
        "2019-BQSA-number-1": "hyperspectral", "2020-Biometrics-number-2": "biometrics",
        "2024-FlexMark-number-3": "flexmark", "2025-RDIAS-number-3": "rdias",
        "2025-RDIAS-number-4": "rdias", "2026-ImageShield-number-5": "dualmark",
    }
    for old, slug in aliases.items():
        redirects[f"publications/{old}/index.html"] = "/#" + slug
    for path, target in redirects.items():
        save(path, f'<!doctype html><html lang="en"><meta charset="utf-8"><title>{NAME}</title>'
                   f'<meta name="robots" content="noindex"><link rel="canonical" href="{BASE}{target}">'
                   f'<meta http-equiv="refresh" content="0;url={target}"><a href="{target}">Continue to {NAME}’s portfolio</a></html>')
    links = "\n".join(f"  <url><loc>{item}</loc></url>" for item in sorted(SITEMAP))
    save("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + links + '\n</urlset>')
    save("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml")
    print(f"Built {len(items)} project pages, {len(papers)} paper entries and {len(redirects)} redirects.")


if __name__ == "__main__":
    build()
