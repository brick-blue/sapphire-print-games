#!/usr/bin/env python3
"""Builds the packs of pictures the games and Sapphire's mini apps draw from.

    packs/build.py openmoji                 OpenMoji's icons, black and colour, from its release on GitHub
    packs/build.py tarot <folder of 0.jpg…77.jpg>   the Rider–Waite–Smith deck's line drawings, made 1-bit

A pack is one file (see `AssetPack` in the app):  4 bytes, the index's length · the index, JSON
{"entries": {name: [offset, length, rawLength]}} · the data (deflated where rawLength > 0). Beside it go pack.json
(what it is, whose work, under what licence — published in the catalog) and names.json (for check.js).
"""
import io, json, pathlib, struct, sys, urllib.request, zipfile, zlib

HERE = pathlib.Path(__file__).resolve().parent


def write(pack, entries, aliases=None):
    """entries: {name: (bytes, deflate?)}; aliases: {other name: name}."""
    folder = HERE / pack["id"]
    folder.mkdir(exist_ok=True)
    for old in folder.glob("*.pack"):
        old.unlink()
    index, blobs, offset = {}, [], 0
    for name in sorted(entries):
        data, deflate = entries[name]
        kept = data
        if deflate:
            packer = zlib.compressobj(9, zlib.DEFLATED, -15)
            kept = packer.compress(data) + packer.flush()
        index[name] = [offset, len(kept), len(data) if deflate else 0]
        blobs.append(kept)
        offset += len(kept)
    for other, name in (aliases or {}).items():
        if other not in index and name in index:
            index[other] = index[name]
    head = json.dumps({"entries": index}, separators=(",", ":")).encode()
    target = folder / f"{pack['id']}-{pack['version']}.pack"
    target.write_bytes(struct.pack(">I", len(head)) + head + b"".join(blobs))
    (folder / "pack.json").write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n")
    (folder / "names.json").write_text(json.dumps(sorted(index)))
    print(f"{target.name}: {len(entries)} pictures ({len(index)} names), {target.stat().st_size / 1e6:.1f} MB")


def fetch(url):
    print("fetching", url)
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "pack-builder"}), timeout=180) as answer:
        return answer.read()


def openmoji(version="17.0.0"):
    base = f"https://github.com/hfg-gmuend/openmoji/releases/download/{version}"
    about = json.loads(fetch(f"https://raw.githubusercontent.com/hfg-gmuend/openmoji/{version}/data/openmoji.json"))
    # What the model looks an icon up by: its code, the emoji itself, what it's called, its tags.
    listing = [[icon["hexcode"], icon.get("emoji", ""), icon.get("annotation", ""), icon.get("tags", ""), icon.get("group", "")] for icon in about]
    credit = {"license": "CC BY-SA 4.0", "attribution": "All emojis designed by OpenMoji – the open-source emoji and icon project. License: CC BY-SA 4.0",
              "source": "https://openmoji.org"}
    for kind in ("black", "color"):
        archive = zipfile.ZipFile(io.BytesIO(fetch(f"{base}/openmoji-svg-{kind}.zip")))
        entries, aliases = {}, {}
        for name in archive.namelist():
            if not name.lower().endswith(".svg"):
                continue
            code = pathlib.PurePosixPath(name).stem.upper()
            entries[code] = (archive.read(name), True)
            # The same picture without the "show as emoji" marks, which people and models leave out.
            bare = "-".join(part for part in code.split("-") if part != "FE0F")
            if bare != code:
                aliases[bare] = code
        if kind == "black":
            entries["index"] = (json.dumps(listing, ensure_ascii=False, separators=(",", ":")).encode(), True)
        write({"id": f"openmoji-{kind}", "version": version, "kind": "svg", "title": f"OpenMoji ({kind})", **credit}, entries, aliases)


def tarot(folder, width=352):
    from PIL import Image
    entries = {}
    for number in range(78):
        picture = Image.open(pathlib.Path(folder) / f"{number}.jpg").convert("L")
        picture = picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS)
        # Line drawings: black or white, nothing between (what a thermal printer prints anyway).
        picture = picture.point(lambda value: 255 if value > 150 else 0).convert("1")
        out = io.BytesIO()
        picture.save(out, "PNG", optimize=True)
        entries[str(number)] = (out.getvalue(), False)
    write({"id": "tarot-rws", "version": "1.0.0", "kind": "png", "title": "Rider–Waite–Smith tarot, line drawings",
           "license": "Public domain", "attribution": "Drawn by Pamela Colman Smith for A. E. Waite's “The Pictorial Key to the Tarot” (1911). Public domain.",
           "source": "https://en.wikipedia.org/wiki/Rider–Waite_Tarot"}, entries)


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "openmoji":
        openmoji(*sys.argv[2:3])
    elif len(sys.argv) >= 3 and sys.argv[1] == "tarot":
        tarot(sys.argv[2])
    else:
        sys.exit(__doc__)
