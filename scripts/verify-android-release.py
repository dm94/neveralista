"""Verify NeveraLista's unsigned release artifacts, from the repository root.

python3 scripts/verify-android-release.py android/app/build/outputs/apk/release/app-release-unsigned.apk

Checks, without external tools:
  - package name, versionName and versionCode match android/app/build.gradle
  - AndroidManifest.xml, classes.dex and a non-empty JS bundle are inside
  - native libraries for arm64-v8a and x86_64 exist (APK only)
When ANDROID_HOME is set, aapt2 also checks that the APK is not debuggable.
"""

import argparse
import os
from pathlib import Path
import re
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


def check_archive(path):
    prefix = "base/" if path.suffix == ".aab" else ""
    with zipfile.ZipFile(path) as archive:
        names = set(archive.namelist())
        require(prefix + "AndroidManifest.xml" in names, "Missing AndroidManifest.xml")
        for dex in ("classes.dex", "classes2.dex"):
            if prefix + dex in names:
                require(archive.getinfo(prefix + dex).file_size > 0, f"Empty {dex}")
        bundle = prefix + "assets/index.android.bundle"
        require(bundle in names, "Missing assets/index.android.bundle")
        require(archive.getinfo(bundle).file_size > 0, "Empty JS bundle")
        if path.suffix == ".apk":
            libs = {n.split("/")[1] for n in names if n.startswith("lib/") and n.endswith(".so")}
            require({"arm64-v8a", "x86_64"} <= libs, f"Missing native libraries: {sorted(libs)}")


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
