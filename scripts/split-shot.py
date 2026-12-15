# Splits a tall screenshot into chunks for review: python3 scripts/split-shot.py in.png outdir [chunk_height]
import sys, os
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
h = int(sys.argv[3]) if len(sys.argv) > 3 else 1100
os.makedirs(out, exist_ok=True)
im = Image.open(src)
base = os.path.splitext(os.path.basename(src))[0]
for i, y in enumerate(range(0, im.size[1], h)):
    im.crop((0, y, im.size[0], min(y + h, im.size[1]))).save(os.path.join(out, f"{base}-{i}.png"))
    print(os.path.join(out, f"{base}-{i}.png"))
