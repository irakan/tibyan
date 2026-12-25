# Render pages of a scanned PDF to PNG for reading (al-Yasir). Run with:
#   uv run --python 3.14 --with pymupdf python pipeline/py/render_pages.py <pdf> <outdir> <first> <last> [dpi]
import sys, pathlib
import fitz  # PyMuPDF

pdf, out, first, last = sys.argv[1], pathlib.Path(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
dpi = int(sys.argv[5]) if len(sys.argv) > 5 else 110
out.mkdir(parents=True, exist_ok=True)
doc = fitz.open(pdf)
print(f"{doc.page_count} pages")
for i in range(first, min(last, doc.page_count) + 1):
    target = out / f"p{i:04d}.png"
    if target.exists():
        continue
    pix = doc[i - 1].get_pixmap(dpi=dpi, colorspace=fitz.csGRAY)
    pix.save(target)
print("done")
