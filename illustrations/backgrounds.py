"""Preview backgrounds, 1200 x 860. The avatar stands in the middle 400."""

W, H, FLOOR = 1200, 860, 770


def rect(x, y, w, h, c, r=0, o=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"' + (f' rx="{r}"' if r else "") + (f' opacity="{o}"' if o != 1 else "") + "/>"


def circle(x, y, r, c, o=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"' + (f' opacity="{o}"' if o != 1 else "") + "/>"


def path(d, c, o=1, stroke=0):
    paint = f'fill="none" stroke="{c}" stroke-width="{stroke}" stroke-linecap="round"' if stroke else f'fill="{c}"'
    return f'<path d="{d}" {paint}' + (f' opacity="{o}"' if o != 1 else "") + "/>"


def room():
    o = rect(0, 0, W, H, "#fbe6da") + rect(0, FLOOR - 40, W, H, "#e2b48f") + rect(0, FLOOR - 52, W, 12, "#fff7ef")
    o += "".join(path(f"M{x} {FLOOR - 40} L{x + (x - 600) * 0.3:.0f} {H}", "#cf9d76", 0.6, 2) for x in range(-100, 1400, 110))
    o += rect(420, 120, 190, 230, "#fff7ef", 12) + rect(432, 132, 166, 206, "#bfe0ec", 6) + circle(560, 180, 24, "#fff3c4") + path("M432 300 Q480 250 530 290 Q560 270 598 300 L598 338 L432 338Z", "#9cc9a4")
    o += path("M515 132 L515 338 M432 235 L598 235", "#fff7ef", 1, 8)
    o += rect(690, 170, 110, 140, "#5aa9a3", 6) + circle(745, 230, 30, "#f2bb45") + path("M700 310 Q745 250 790 310Z", "#e8705a")
    o += rect(850, 420, 260, 300, "#c58a62", 10) + "".join(rect(866, y, 228, 80, "#d9a57f", 6) + circle(980, y + 40, 7, "#8a5a3c") for y in (436, 528, 620))
    o += rect(930, 350, 40, 70, "#e97fa0", 8) + path("M950 352 Q920 300 936 262 M950 352 Q958 300 950 250 M950 352 Q990 310 984 272", "#5d8f5a", 1, 9)
    o += rect(80, 560, 300, 160, "#8fa8d8", 24) + rect(100, 520, 120, 70, "#ffffff", 22) + rect(70, 680, 320, 44, "#6f88b8", 10)
    return o + f'<ellipse cx="600" cy="{FLOOR + 30}" rx="330" ry="44" fill="#e97fa0" opacity=".35"/>'


def school():
    o = rect(0, 0, W, H, "#cfe8f3") + circle(980, 120, 46, "#fff3c4")
    o += "".join(circle(x, y, r, "#ffffff", 0.9) for x, y, r in ((180, 130, 34), (220, 116, 44), (264, 134, 32), (700, 90, 26), (734, 80, 34), (770, 94, 24)))
    o += rect(140, 220, 920, 480, "#f0c9a0") + rect(120, 196, 960, 36, "#b9603f") + rect(500, 160, 200, 60, "#b9603f")
    for x in (180, 290, 400, 730, 840, 950):
        for y in (270, 420):
            o += rect(x, y, 74, 100, "#fff7ef", 4) + rect(x + 7, y + 7, 60, 86, "#8fc1d6") + path(f"M{x + 37} {y + 7} L{x + 37} {y + 93}", "#fff7ef", 1, 5)
    o += rect(530, 440, 140, 260, "#8a5a3c", 6) + rect(542, 456, 54, 240, "#a8744f") + rect(604, 456, 54, 240, "#a8744f") + circle(600, 330, 38, "#fff7ef") + path("M600 330 L600 306 M600 330 L616 338", "#3b3440", 1, 5)
    o += rect(0, 690, W, 180, "#c9c5cf") + path("M0 740 L1200 740", "#b3aebb", 1, 3) + path("M80 860 L300 700 M1120 860 L900 700", "#ffffff", 0.7, 7)
    for x in (60, 1130):
        o += rect(x - 9, 520, 18, 180, "#8a5a3c") + circle(x, 470, 74, "#7fb27a") + circle(x - 40, 510, 50, "#8fbf89") + circle(x + 40, 512, 48, "#74a770")
    return o


def park():
    o = rect(0, 0, W, H, "#d5eef0") + circle(240, 130, 50, "#ffe9a8") + path("M0 470 Q240 340 520 450 Q820 330 1200 460 L1200 900 L0 900Z", "#b5d8a8") + path("M0 560 Q320 470 640 550 Q940 480 1200 560 L1200 900 L0 900Z", "#98c78d")
    o += path("M470 860 Q560 700 640 640 Q700 590 660 545 L690 545 Q780 600 730 670 Q690 740 760 860Z", "#efdcb8")
    for x, y, s in ((130, 420, 1.2), (340, 440, 0.8), (930, 400, 1.3), (1100, 450, 0.9)):
        o += rect(x - 10 * s, y + 60 * s, 20 * s, 130 * s, "#93643f") + circle(x, y, 78 * s, "#6fa86c") + circle(x - 46 * s, y + 38 * s, 52 * s, "#7db57a") + circle(x + 46 * s, y + 38 * s, 50 * s, "#649a62")
    o += "".join(rect(860, y, 200, 14, "#b9794f", 5) for y in (640, 664, 692)) + rect(876, 640, 12, 100, "#5b4a4a") + rect(1032, 640, 12, 100, "#5b4a4a")
    o += "".join(circle(x, y, 7, c) + circle(x, y, 3, "#fff3c4") for x, y, c in ((90, 720, "#e97fa0"), (150, 760, "#ffffff"), (230, 700, "#f2bb45"), (320, 780, "#e97fa0"), (390, 730, "#ffffff"), (850, 790, "#f2bb45"), (960, 800, "#e97fa0"), (1080, 780, "#ffffff")))
    return o


def party():
    o = rect(0, 0, W, H, "#4b3b6b") + rect(0, FLOOR - 40, W, H, "#372b52")
    o += path("M330 0 L120 760 L470 760Z", "#e97fa0", 0.16) + path("M870 0 L730 760 L1090 760Z", "#5aa9a3", 0.2) + path("M600 0 L430 760 L770 760Z", "#f2bb45", 0.16)
    for y, off in ((90, 0), (150, 70)):
        o += path(f"M0 {y} Q150 {y + 90} 300 {y} Q450 {y + 90} 600 {y} Q750 {y + 90} 900 {y} Q1050 {y + 90} 1200 {y}", "#2b2140", 1, 4)
        for i in range(16):
            x = 38 + i * 75
            t = (x % 300) / 300
            o += circle(x, y + 180 * t * (1 - t) + 12, 9, ("#f2bb45", "#e97fa0", "#8fd0c8", "#fff3c4")[(i + off) % 4])
    for x, y, c in ((110, 380, "#e8705a"), (190, 330, "#f2bb45"), (1020, 340, "#8fd0c8"), (1100, 400, "#e97fa0")):
        o += path(f"M{x} {y + 60} Q{x + 14} {y + 200} {x - 6} {y + 340}", "#d9cfee", 0.7, 2.5) + f'<ellipse cx="{x}" cy="{y}" rx="46" ry="58" fill="{c}"/><ellipse cx="{x - 15}" cy="{y - 20}" rx="9" ry="15" fill="#fff" opacity=".45"/>'
    o += "".join(rect((i * 173) % 1190, 250 + (i * 97) % 580, 10, 16, ("#f2bb45", "#e97fa0", "#8fd0c8", "#ffffff")[i % 4], 3, 0.75) for i in range(46))
    return o


BACKGROUNDS = {"bg-room": room, "bg-school": school, "bg-park": park, "bg-party": party}
