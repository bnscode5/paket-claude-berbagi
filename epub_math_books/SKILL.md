# EPUB Math Books

## Prepare the EPUB source

- Start from the chapter manuscript and its Markdown Pilihan Ganda file in the chapter folder, such as `naskah-pro.md` and `pg-epub.md`.

- Run `make_epub_source.py` on those two files and save the output as the EPUB source, because the PDF manuscript holds raw LaTeX blocks that EPUB cannot use.

```bash
python3 ~/workspace/buku-matematika/epub/make_epub_source.py naskah-pro.md pg-epub.md > epub-source.md
```

- Check that the prepared source still holds the Pilihan Ganda questions and the figure images, because the script drops any raw LaTeX block it does not recognise.

- Keep the chapter figures as files beside the manuscript, because the script turns figure blocks into Markdown images that point at those files.

## Build with MathJax SVG formulas

- Build with `pandoc` and the EPUB pipeline in `~/workspace/buku-matematika/epub/`, using `epub_math_filter.py` as the filter, `epub_callouts.lua` for callout titles and `epub.css` for styling.

```bash
pandoc epub-source.md -o book.epub --filter ~/workspace/buku-matematika/epub/epub_math_filter.py --lua-filter ~/workspace/buku-matematika/epub/epub_callouts.lua --css ~/workspace/buku-matematika/epub/epub.css
```

- Never ship Pandoc default MathML output, because most EPUB readers render it garbled.

- Let the filter turn every formula into an inline MathJax SVG, including standalone align environments inside callout divs, because Pandoc parses those as raw TeX rather than Math nodes.

- Leave `tex2svg.js` under `~/workspace/tools/mathjax/` in place, because the filter calls it through node to render each formula.

- Remember that the EPUB writer drops empty attribute values, so keep the rewrite of an empty space glyph path to `d="M0 0"` in `tex2svg.js`.

## Verify before you upload

- Unzip the built EPUB into a fresh temp folder before you upload it anywhere, because every check below runs on the unpacked files.

```bash
unzip -o book.epub -d /tmp/epub-check
grep -r "<math" /tmp/epub-check
```

- Search the unpacked files for `<math` and rebuild when you find any, because a match means MathML leaked into the output.

- Parse every XHTML file as XML and check every file for repeated id values, then rebuild when any file fails either check, because a strict ingestor refuses malformed XHTML and Google Play Books rejects uploads with duplicate ids.

```python
import glob
import re
import xml.etree.ElementTree as ET
from collections import Counter

for path in glob.glob("/tmp/epub-check/**/*.xhtml", recursive=True):
    ET.parse(path)
    ids = re.findall(r'id="([^"]+)"', open(path, encoding="utf-8").read())
    dupes = [i for i, n in Counter(ids).items() if n > 1]
    print(path, dupes or "ok")
```

- Confirm the Pilihan Ganda section and the diagrams are present in the unpacked files before you call the EPUB ready.

- Treat any failed check as a build failure and fix the pipeline or the source, then rebuild and verify again, because an upload is not a verification step.

## Upload and confirm

- Ask the user to sign in to Google Play Books himself, because the library lives under his own account and you never guess a rejected password.

- Upload the verified EPUB through `browser.browse` and carry the file path and the chapter title into the browser task.

- Open the uploaded book after processing finishes and confirm it reads cleanly before you report the upload as done.

- Re-run the verification checks when processing fails, starting with duplicate ids, because that failure already rejected one chapter twice.

## Available connectors

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Websites

- [Google Play Books](https://play.google.com/books) for uploading the verified EPUB and checking that it processes and opens. Carry the EPUB file path and the chapter title into `browser.browse` and verify the book opens and reads cleanly there.

## Alternatives for better results

- Build the PDF edition first with the `pdf_muse` skill when the chapter content is still changing, because the PDF build catches content and figure problems before you spend time on the EPUB pipeline.

- Reuse the same pipeline files and the same checks for the next chapter, because the pipeline already holds the fixes for the failures this book hit.
