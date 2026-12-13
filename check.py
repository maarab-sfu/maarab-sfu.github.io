"""Verify local routes and static assets after running build.py."""
import json
import re
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parent
SITE = "https://maarab-sfu.github.io"
refs = []
anchors = {}


class Check(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.headings = 0
        self.redirect = False

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if "id" in data:
            assert data["id"] not in self.ids, (self.path, data["id"])
            self.ids.add(data["id"])
        if tag == "h1":
            self.headings += 1
        if tag == "img":
            assert "alt" in data and "height" in data and "width" in data, self.path
        for key in ("href", "src"):
            if key in data:
                refs.append((self.path, data[key]))
        if tag == "meta" and data.get("property") == "og:image":
            refs.append((self.path, data["content"]))
        if tag == "meta" and data.get("http-equiv") == "refresh":
            self.redirect = True
            refs.append((self.path, data["content"].split("url=")[1]))


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


for path in ROOT.rglob("*.html"):
    rel = path.relative_to(ROOT).as_posix()
    if rel.startswith("templates/"):
        continue
    check = Check(rel)
    check.feed(read(rel))
    assert check.redirect or check.headings == 1, rel
    anchors[rel] = check.ids

for svg in ROOT.rglob("*.svg"):
    anchors[svg.relative_to(ROOT).as_posix()] = {n.attrib["id"] for n in ET.parse(svg).iter() if "id" in n.attrib}

for loc in ET.parse(ROOT / "sitemap.xml").iterfind(".//{*}loc"):
    refs.append(("sitemap.xml", loc.text))
for item in re.findall(r"url\(([^)]+)\)", read("assets/style.css")):
    refs.append(("assets/style.css", item.strip("'\"")))
for src, link in refs:
    target = urlsplit(urljoin(f"{SITE}/{src}", link))
    assert target.scheme in {"https", "mailto"}, (src, link)
    if target.netloc != urlsplit(SITE).netloc:
        continue
    path = target.path.lstrip("/")
    if (ROOT / path).is_dir():
        path = (Path(path) / "index.html").as_posix()
    assert (ROOT / path).is_file(), (src, link)
    if target.fragment:
        assert target.fragment in anchors[path], (src, link)
for path in ["images/lake-original.webp", "images/lake-edited.webp", "files/CV.pdf", "images/flexmark.webp", "media/tempo-answers.json", ".nojekyll"]:
    assert (ROOT / path).is_file(), path

home = read("index.html")
json.loads(re.search(r'<script type="application/ld\+json">(.+?)</script>', home)[1])
for paper in json.loads(read("content/publications.json")):
    if "status" in paper:
        part = home.split(f'id="{paper["slug"]}"')[1].split("</article>")[0]
        assert "href=" not in part, paper["slug"]
for project in json.loads(read("content/projects.json")):
    assert f'href="/projects/{project["slug"]}/"' in home
print(f"Checked {len(refs)} references, including internal paths, fragments and SVG icons.")
print("Local checks passed. External links were checked for scheme only.")
