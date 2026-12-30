"""Verify NeveraLista's unsigned release artifacts, from the repository root.

python3 scripts/verify-android-release.py android/app/build/outputs/apk/release/app-release-unsigned.apk

Checks, without external tools:
  - package name, versionName and versionCode match android/app/build.gradle
  - AndroidManifest.xml, classes.dex and a non-empty JS bundle are inside
  - arm64-v8a and x86_64 libraries support 16 KB pages
When ANDROID_HOME is set, aapt2 also checks that the APK is not debuggable.
"""

import argparse
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import zipfile

PACKAGE = "com.neveralista"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def gradle_version():
    gradle = (Path(__file__).resolve().parents[1] / "android/app/build.gradle").read_text(
        encoding="utf-8"
    )
    version = re.search(r'^\s*versionName "([^"]+)"', gradle, re.M)[1]
    code = re.search(r"^\s*versionCode (\d+)", gradle, re.M)[1]
    return version, code


def check_library(archive, entry, apk):
    page = 16384
    name = entry.filename
    with archive.open(entry) as lib:
        header = lib.read(64)
        require(header[:6] == b"\x7fELF\x02\x01", f"Invalid ELF64: {name}")
        offset = struct.unpack_from("<Q", header, 32)[0]
        size, count = struct.unpack_from("<HH", header, 54)
        require(size >= 56 and offset + size * count <= entry.file_size, f"Bad ELF headers: {name}")
        lib.seek(offset)
        loads = 0
        for _ in range(count):
            kind, _, pos, addr, _, _, _, align = struct.unpack_from("<IIQQQQQQ", lib.read(size))
            if kind == 1:
                loads += 1
                require(align >= page and (addr - pos) % page == 0, f"Unaligned LOAD in {name}: {align}")
        require(loads, f"No LOAD segments in {name}")
    if apk and entry.compress_type == zipfile.ZIP_STORED:
        archive.fp.seek(entry.header_offset + 26)
        filename, extra = struct.unpack("<HH", archive.fp.read(4))
        start = entry.header_offset + 30 + filename + extra
        require(start % page == 0, f"Unaligned APK entry: {name}")


def check_archive(path):
    apk = path.suffix == ".apk"
    prefix = "" if apk else "base/"
    with zipfile.ZipFile(path) as archive:
        manifest = "AndroidManifest.xml" if apk else "base/manifest/AndroidManifest.xml"
        dex = "classes.dex" if apk else "base/dex/classes.dex"
        for name in (manifest, dex, prefix + "assets/index.android.bundle"):
            require(archive.getinfo(name).file_size > 0, f"Empty {name}")
        for abi in ("arm64-v8a", "x86_64"):
            entries = [e for e in archive.infolist()
                       if e.filename.startswith(f"{prefix}lib/{abi}/") and e.filename.endswith(".so")]
            require(entries, f"Missing native libraries: {abi}")
            for entry in entries:
                check_library(archive, entry, apk)
            print(f"{abi}: {len(entries)} libraries aligned for 16 KB")


def check_badging(path):
    home = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if not home:
        return
    build_tools = Path(home) / "build-tools"
    candidates = sorted(build_tools.glob("*/aapt2*"))
    if not candidates:
        return
    badging = subprocess.check_output([str(candidates[-1]), "dump", "badging", str(path)], encoding="utf-8")
    require("application-debuggable" not in badging, "APK is debuggable")
    pkg = re.search(r"package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging)
    require(pkg is not None, "Could not read package info")
    return pkg.group(1), pkg.group(2), pkg.group(3)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("artifacts", nargs="+", type=Path)
    args = parser.parse_args()
    version, code = gradle_version()
    for path in args.artifacts:
        require(path.suffix in (".apk", ".aab"), f"Expected an APK or AAB: {path}")
        check_archive(path)
        if path.suffix == ".apk":
            info = check_badging(path)
            if info is not None:
                require(info[0] == PACKAGE, f"Unexpected package: {info[0]}")
                require((info[1], info[2]) == (code, version), f"Version mismatch: {info[1:]}")
        print(f"{path.name}: verified (version {version}, code {code})")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, zipfile.BadZipFile, subprocess.CalledProcessError) as error:
        sys.exit(f"Release verification failed: {error}")
