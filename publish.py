#!/usr/bin/env python3
"""Builds catalog.json from games/*/game.json and signs it.

    ./publish.py            the next sequence number, signed with ~/.sapphire/print-games-signing.key
    ./publish.py --key K    another key
    ./publish.py --check    only checks that catalog.json is the games as they are and that its signature holds

A game's metadata is games/<id>/game.json; its module is games/<id>/<version>/game.js. The catalog names each
module's length and SHA-256, and the signature (Ed25519, base64, in catalog.json.sig) covers the catalog's bytes:
that is what the app trusts. The private key is the developer's and is in no repository.
"""
import argparse, base64, hashlib, json, os, pathlib, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).resolve().parent
# The copy that comes inside the app (so the games work with no network); there only in the app's own repository.
APP = HERE.parent.parent / "ios/Packages/SapphireKit/Sources/Presentation/Resources/PrintGames"
OPENSSL = os.environ.get("OPENSSL", "/opt/homebrew/bin/openssl")
LARGEST = 256 * 1024


def games():
    found = []
    for meta in sorted(HERE.glob("games/*/game.json")):
        game = json.loads(meta.read_text())
        path = f"games/{game['id']}/{game['version']}/game.js"
        code = (HERE / path).read_bytes()
        if len(code) > LARGEST:
            sys.exit(f"{path} is {len(code)} bytes: more than {LARGEST}")
        game["file"] = {"path": path, "sha256": hashlib.sha256(code).hexdigest(), "size": len(code)}
        found.append(game)
    return found


def packs():
    """Packs of pictures: packs/<id>/pack.json says what it is, packs/<id>/<id>-<version>.pack is the file (built by
    packs/build-*.py)."""
    found = []
    for meta in sorted(HERE.glob("packs/*/pack.json")):
        pack = json.loads(meta.read_text())
        path = f"packs/{pack['id']}/{pack['id']}-{pack['version']}.pack"
        data = (HERE / path).read_bytes()
        pack["file"] = {"path": path, "sha256": hashlib.sha256(data).hexdigest(), "size": len(data)}
        found.append(pack)
    return found


def sign(target, key):
    with tempfile.NamedTemporaryFile() as raw:
        subprocess.run([OPENSSL, "pkeyutl", "-sign", "-inkey", key, "-rawin", "-in", str(target), "-out", raw.name], check=True)
        pathlib.Path(str(target) + ".sig").write_text(base64.b64encode(pathlib.Path(raw.name).read_bytes()).decode() + "\n")


def public_key(key):
    der = subprocess.run([OPENSSL, "pkey", "-in", key, "-pubout", "-outform", "DER"], check=True, capture_output=True).stdout
    return base64.b64encode(der[-32:]).decode()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--key", default=os.path.expanduser("~/.sapphire/print-games-signing.key"))
    parser.add_argument("--check", action="store_true")
    arguments = parser.parse_args()
    catalog = HERE / "catalog.json"
    signature = HERE / "catalog.json.sig"
    before = json.loads(catalog.read_text()) if catalog.exists() else {"sequence": 0, "revoked": []}

    everything = {"games": games(), "packs": packs()}
    if arguments.check:
        if before.get("games") != everything["games"] or before.get("packs", []) != everything["packs"]:
            sys.exit("catalog.json isn't the games and packs as they are: run ./publish.py")
        with tempfile.NamedTemporaryFile() as raw:
            raw.write(base64.b64decode(signature.read_text()))
            raw.flush()
            verified = subprocess.run([OPENSSL, "pkeyutl", "-verify", "-inkey", arguments.key, "-rawin", "-in", str(catalog), "-sigfile", raw.name],
                                      capture_output=True)
        if verified.returncode != 0:
            sys.exit("the signature doesn't hold for catalog.json")
        print(f"ok: sequence {before['sequence']}, {len(before['games'])} games, {len(before.get('packs', []))} packs, signed by {public_key(arguments.key)}")
        return

    # Every game is run and checked before anything is signed.
    if subprocess.run(["node", str(HERE / "check.js")]).returncode != 0:
        sys.exit("a game didn't pass its checks: nothing was signed")
    made = {"format": 1, "sequence": before.get("sequence", 0) + 1, **everything, "revoked": before.get("revoked", [])}
    catalog.write_text(json.dumps(made, ensure_ascii=False, indent=2) + "\n")
    sign(catalog, arguments.key)
    print(f"catalog.json: sequence {made['sequence']}, {len(made['games'])} games, {len(made['packs'])} packs; signed by {public_key(arguments.key)}")
    if APP.parent.exists():
        # What the app carries: the games not marked "bundled": false, with a catalog of its own that names only
        # them (signed the same way), and none of the packs (they're fetched when first needed).
        import shutil
        shutil.rmtree(APP, ignore_errors=True)
        APP.mkdir(parents=True)
        own = [game for game in made["games"] if game.get("bundled", True) and not game.get("packs")]
        (APP / "catalog.json").write_text(json.dumps({"format": 1, "sequence": made["sequence"], "games": own, "packs": [], "revoked": made["revoked"]},
                                                     ensure_ascii=False, indent=2) + "\n")
        sign(APP / "catalog.json", arguments.key)
        for game in own:
            target = APP / game["file"]["path"]
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(HERE / game["file"]["path"], target)
        print(f"copied into the app: {len(own)} games in {APP.relative_to(HERE.parent.parent)}")


if __name__ == "__main__":
    main()
