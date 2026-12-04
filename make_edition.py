"""Tailor a copy of the portfolio while preserving the original hero and cards."""
from pathlib import Path
import argparse
import re

ORIGINAL = "https://swk0218.github.io/Portfolio/"
EDITION = "https://swk0218.github.io/for-openai/"
HIGHLIGHTS = ("odyssey-oled", "qled-18", "thepremiere-8k", "ark", "ballie")
ABOUT = """<div class="about-text">
<p>At Samsung Electronics, I’ve spent over a decade helping people see what new display technologies can do. I design visual identities and brand guidelines, then work with global agencies and studios on launch photography, graphics and film.</p>
<p>I also lead a small team using generative AI in our image and film production. I’d like to bring that experience to OpenAI and help people in Korea discover how AI fits into their everyday lives.</p>
</div>"""
LABEL_CSS = """/* The edition credit sits directly below the existing name. */
body nav .logo .edition-credit {
  display: block;
  margin-top: .1rem;
  font-size: .75rem;
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: .01em;
  opacity: .76;
}
"""

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected one occurrence of {old[:80]!r}")
    return text.replace(old, new, 1)

def replace_file(path, text):
    # Replace the directory entry so a source copy can safely share media inodes.
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)

def common_markup(text, prefix):
    # Metadata needs absolute URLs. Page and gallery assets are local to this copy.
    text = re.sub(r'(<meta\b[^>]*?\bcontent=")' + re.escape(ORIGINAL),
                  lambda m: m[1] + EDITION, text)
    text = text.replace(ORIGINAL + "assets/", prefix + "assets/")
    text = replace_once(text, ">Wonkyoung Seo</a>",
                        '>Wonkyoung Seo\n<span class="edition-credit">For OpenAI</span></a>')
    text = text.replace("type-system.css?v=20261111e", "type-system.css?v=20261204a")
    return text

def home_markup(text):
    text = common_markup(text, "")
    text = replace_once(text, "<title>Wonkyoung Seo</title>", "<title>Wonkyoung Seo — For OpenAI</title>")
    for key in ("og:title", "twitter:title"):
        text = replace_once(text, f'{key}" content="Wonkyoung Seo"', f'{key}" content="Wonkyoung Seo — For OpenAI"')
    text = replace_once(text, "const originalSrc = cleanSrc.startsWith('assets/projects/') ? `" + ORIGINAL + "${src}` : src;\n            const safeSrc = escapeAttribute(originalSrc);",
                        "const safeSrc = escapeAttribute(src);")
    section = re.search(r'<section class="highlights-section"[^>]*>.*?</section>', text, re.S).group()
    cards = re.findall(r'<div class="project-card">.*?\n</div>\n</div>', section, re.S)
    if len(cards) != len(HIGHLIGHTS):
        raise ValueError("The original Highlights structure changed")
    by_slug = {re.search(r'href="projects/([^"]+)\.html"', card)[1]: card for card in cards}
    if set(by_slug) != set(HIGHLIGHTS):
        raise ValueError("The original Highlights roster changed")
    new_section = replace_once(section, "\n".join(cards), "\n".join(by_slug[s] for s in HIGHLIGHTS))
    text = replace_once(text, section, new_section)
    text, count = re.subn(r'<div class="about-text">.*?</div>', lambda m: ABOUT, text, count=1, flags=re.S)
    if count != 1 or ORIGINAL in text:
        raise ValueError("Could not prepare the standalone home page")
    return text

def apply(site):
    index = site / "index.html"
    replace_file(index, home_markup(index.read_text()))
    projects = sorted((site / "projects").glob("*.html"))
    if len(projects) != 26:
        raise ValueError(f"Unexpected project count: {len(projects)}")
    for page in projects:
        new_text = common_markup(page.read_text(), "../")
        if ORIGINAL in new_text:
            raise ValueError(f"Unresolved original URL in {page.name}")
        replace_file(page, new_text)
    css = site / "assets/type-system.css"
    replace_file(css, css.read_text().rstrip() + "\n\n" + LABEL_CSS)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("site", type=Path)
    apply(parser.parse_args().site)
