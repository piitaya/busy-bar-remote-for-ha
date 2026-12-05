#!/usr/bin/env python3
"""
Draws the app's animations into src/animations: the icons that move while a device works, and the pulse shown when a button sends something.

    FIRMWARE=<path to busybar-firmware> python3 tools/make-art.py [--sheets <folder>]

The frames are drawn here, pixel by pixel, with the colors of src/ui/colors.ts, and packed with the firmware's own encoder (scripts/seq2anim.py of github.com/busy-app/busybar-firmware), so the script needs a copy of the firmware and Pillow. Without FIRMWARE it looks for busybar-firmware beside this project. --sheets also writes every animation as one enlarged picture, to look at without a bar.
"""

import json
import math
import os
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "animations"
FIRMWARE = Path(os.environ.get("FIRMWARE", ROOT.parent / "busybar-firmware"))

# A bar on firmware 1.3.1 keeps 25 frames a second exactly.
FPS = 25
W = 12
H = 11

GREEN = "8BD450"
TEAL = "3ED6A0"
BLUE = "4FA8FF"
PURPLE = "B07CFF"
HEAT = "FF8A3D"
AMBER = "F2A623"
RED = "FF5A4F"


def channels(hex_color):
    return [int(hex_color[i : i + 2], 16) for i in (0, 2, 4)]


def palette(hex_color):
    """The colors of an icon, as icons.ts draws a lit one: '#' the color, '+' dimmed, '*' lightened."""
    c = channels(hex_color)
    return {
        "#": (*c, 255),
        "+": (*[round(v * 0.3) for v in c], 255),
        "*": (*[round(v + (255 - v) * 0.6) for v in c], 255),
    }


def blank():
    return [["."] * W for _ in range(H)]


def grid(rows):
    """An icon written as text rows, centered in the 12x11 frame as iconElement does."""
    top = (H - len(rows)) // 2
    g = blank()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            g[top + y][x] = ch
    return g


def image(g, colors):
    im = Image.new("RGBA", (W, H))
    im.putdata([colors.get(ch, (0, 0, 0, 0)) for row in g for ch in row])
    return im


def hold(frames, times):
    return [f for f in frames for _ in range(times)]


def js_round(v):
    return math.floor(v + 0.5)


def fit(row):
    return (row + "." * W)[:W]


def coverage(test, x, y, n=4):
    hits = sum(test(x + (i + 0.5) / n, y + (j + 0.5) / n) for i in range(n) for j in range(n))
    return hits / (n * n)


# Fan: four blades turning. They repeat every quarter turn, so a loop is a quarter turn.

FAN_STEPS = 6


def fan(step):
    cx, cy = 5.5, 5.5
    turn = step / FAN_STEPS * math.pi / 2

    def blade(px, py):
        dx, dy = px - cx, py - cy
        r = math.hypot(dx, dy)
        if r < 1.4 or r > 5.6:
            return False
        a = math.atan2(dy, dx) - turn - 0.35 * r
        a = (a + math.pi / 4) % (math.pi / 2) - math.pi / 4
        return abs(a) < 0.62 * math.sin(math.pi * (r - 1.0) / 4.8)

    g = blank()
    for y in range(H):
        for x in range(W):
            if math.hypot(x + 0.5 - cx, y + 0.5 - cy) < 1.3:
                g[y][x] = "*"
            elif coverage(blade, x, y) >= 0.45:
                g[y][x] = "#"
    return g


def fan_frames():
    turn = [fan(i) for i in range(FAN_STEPS)]
    sections = []
    frames = []
    for name, times in (("low", 4), ("medium", 2), ("high", 1)):
        start = len(frames)
        frames += hold(turn, times)
        sections.append((name, start, len(frames) - 1))
    return [image(f, palette(GREEN)) for f in frames], sections


# Media: the speaker sends out its waves.

SPEAKER = [
    "....##......",
    "...###...#..",
    "..####....#.",
    "######.#..#.",
    "######..#..#",
    "######..#..#",
    "######..#..#",
    "######.#..#.",
    "..####....#.",
    "...###...#..",
    "....##......",
]


def speaker(near, far):
    rows = []
    for row in SPEAKER:
        out = row[:6]
        for x in range(6, 12):
            ch = row[x]
            wave = near if x < 9 else far
            out += wave if ch == "#" and wave != "." else "."
        rows.append(out)
    return grid(rows)


