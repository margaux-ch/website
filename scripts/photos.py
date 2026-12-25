"""Make the light photos of the site from the originals.

Run from the website-repo folder:   ~/photos-env/bin/python scripts/photos.py
Originals live OUTSIDE the repo, in ../photos-originales (jpg, png, tif or webp).
"""
import sys
from pathlib import Path

from PIL import Image, ImageCms, ImageOps
import io

REPO = Path(__file__).resolve().parent.parent
ORIGINALS = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO.parent / "photos-originales"
OUT = REPO / "images" / "work"

# project: (cover photo, dot colour, two photos of the project page, copyright)
PROJECTS = {
    "les-films-de-mon-oncle": ("tati-2", "#a53a78", ["tati-2", "tati-3"], "Les Films de Mon Oncle - Specta Films CEPEC"),
    "film-atlas": ("film-atlas", "#14796f", ["film-atlas", "film-atlas-2"], "Film Atlas"),
    "eqze": ("eqze", "#1f4fa8", ["eqze", "eqze-2"], "Elias Querejeta Zine Eskola"),
    "les-2-ecrans": ("les-2-ecrans", "#5146a6", ["les-2-ecrans", "les-2-ecrans-2"], ""),
    "waheb-al-horriyah": ("waheb", "#0a6c86", ["waheb-2", "waheb-3"], "Margaux Chalancon"),
    "hymn-of-liberty": ("hymn-of-liberty", "#7a3f98", ["hymn-of-liberty", "hymn-of-liberty-3"], "Nadi Lekol Nas"),
    "bilan-de-la-guerre": ("bilan-de-la-guerre", "#3b5878", ["bilan-de-la-guerre-2", "bilan-de-la-guerre"], "Association Jocelyne Saab"),
    "war-generation": ("war-generation", "#1f7058", ["war-generation", "war-generation-2"], "Nadi Lekol Nas"),
}
HOMEPAGE = ("homepage0-2400px", "Margaux Chalancon")
ABOUT = ("about-me", "#1f4fa8")   # photo of the about page, dot colour

GRID = (320, 240)   # planche: one image pixel = one dot
PORTRAIT = (320, 480)   # about page, same dots
PAGE = (800, 600)   # project page
PAPER = (250, 250, 249)   # page background (stone-50), so the light areas melt into the page
QUALITY = 55        # 0 = lightest, 100 = heaviest

# 4x4 pattern that decides where the dots go
PATTERN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]


def find(name):
    for ext in (".tif", ".tiff", ".png", ".jpg", ".jpeg", ".webp"):
        for path in ORIGINALS.glob("*"):
            if path.stem == name and path.suffix.lower() == ext:
                return path
    return None


def load(path):
    im = ImageOps.exif_transpose(Image.open(path))
    profile = im.info.get("icc_profile")
    if profile and im.mode in ("RGB", "L", "CMYK"):
        im = ImageCms.profileToProfile(im, io.BytesIO(profile), ImageCms.createProfile("sRGB"), outputMode="RGB")
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        white = Image.new("RGBA", im.size, "white")
        im = Image.alpha_composite(white, im)
    return im.convert("RGB")


def dots(im, colour, size=GRID):
    """Four tones, from the colour to the page background, drawn with dots."""
    grey = ImageOps.autocontrast(ImageOps.fit(im, size, Image.LANCZOS).convert("L"), cutoff=1)
    out = Image.new("P", size)
    ink = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
    out.putpalette([round(c + (p - c) * tone / 3) for tone in range(4) for c, p in zip(ink, PAPER)])
    src, dst = grey.load(), out.load()
    for y in range(size[1]):
        for x in range(size[0]):
            threshold = (PATTERN[(y % 4) * 4 + x % 4] + 0.5) / 16
            dst[x, y] = min(3, int(src[x, y] / 85 + threshold))
    return out


def save_webp(im, path, owner):
    exif = Image.Exif()
    if owner:
        exif[33432] = "(c) " + owner
    im.save(path, "WEBP", quality=QUALITY, method=6, exif=exif)


def main():
    needed = {HOMEPAGE[0], ABOUT[0]}
    for cover, _, photos, _ in PROJECTS.values():
        needed.update([cover, *photos])
    files = {name: find(name) for name in needed}
    (OUT / "planche").mkdir(parents=True, exist_ok=True)
    made = []
    for slug, (cover, colour, photos, owner) in PROJECTS.items():
        if files[cover]:
            path = OUT / "planche" / f"{slug}.png"
            dots(load(files[cover]), colour).save(path, bits=2, optimize=True, transparency=3)
            made.append(path)
        for name in filter(files.get, photos):
            path = OUT / f"{name}.webp"
            save_webp(ImageOps.fit(load(files[name]), PAGE, Image.LANCZOS), path, owner)
            made.append(path)
    if files[ABOUT[0]]:
        path = REPO / "images" / "about-me.png"
        dots(load(files[ABOUT[0]]), ABOUT[1], PORTRAIT).save(path, bits=2, optimize=True, transparency=3)
        made.append(path)
    if files[HOMEPAGE[0]]:
        path = REPO / "images" / "homepage0.webp"
        im = load(files[HOMEPAGE[0]])
        im.thumbnail((1600, 1600), Image.LANCZOS)
        save_webp(im, path, HOMEPAGE[1])
        made.append(path)

    for path in made:
        print(f"{path.stat().st_size / 1000:6.0f} KB  {path.relative_to(REPO)}")
    print(f"{sum(p.stat().st_size for p in made) / 1000:6.0f} KB  total, {len(made)} photos")

    missing = sorted(name for name, path in files.items() if path is None)
    if missing:
        print(f"\nStill missing in {ORIGINALS}:")
        for name in missing:
            print("  -", name)
        sys.exit("Add these photos, then run the script again.")


if __name__ == "__main__":
    main()
