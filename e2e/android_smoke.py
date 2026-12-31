"""Run with python e2e/android_smoke.py emulator-5554 on the isolated debug variant."""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

PACKAGE = "com.neveralista.poc102"


def adb(*args):
    return subprocess.check_output(["adb", "-s", sys.argv[1], *map(str, args)], encoding="utf-8").strip()


def shell(*args):
    return adb("shell", *args)


def screen():
    time.sleep(.42)
    raw = adb("exec-out", "uiautomator", "dump", "/dev/tty")
    return ET.fromstring(raw[:raw.rindex("</hierarchy>") + 12])


def bounds(node):
    return tuple(map(int, re.findall(r"-?\d+", node.get("bounds"))))


def find(key, scroll=False):
    for attempt in range(6 if scroll else 2):
        root = screen()
        for node in root.iter("node"):
            identity = node.get("resource-id", "")
            if identity == key or (key.endswith("*") and identity.startswith(key[:-1])) or node.get("text") == key:
                x, y, right, bottom = bounds(node)
                if bottom - y > 24:
                    return node
        if scroll:
            swipe()
    raise AssertionError((key, [n.get("resource-id") for n in root.iter("node") if n.get("resource-id")]))


def swipe():
    width, height = map(int, re.findall(r"\d+", shell("wm", "size"))[-2:])
    shell("input", "swipe", width // 2, height * 8 // 10, width // 2, height // 4, 420)


def tap(key, scroll=False):
    x, y, right, bottom = bounds(find(key, scroll))
    shell("input", "tap", (x + right) // 2, (y + bottom) // 2)


def enter(key, value):
    tap(key, True)
    time.sleep(.45)
    shell("input", "text", value)
    shell("input", "keyevent", "BACK")


def start():
    print(shell("am", "start", "-W", "-n", PACKAGE + "/com.neveralista.MainActivity"), flush=True)
    time.sleep(3)


def offline():
    start()
    if find("onboarding-card"):
        tap("onboarding-skip")
    tap("home-tab-inventory")
    find("inventory-empty-state")
    tap("inventory-add-button")
    tap("add-manual-button", True)
    enter("add-name-input", "Arroz")
    enter("add-ean-input", "4006381333931")
    tap("add-save-button", True)
    tap("inventory-card-*")
    enter("add-name-input", "Extra")
    tap("add-save-button", True)
    find("ArrozExtra")
    tap("inventory-consume-*")
    find("inventory-empty-state")
    tap("inventory-undo")
    tap("inventory-buy-*")
    tap("home-tab-shopping")
    tap("shopping-toggle-*")
    find("shopping-edit-*")
    tap("home-tab-inventory")
    tap("inventory-settings-button")
    tap("settings-export-button", True)
    tap("backup-save")
    tap("android:id/button1")
    time.sleep(1)
    find("settings-export-button", True)
    print("PASS offline add, edit, consume, undo, shopping and export", flush=True)


def restore(filename):
    start()
    tap("home-tab-inventory")
    find("inventory-empty-state")
    tap("inventory-settings-button")
    tap("settings-import-button", True)
    tap(filename)
    summary = find("backup-preview").get("text")
    assert "Barcodes · 1" in summary and "Products · 1" in summary
    print(summary)
    tap("settings-import-confirm")
    time.sleep(1)
    shell("input", "keyevent", "BACK")
    find("ArrozExtra")
    tap("home-tab-shopping")
    find("ArrozExtra")
    tap("home-tab-inventory")
    tap("inventory-add-button")
    tap("add-manual-button", True)
    tap("add-ean-input", True)
    time.sleep(.5)
    shell("input", "text", "4006381333931")
    shell("input", "keyevent", "ENTER")
    time.sleep(1)
    shell("input", "keyevent", "BACK")
    find("ArrozExtra")
    print("PASS restored inventory, learned barcode and shopping", flush=True)


if __name__ == "__main__":
    if not re.fullmatch(r"emulator-\d+", sys.argv[1]) or not shell("pm", "path", PACKAGE):
        raise SystemExit("Install the isolated variant on an emulator first")
    if len(sys.argv) > 2:
        restore(sys.argv[2])
    else:
        airplane = shell("settings", "get", "global", "airplane_mode_on")
        try:
            shell("cmd", "connectivity", "airplane-mode", "enable")
            assert shell("settings", "get", "global", "airplane_mode_on") == "1"
            offline()
        finally:
            if airplane == "0":
                shell("cmd", "connectivity", "airplane-mode", "disable")
