"""Turns pages of a PDF into pictures.
   python pdf_pictures.py file.pdf output-folder [scale] [first] [last]   (needs: pip install pypdfium2 pillow)"""
import os, sys
import pypdfium2 as pdfium

source, folder = sys.argv[1:3]
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.5
pdf = pdfium.PdfDocument(source)
first = int(sys.argv[4]) if len(sys.argv) > 4 else 1
last = int(sys.argv[5]) if len(sys.argv) > 5 else len(pdf)
os.makedirs(folder, exist_ok=True)
for number in range(first, min(last, len(pdf)) + 1):
    pdf[number - 1].render(scale=scale).to_pil().convert("RGB").save(os.path.join(folder, f"{number:03d}.jpg"), quality=88)
print(len(pdf), "pages")
