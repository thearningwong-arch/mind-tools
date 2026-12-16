"""Check the exported example with PyMuPDF, including the rendered ink of each CJK glyph."""
import sys
import fitz

doc = fitz.open("pdf", open(sys.argv[1], "rb").read())
page = doc[0]
assert len(doc) == 1 and not page.get_images()
assert len(page.get_drawings()) >= 22
assert page.get_fonts()
margin = float(sys.argv[2] if len(sys.argv) > 2 else 20) * 72 / 25.4
count = 0
for block in page.get_text("rawdict")["blocks"]:
    for line in block["lines"]:
        for span in line["spans"]:
            for char in span["chars"]:
                if not char["c"].strip():
                    continue
                x0, y0, x1, y1 = char["bbox"]
                assert x0 >= margin and y0 >= margin and x1 <= page.rect.width - margin and y1 <= page.rect.height - margin
                inset = .12 * (x1-x0)
                clip = fitz.Rect(x0+inset, y0+inset, x1-inset, y1-inset)
                pixels = page.get_pixmap(matrix=fitz.Matrix(5,5),clip=clip,colorspace=fitz.csGRAY).samples
                assert max(pixels)-min(pixels)>32, f"Empty glyph: {char['c']}"
                count += 1
assert count == 94, count
print(f"{count} visible glyphs within page margins, no raster images")
