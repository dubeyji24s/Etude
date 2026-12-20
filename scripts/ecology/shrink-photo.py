import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
im.thumbnail((640, 640), Image.LANCZOS)
im.save(dst, 'WEBP', quality=78, method=6)
