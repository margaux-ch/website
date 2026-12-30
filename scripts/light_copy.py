"""Make the small copy of a photo that the site shows.

The site never points to the Are.na file, because that address also leads to the full original.
Each copy: 1200 px at most, about 100 KB at most, no location or camera details,
the copyright, and the IPTC/PLUS note "not for AI training".
"""
import io

from PIL import Image, ImageCms, ImageOps

LONG_SIDE = 1200
MAX_BYTES = 100_000
COPYRIGHT = '© Margaux Chalançon. All rights reserved.'
XMP = f'''<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/">
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">{COPYRIGHT}</rdf:li></rdf:Alt></dc:rights>
<plus:DataMining>http://ns.useplus.org/ldf/vocab/DMI-PROHIBITED-AIMLTRAINING</plus:DataMining>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>'''.encode()


def light_copy(photo_bytes, target):
    """Write the copy and return its (width, height)."""
    im = Image.open(io.BytesIO(photo_bytes))
    profile = im.info.get('icc_profile')
    im = ImageOps.exif_transpose(im)
    if profile and im.mode in ('RGB', 'L', 'CMYK'):
        im = ImageCms.profileToProfile(im, io.BytesIO(profile), ImageCms.createProfile('sRGB'), outputMode='RGB')
    im = im.convert('RGB')
    im.thumbnail((LONG_SIDE, LONG_SIDE), Image.LANCZOS)
    clean = Image.new('RGB', im.size)   # a new image: every hidden note stays behind
    clean.paste(im)
    exif = Image.Exif()
    exif[33432] = COPYRIGHT.encode()
    # Too heavy (film grain is)? Compress a little more, then make it a little smaller.
    while True:
        for quality in (55, 45, 35):
            out = io.BytesIO()
            clean.save(out, 'WEBP', quality=quality, method=6, exif=exif, xmp=XMP)
            if out.tell() <= MAX_BYTES:
                break
        if out.tell() <= MAX_BYTES or max(clean.size) <= 600:
            break
        clean = clean.resize((round(clean.width * .85), round(clean.height * .85)), Image.LANCZOS)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(out.getvalue())
    return clean.size
