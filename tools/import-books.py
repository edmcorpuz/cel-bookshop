"""
Turn one of Dan's Word manuscripts into book data for the nook (stdlib only).

  python tools/import-books.py <book.docx> <slug> "<Title>" ["<Subtitle>"] [--prepend intro.docx] [--author "Name & Name"]

Writes src/data/books/<slug>.json: { title, subtitle, author, blocks }, where each
block is a paragraph, "# " + chapter heading, or "## " + section heading.
Front matter (Word template placeholders, cover lines, TOC-styled contents) is
dropped: content starts at the first real heading. Chapters that appear twice
in a row are kept once. The site lays the blocks out into pages itself.
"""
import html
import json
import re
import sys
import zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'src' / 'data' / 'books'


def paragraphs(docx: Path):
    """(style, text) for every non-empty paragraph."""
    with zipfile.ZipFile(docx) as z:
        xml = z.read('word/document.xml').decode('utf8')
    for p in re.findall(r'<w:p[ >].*?</w:p>', xml, flags=re.S):
        style = re.search(r'<w:pStyle w:val="([^"]+)"', p)
        # w:tab / w:br inside a run become spaces so words don't glue together
        p = re.sub(r'<w:(tab|br)\b[^>]*/>', '<w:t> </w:t>', p)
        text = re.sub(r'\s+', ' ', html.unescape(''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p)))).strip()
        if text:
            yield (style.group(1) if style else ''), text


CHAPTER = re.compile(r'^(chapter\s+(\d+|[a-z]+)\b|introduction\b|epilogue$|about the author$|part \d+\b)', re.I)


def is_heading_style(style: str):
    return style.lower().startswith(('heading', 'title'))


def blocks(docx: Path):
    paras = list(paragraphs(docx))
    # If the manuscript uses Word heading styles, trust only those: a plain-text
    # table of contents ("Chapter 1: The Mysterious Girl6") must not become chapters.
    has_styles = any(is_heading_style(s) and CHAPTER.match(t) for s, t in paras)
    out, started = [], False
    for style, text in paras:
        if (text.startswith('[') and text.endswith(']')) or style.lower().startswith('toc'):
            continue  # Word template placeholder, or a TOC1/TOCHeading table-of-contents line
        styled = is_heading_style(style)
        is_chapter = (styled if has_styles else CHAPTER.match(text)) and len(text) < 120
        if is_chapter:
            started = True
            # "Chapter 1Customer Service…" → "Chapter 1: Customer Service…"
            text = re.sub(r'^(Chapter \d+)\s*:?\s*(?=\S)', r'\1: ', text)
            out.append('# ' + text)
        elif started:
            numbered = re.match(r'^\d{1,2}\.\s+\S', text) and len(text.split()) <= 16  # "3. How Brand Stories…"
            short_heading = len(text.split()) <= 9 and not re.search(r'[.!?:;,"”]$', text)
            out.append(('## ' if numbered or short_heading else '') + text)
    return dedupe_chapters(out)


def dedupe_chapters(bs):
    """Drop a chapter that repeats the previous one word for word."""
    chapters, cur = [], []
    for b in bs:
        if b.startswith('# ') and cur:
            chapters.append(cur)
            cur = []
        cur.append(b)
    if cur:
        chapters.append(cur)
    kept = [c for i, c in enumerate(chapters) if i == 0 or c != chapters[i - 1]]
    return [b for c in kept for b in c]


def take_option(argv, name, default=None):
    if name not in argv:
        return argv, default
    i = argv.index(name)
    return argv[:i] + argv[i + 2 :], argv[i + 1]


def main(argv):
    argv, prepend = take_option(argv, '--prepend')
    argv, author = take_option(argv, '--author', 'Dan Beaulieu')
    prepend = Path(prepend) if prepend else None
    src, slug, title = Path(argv[0]), argv[1], argv[2]
    subtitle = argv[3] if len(argv) > 3 else ''
    body = blocks(src)
    if prepend:
        intro = [t for s, t in paragraphs(prepend) if not t.lower().startswith('intro to the series')]
        body = ['# ' + intro[0].title()] + intro[1:] + body
    OUT.mkdir(parents=True, exist_ok=True)
    book = {'title': title, 'subtitle': subtitle, 'author': author, 'blocks': body}
    (OUT / f'{slug}.json').write_text(json.dumps(book, ensure_ascii=False, indent=1), encoding='utf8')
    chapters = sum(b.startswith('# ') for b in body)
    print(f'{slug}: {chapters} chapters, {sum(len(b.split()) for b in body)} words')


if __name__ == '__main__':
    # self-check of the parsing rules
    assert CHAPTER.match('Chapter Two: Why Factory 5.0') and not CHAPTER.match('Conclusion')
    assert re.sub(r'^(Chapter \d+)\s*:?\s*(?=\S)', r'\1: ', 'Chapter 1Customer Service') == 'Chapter 1: Customer Service'
    assert dedupe_chapters(['# A', 'x', '# A', 'x', '# B', 'y']) == ['# A', 'x', '# B', 'y']
    main(sys.argv[1:])
