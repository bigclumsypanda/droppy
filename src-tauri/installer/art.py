"""Draws the Windows installer's pictures: the welcome/finish sidebar and the page header.

The app icon's drop hangs over still water. The drop is read from the icon itself
(`src-tauri/icons/app-icon.svg`), so the two cannot drift apart, and the water takes
its colors from it. Everything is flat, as the icon is: plain fills, no glow, no blur.
Both pictures stand on the installer's page color (Modern UI's own white, which
`hooks.nsh` leaves alone), and the sidebar's tint dissolves into it, so the art and
the wizard read as one surface. NSIS takes 24-bit BMPs with no alpha; the art is drawn
four times larger and scaled down so every edge stays smooth.

    python src-tauri/installer/art.py
"""

import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ICON = HERE.parent / "icons" / "app-icon.svg"
FONTS = HERE.parent.parent / "public" / "fonts"
SCALE = 4
# The pictures are saved at twice their layout size: the installer is DPI-aware and Windows
# shrinks a bigger bitmap to its control smoothly, while it would enlarge a 1x one in blocks.
SHARPNESS = 2

PAGE = (0xFF, 0xFF, 0xFF)
INK = (0x12, 0x32, 0x4F)
# How much of the drop's lighter blue the water takes, from the still surface to the middle ring.
SURFACE, RINGS = 0.08, (0.16, 0.26, 0.38, 0.52)


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


class Mark:
    """The icon's drop: its two halves as outlines with their colors, as the app icon draws them."""

    PART = re.compile(r'<g id="(tip|belly)"><path d="M([^"]+)Z" fill="#([0-9A-Fa-f]{6})"/>')

    def __init__(self, svg):
        self.parts = [(self.outline(path), self.color(fill)) for _name, path, fill in self.PART.findall(svg)]

        if len(self.parts) != 2:
            raise ValueError(f"{ICON} no longer holds the drop's two halves (the groups `tip` and `belly`)")

        xs = [x for outline, _color in self.parts for x, _y in outline]
        ys = [y for outline, _color in self.parts for _x, y in outline]
        self.centre = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
        self.height = max(ys) - min(ys)
        self.light = self.parts[1][1]
        self.deep = self.parts[0][1]

    @staticmethod
    def outline(path):
        return [tuple(float(number) for number in point.split(",")) for point in path.split(" L")]

    @staticmethod
    def color(fill):
        return tuple(int(fill[index : index + 2], 16) for index in (0, 2, 4))

    def placed(self, cx, cy, height):
        """Each half's outline `height` tall and centred on (cx, cy), with its color."""
        scale = height / self.height

        return [([(cx + (x - self.centre[0]) * scale, cy + (y - self.centre[1]) * scale) for x, y in outline], color) for outline, color in self.parts]


MARK = Mark(ICON.read_text(encoding="utf-8"))


class Canvas:
    def __init__(self, width, height):
        self.width = width * SCALE
        self.height = height * SCALE
        self.image = Image.new("RGB", (self.width, self.height), PAGE)
        self.draw = ImageDraw.Draw(self.image)

    def px(self, value):
        return round(value * SCALE)

    def water(self, top):
        """The still surface: a faint tint of the drop's blue from `top` down."""
        self.draw.rectangle([0, self.px(top), self.width, self.height], fill=mix(PAGE, MARK.light, SURFACE))

    def rings(self, cx, cy, widest, flatten):
        """Rings spreading on the water under the drop, each a plain fill, deeper toward the middle."""
        for index, share in enumerate(RINGS):
            rx = widest * (1 - index / len(RINGS))
            ry = rx * flatten
            self.draw.ellipse([self.px(cx - rx), self.px(cy - ry), self.px(cx + rx), self.px(cy + ry)], fill=mix(PAGE, MARK.light, share))

    def droplet(self, cx, cy, r):
        """A little drop thrown off as the big one lands."""
        self.draw.ellipse([self.px(cx - r), self.px(cy - r * 1.25), self.px(cx + r), self.px(cy + r)], fill=MARK.light)

    def mark(self, cx, cy, height):
        for outline, color in MARK.placed(cx, cy, height):
            self.draw.polygon([(self.px(x), self.px(y)) for x, y in outline], fill=color)

    def words(self, text, font_file, size, cx, top, color):
        font = ImageFont.truetype(str(FONTS / font_file), self.px(size))
        left, _, right, _ = self.draw.textbbox((0, 0), text, font=font)
        x = self.px(cx) - (right - left) / 2 - left
        self.draw.text((x, self.px(top)), text, font=font, fill=color)

    def dissolve(self, start, end):
        """Fades the picture into the page color from `start` to `end` (picture pixels, left to right)."""
        ramp = Image.new("L", (self.width, 1))

        for i in range(self.width):
            ramp.putpixel((i, 0), round(255 * smooth((i / SCALE - start) / (end - start))))

        self.image = Image.composite(Image.new("RGB", self.image.size, PAGE), self.image, ramp.resize((self.width, self.height)))
        self.draw = ImageDraw.Draw(self.image)

    def save(self, name):
        small = self.image.resize((self.width * SHARPNESS // SCALE, self.height * SHARPNESS // SCALE), Image.LANCZOS)
        small.save(HERE / f"{name}.bmp")
        small.resize((small.width * 3 // SHARPNESS, small.height * 3 // SHARPNESS), Image.LANCZOS).save(HERE.parent / "target" / f"installer-{name}-preview.png")


def sidebar():
    """164 x 314: the welcome and finish pages' left side."""
    canvas = Canvas(164, 314)
    canvas.water(0)
    canvas.rings(74, 214, 104, 0.24)
    canvas.droplet(30, 190, 2.6)
    canvas.droplet(121, 184, 2.0)
    canvas.mark(74, 130, 110)
    canvas.words("droppy", "Comfortaa-700.ttf", 24, 74, 252, INK)
    canvas.words("says hello", "Caveat-400.ttf", 15, 74, 282, MARK.deep)
    canvas.dissolve(122, 164)
    canvas.save("sidebar")


def header():
    """150 x 57: the header of every inner page, drawn at its right end."""
    canvas = Canvas(150, 57)
    canvas.rings(120, 48, 34, 0.2)
    canvas.mark(120, 25, 37)
    canvas.save("header")


if __name__ == "__main__":
    (HERE.parent / "target").mkdir(exist_ok=True)
    sidebar()
    header()