def media_frames():
    steps = [speaker(".", "."), speaker("#", "."), speaker("#", "#"), speaker("+", "#"), speaker(".", "+")]
    frames = hold(steps, 6)
    return [image(f, palette(PURPLE)) for f in frames], []


# Heating: a flame that flickers.

FLAME_STEPS = 16


def flame(step):
    t = step / FLAME_STEPS
    height = 10.2 + 0.9 * math.sin(2 * math.pi * t)

    def shape(px, py):
        v = (11 - py) / height
        if v < 0 or v > 1:
            return 0
        cx = 6 + 1.4 * v**1.4 * math.sin(2 * math.pi * (t + 0.6 * v))
        width = 6.4 * (1 - v) ** 1.1 * min(1, v / 0.22) ** 0.6
        d = abs(px - cx)
        if d >= width:
            return 0
        return 2 if v < 0.5 and d < width * 0.38 else 1

    g = blank()
    for y in range(H):
        for x in range(W):
            cells = [shape(x + (i + 0.5) / 4, y + (j + 0.5) / 4) for i in range(4) for j in range(4)]
            if sum(1 for c in cells if c) / 16 < 0.45:
                continue
            g[y][x] = "*" if sum(1 for c in cells if c == 2) / 16 >= 0.45 else "#"
    return g


def heat_frames():
    frames = hold([flame(i) for i in range(FLAME_STEPS)], 2)
    return [image(f, palette(HEAT)) for f in frames], []


# Cooling: a snowflake that a cold glint runs through, from the middle out.

SNOWFLAKE = [
    ".....#.....",
    "...#.#.#...",
    ".#..###..#.",
    "..#..#..#..",
    ".#.#.#.#.#.",
    "#####*#####",
    ".#.#.#.#.#.",
    "..#..#..#..",
    ".#..###..#.",
    "...#.#.#...",
    ".....#.....",
]


def snowflake(radius):
    g = grid(SNOWFLAKE)
    for y in range(H):
        for x in range(W):
            if g[y][x] == "." or radius is None:
                continue
            if abs(math.hypot(x - 5, y - 5) - radius) < 0.8:
                g[y][x] = "*"
    return g


def cool_frames():
    steps = [snowflake(r * 0.75) for r in range(9)] + [snowflake(None)] * 6
    frames = hold(steps, 2)
    return [image(f, palette(BLUE)) for f in frames], []


# Cover: the slats of a blind roll up while it opens and down while it closes.


def blind(covered, shade):
    rows = ["############"]
    for i in range(9):
        if i >= covered:
            rows.append("#..........#")
        elif shade:
            rows.append("############" if i == covered - 1 else "#++++++++++#")
        else:
            rows.append(slat(covered - 1 - i))
    rows.append("############")
    return grid(rows)


def slat(i):
    return "############" if i % 2 == 0 else "#++++++++++#"


def curtain(closed):
    width = max(1, js_round(closed * 6))
    side = "+" * (width - 1) + "#"
    return grid(["############"] + [side + "." * (12 - 2 * width) + side[::-1] for _ in range(10)])


def garage(closed):
    covered = js_round(closed * 8)
    rows = [".....##.....", "...##..##...", ".##......##."]
    return grid(rows + [slat(covered - 1 - i) if i < covered else "#..........#" for i in range(8)])


def gate(closed):
    width = js_round(closed * 10)
    rows = []
    for y in range(11):
        bars = "".join("#" if x <= width and (y in (2, 8) or (2 < y < 8 and x % 2 == 0)) else "." for x in range(1, 11))
        rows.append("#" + bars + "#")
    return grid(rows)


def door(closed):
    width = max(2, js_round(closed * 10))
    rows = ["############"]
    for y in range(1, 11):
        panel = "+" * (width - 2) + "#+" if y == 6 and width > 3 else "+" * width
        rows.append(fit("#" + panel + "." * (10 - width) + "#"))
    return grid(rows)


def window(closed):
    covered = js_round(closed * 9)
    rows = []
    for y in range(11):
        if y in (0, 5, 10):
            rows.append("############")
        else:
            rows.append("#++++##++++#" if y - 1 < covered else "#....##....#")
    return grid(rows)


