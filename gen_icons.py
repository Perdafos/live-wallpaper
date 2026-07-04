"""
Generates the app icon (build/icon.ico) and tray icons (tray-icon.png / tray-icon@2x.png)
for the Live Wallpaper app. Run once during development; output is committed to the repo,
so end users never need Pillow or Python installed.
"""
from PIL import Image, ImageDraw

ACCENT = (124, 158, 255, 255)      # #7C9EFF
ACCENT_DARK = (78, 104, 214, 255)  # deeper shade for gradient bottom
BG_TRANSPARENT = (0, 0, 0, 0)
WHITE = (245, 246, 250, 255)


def draw_glyph(size: int) -> Image.Image:
    """Draws a rounded 'monitor' glyph with a play triangle, on a transparent canvas.
    Kept bold and simple so it still reads at 16x16 in the Windows tray."""
    # Supersample for smooth edges, then downscale.
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), BG_TRANSPARENT)
    draw = ImageDraw.Draw(img)

    margin = int(s * 0.08)
    rect = [margin, margin, s - margin, s - margin]
    radius = int(s * 0.26)

    # Vertical gradient fill for the rounded square "screen".
    grad = Image.new("RGBA", (s, s), BG_TRANSPARENT)
    grad_draw = ImageDraw.Draw(grad)
    for y in range(s):
        t = y / s
        r = int(ACCENT[0] + (ACCENT_DARK[0] - ACCENT[0]) * t)
        g = int(ACCENT[1] + (ACCENT_DARK[1] - ACCENT[1]) * t)
        b = int(ACCENT[2] + (ACCENT_DARK[2] - ACCENT[2]) * t)
        grad_draw.line([(0, y), (s, y)], fill=(r, g, b, 255))

    mask = Image.new("L", (s, s), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle(rect, radius=radius, fill=255)
    img.paste(grad, (0, 0), mask)

    # Play triangle, centered, slightly right-shifted optically.
    tri_w = s * 0.30
    tri_h = s * 0.34
    cx, cy = s / 2 + s * 0.02, s / 2
    triangle = [
        (cx - tri_w / 2, cy - tri_h / 2),
        (cx - tri_w / 2, cy + tri_h / 2),
        (cx + tri_w / 2, cy),
    ]
    draw.polygon(triangle, fill=WHITE)

    return img.resize((size, size), Image.LANCZOS)


def main():
    # Tray icons (flat 32/64 for HiDPI)
    draw_glyph(32).save("tray-icon.png")
    draw_glyph(64).save("tray-icon@2x.png")

    # App icon .ico with the standard Windows size set
    sizes = [16, 24, 32, 48, 64, 128, 256]
    imgs = [draw_glyph(s) for s in sizes]
    imgs[-1].save(
        "build/icon.ico",
        format="ICO",
        sizes=[(s, s) for s in sizes],
    )
    print("Icons generated.")


if __name__ == "__main__":
    main()
