"""Optional: rebuild the local PDF font from the Google Fonts Noto Sans SC variable TTF."""
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

font = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": 450})
# fontkit may use short loca (2-byte units) for a small PDF subset.
# Align individual glyphs in the input too, otherwise odd lengths truncate offsets.
font["glyf"].padding = 4
for name_id, value in [(1, "Mind Sans"), (2, "Regular"), (4, "Mind Sans Regular"), (6, "MindSans-Regular")]:
    font["name"].setName(value, name_id, 3, 1, 0x409)
dest = Path(__file__).resolve().parents[1] / "public" / "MindSans.ttf"
font.save(dest)
assert all(n % 4 == 0 for n in TTFont(dest)["loca"].locations)