def awning(closed):
    length = max(1, js_round((1 - closed) * 10))
    bodies = {1: "#" * length, 2: "+" * length, 3: "#." * 5}
    return grid([fit("#" + bodies.get(y, "")[:length]) for y in range(11)])


COVERS = {
    "": lambda closed: blind(js_round(closed * 9), False),
    "shade_": lambda closed: blind(js_round(closed * 9), True),
    "garage_": garage,
    "curtain_": curtain,
    "gate_": gate,
    "door_": door,
    "window_": window,
    "awning_": awning,
}


def cover_frames():
    frames = []
    sections = []
    closed = [i / 9 for i in range(10)]
    for prefix, draw in COVERS.items():
        for name, order in (("opening", closed[::-1]), ("closing", closed)):
            steps = [draw(c) for c in order]
            start = len(frames)
            frames += hold(steps, 3) + [steps[-1]] * 9
            sections.append((prefix + name, start, len(frames) - 1))
    return [image(f, palette(BLUE)) for f in frames], sections


# Valve: water runs through the pipe while it opens or closes.

VALVE = [
    "..########..",
    ".....##.....",
    ".....##.....",
    "....####....",
    "############",
    "#+++####+++#",
    "#+++####+++#",
    "#+++####+++#",
    "############",
]


def valve(step):
    g = grid(VALVE)
    for y in range(H):
        for x in range(W):
            if g[y][x] == "+" and (x - step) % 3 == 0:
                g[y][x] = "*"
    return g


def valve_frames():
    frames = hold([valve(i) for i in range(3)], 4)
    return [image(f, palette(BLUE)) for f in frames], []


# Script running, and the loading screen: dots that go around.

SPIN_DOTS = [(5, 0), (8, 1), (9, 4), (8, 7), (5, 8), (2, 7), (1, 4), (2, 1)]
SPIN_TAIL = [255, 170, 110, 70]
SPIN_REST = 40


def spinner(step, hex_color):
    r, g, b = channels(hex_color)
    px = [[(0, 0, 0, 0)] * W for _ in range(H)]
    for i, (x, y) in enumerate(SPIN_DOTS):
        behind = (step - i) % len(SPIN_DOTS)
        alpha = SPIN_TAIL[behind] if behind < len(SPIN_TAIL) else SPIN_REST
        for dx in (0, 1):
            for dy in (0, 1):
                px[y + dy][x + dx] = (r, g, b, alpha)
    im = Image.new("RGBA", (W, H))
    im.putdata([p for row in px for p in row])
    return im


def script_frames():
    return hold([spinner(i, TEAL) for i in range(len(SPIN_DOTS))], 2), []


def loading_frames():
    return hold([spinner(i, "FFFFFF") for i in range(len(SPIN_DOTS))], 2), []


# Binary sensors: an alert blinks, a presence breathes, a leak drips.

ALERT = [
    ".....##.....",
    ".....##.....",
    "....#..#....",
    "....#..#....",
    "...#.##.#...",
    "...#.##.#...",
    "..#..##..#..",
    "..#......#..",
    ".#...##...#.",
    "############",
]


def alert_frames():
    lit = image(grid(ALERT), palette(RED))
    dim = image(grid([row.replace("#", "+") for row in ALERT]), palette(RED))
    return [lit] * 10 + [dim] * 8, []


PERSON = [
    "....####....",
    "...#++++#...",
    "...#++++#...",
    "....####....",
    "............",
    "..########..",
    ".#++++++++#.",
    "#++++++++++#",
    "#++++++++++#",
    "#++++++++++#",
]


def presence_frames():
    c = channels(AMBER)
    frames = []
    for i in range(30):
        t = 0.3 + 0.45 * (1 - math.cos(2 * math.pi * i / 30)) / 2
        colors = dict(palette(AMBER))
        colors["+"] = (*[round(v * t) for v in c], 255)
        frames.append(image(grid(PERSON), colors))
    return frames, []


DRIP = [".##.", ".##.", "####", "####", ".##."]
PUDDLE = "..++++++++.."
SPLASH = ["............", "...#....#...", "..#......#.."]


def leak(step):
    g = blank()
    for x, ch in enumerate(PUDDLE):
        g[10][x] = ch
    if step < 8:
        top = step - 4
        for dy, row in enumerate(DRIP):
            y = top + dy
            if 0 <= y < 10:
                for dx, ch in enumerate(row):
                    if ch == "#":
                        g[y][4 + dx] = "#"
    else:
        for x, ch in enumerate(SPLASH[min(step - 8, 2)]):
            if ch == "#":
                g[9][x] = "#"
    return g


