# Mohammad Amin Arab

[Portfolio](https://maarab-sfu.github.io/) · [Project data](content/projects.json) · [Paper data](content/publications.json)

This repository publishes the checked-in HTML from the root of `master` on GitHub Pages. The static pages work without a server-side application, package install or Jekyll. The RDIAS comparison slider and fingerprint example use local JavaScript.

## Add a project

1. Put a wide project cover in `images/` (a 2:1 WebP works well). You can also omit the image.
2. Add an object to the array in [content/projects.json](content/projects.json). The file order controls the gallery order. Use a new, stable slug with lowercase letters, numbers and hyphens.
3. Run the build and checks below and commit the JSON, images and generated HTML together. The project gets its own URL at `/projects/<slug>/`, a card and a sitemap entry.

```json
{
  "slug": "my-project",
  "title": "Project name",
  "subtitle": "The task in a few words",
  "summary": "What can someone do with it?",
  "tags": ["Python", "PyTorch"],
  "status": "In development",
  "sections": [
    ["The problem", "What made it difficult?"],
    ["My approach", "What did I implement?"],
    ["Evaluation", "What did I measure and under what conditions?"]
  ]
}
```

Optional keys include `image` (a filename), `code` (an HTTPS repository URL), `report` (an HTTPS URL), `table` (a small results table placed `after` a named section), `demo` (a local path or HTTPS URL) and `paper` (a publication slug). Linking a paper supplies the paper and code links automatically. All text values are plain text. To remove a project, also remove its generated directory or redirect the old URL.

## Preview and publish

Use Python 3.9 or later from the repository root. On Windows, `py` can replace `python`.

```sh
python build.py
python check.py
python -m http.server 8000 --bind 127.0.0.1
```

Visit [the local site](http://127.0.0.1:8000/) and check both wide and narrow layouts. Stop the server with Ctrl+C. The pages use site-root paths, so opening HTML directly from disk will miss assets. Review the generated changes and push them to `master` to publish. Check the Pages deployment in GitHub Actions.

## Other edits

- **CV** — Replace `files/CV.pdf` without renaming it. The header, about section and old CV routes use this path.
- **Papers** — Update [content/publications.json](content/publications.json). For a submission use only `slug`, `title`, `year`, `status` and `summary`. After publication remove `status` and add `venue`, `authors`, `doi` and optionally `code`. Keep unpublished PDFs outside this public repository.
- **Introduction, experience, contact and availability** — Edit [templates/home.html](templates/home.html). The shared navigation is in [templates/layout.html](templates/layout.html). Update profile metadata in [build.py](build.py) if necessary.
- **Layout and colors** — Edit [assets/style.css](assets/style.css) directly. The typography is local. The homepage comparison uses the original and edited lake images from Figure 1 of RDIAS. Without JavaScript they appear side by side.
- **Legacy links** — Update the redirects in [build.py](build.py) if URLs change. The old demo URL now provides a standalone dHash example. It does not contact an external model endpoint.
- **TEMPO demo** — Edit [templates/tempo-demo.html](templates/tempo-demo.html). `scripts/make_demo.py` in the TEMPO repository creates `media/tempo-answers.json` and `media/tempo-bus.mp4`.
- **Attribution** — See [credits](templates/credits.html), the [Inter license](assets/fonts/OFL.txt) and the original theme's [license](LICENSE).

Rebuild after editing templates, metadata or content. The checks cover internal routes, fragments, icons, assets, sitemap entries and submitted-paper links. They do not test the availability of third-party services.
