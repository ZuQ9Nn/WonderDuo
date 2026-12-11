# Title screen pictures: the key art (9:16) and the logo (trimmed to its pixels). Usage: ART_PYLIB=... python3 build_title.py
import lib, build
from build import *
src = os.path.join(lib.ROOT, 'Assets/imags/temp/art/source_backup/')
art = Image.open(os.path.join(lib.ROOT, 'art/source/title_package.jpeg')).convert('RGB')
art.resize((720, 1280), Image.LANCZOS).save(build.OUT + 'title_bg.jpg', quality=88)
logo = Image.open(src + 'title_logo.png').convert('RGBA')
box = logo.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
logo = logo.crop(box)
logo = logo.resize((1024, round(logo.height * 1024 / logo.width)), Image.LANCZOS)
logo.save(build.OUT + 'title_logo.png', optimize=True)
print(box, logo.size)