def leak_frames():
    frames = hold([leak(i) for i in range(11)], 2) + [leak(11)] * 6
    return [image(f, palette(BLUE)) for f in frames], []


# Humidifier: bubbles rise in the drop.

DROP = [
    ".....##.....",
    "....####....",
    "....#++#....",
    "...#++++#...",
    "..#++++++#..",
    ".#*+++++++#.",
    ".#*+++++++#.",
    ".#++++++++#.",
    "..#++++++#..",
    "...######...",
]

BUBBLES = [(6, 0), (4, 6), (7, 12)]
BUBBLE_STEPS = 18


def drop(step):
    g = grid(DROP)
    for x, offset in BUBBLES:
        y = 8 - ((step + offset) % BUBBLE_STEPS) // 2
        if 0 <= y < H and g[y][x] == "+":
            g[y][x] = "*"
    return g


def humidifier_frames():
    frames = hold([drop(i) for i in range(BUBBLE_STEPS)], 2)
    return [image(f, palette(TEAL)) for f in frames], []


# Press: a ring that spreads from the icon and fades, played once when a button sends something.

PULSE_W = 20
PULSE_H = 16
PULSE_STEPS = 9


def pulse(step):
    p = step / (PULSE_STEPS - 1)
    radius = 6.5 + 5 * p
    alpha = 230 * (1 - p) ** 1.2
    cx, cy = 7, 7.5
    im = Image.new("RGBA", (PULSE_W, PULSE_H))
    pixels = []
    for y in range(PULSE_H):
        for x in range(PULSE_W):
            near = coverage(lambda px, py: abs(math.hypot(px - cx, py - cy) - radius) < 0.7, x, y)
            pixels.append((255, 255, 255, round(alpha * near)))
    im.putdata(pixels)
    return im


def pulse_frames():
    return [pulse(i) for i in range(PULSE_STEPS)] + [Image.new("RGBA", (PULSE_W, PULSE_H))], []


ANIMATIONS = {
    "fan": fan_frames,
    "media": media_frames,
    "heat": heat_frames,
    "cool": cool_frames,
    "cover": cover_frames,
    "humidifier": humidifier_frames,
    "valve": valve_frames,
    "script": script_frames,
    "loading": loading_frames,
    "alert": alert_frames,
    "presence": presence_frames,
    "leak": leak_frames,
    "pulse": pulse_frames,
}


def save_anim(frames, sections, path):
    sys.path.insert(0, str(FIRMWARE / "scripts"))
    try:
        from seq2anim import BSBAnimConverter
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {FIRMWARE / 'scripts'} ({e}). Set FIRMWARE to a copy of busybar-firmware.")
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="remote-art-") as tmp:
        folder = Path(tmp)
        for i, frame in enumerate(frames):
            frame.save(folder / f"frame_{i}.png")
        meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in sections]}
        (folder / "meta.json").write_text(json.dumps(meta))
        BSBAnimConverter().convert_dir(folder, path)


def save_sheet(frames, path, scale=8):
    w, h = frames[0].size
    per_row = 25
    rows = math.ceil(len(frames) / per_row)
    sheet = Image.new("RGBA", ((w + 1) * per_row * scale, (h + 1) * rows * scale), (24, 24, 24, 255))
    for i, frame in enumerate(frames):
        big = frame.resize((w * scale, h * scale), Image.NEAREST)
        sheet.alpha_composite(big, ((i % per_row) * (w + 1) * scale, (i // per_row) * (h + 1) * scale))
    sheet.save(path)


def main():
    sheets = None
    if "--sheets" in sys.argv:
        sheets = Path(sys.argv[sys.argv.index("--sheets") + 1])
        sheets.mkdir(parents=True, exist_ok=True)
    for name, make in ANIMATIONS.items():
        frames, sections = make()
        save_anim(frames, sections, OUT / f"{name}.anim")
        if sheets:
            save_sheet(frames, sheets / f"{name}.png")
        print(f"{name}.anim: {len(frames)} frames, {(OUT / f'{name}.anim').stat().st_size} bytes")


if __name__ == "__main__":
    main()
