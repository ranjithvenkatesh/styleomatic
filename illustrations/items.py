"""All built-in items. Each function draws one item for the current body shape.

A drawing function takes the item's colour roles (``c.main``, ``c.trim`` ...)
and whether the back view is wanted. Back views are drawn as seen from the
front and mirrored on export. ``UNDER`` holds parts that go behind the body.
"""

import math

from draw import both, ell, fill, follow, line, piece, shade as sh
from figure import FOOT

ITEMS = {}
UNDER = {}


def item(name):
    def add(f):
        ITEMS[name] = f
        return f

    return add


def under(name):
    def add(f):
        UNDER[name] = f
        return f

    return add


def lines(paths, c, w=2.6, o=0.9):
    return "".join(line(p, c, w, o) for p in paths)


# ======================================================================= hair
@under("hair-wavy-bob")
def bob_under(c):
    return piece("M200 42 Q134 42 138 112 Q126 134 136 156 Q128 176 144 194 Q160 206 178 196 L222 196 Q240 206 256 194 Q272 176 264 156 Q274 134 262 112 Q266 42 200 42Z", c.main, fill("M150 120 L250 120 L250 210 L150 210Z", sh(c.main, 0.75)))


@item("hair-wavy-bob")
def bob(c, b):
    h = sh(c.main, 1.22)
    if b:
        return piece("M200 42 Q134 42 138 112 Q126 134 136 156 Q128 176 144 194 Q158 206 172 196 Q186 208 200 198 Q214 208 228 196 Q242 206 256 194 Q272 176 264 156 Q274 134 262 112 Q266 42 200 42Z", c.main,
                     lines(("M200 46 Q160 90 162 190", "M200 46 Q196 120 200 192", "M200 46 Q240 90 238 190", "M190 48 Q146 80 146 150", "M210 48 Q254 80 254 150"), h))
    return piece("M143 150 Q132 128 142 106 Q142 42 202 42 Q260 44 258 106 Q268 128 257 150 Q264 166 254 180 Q242 172 244 152 Q250 128 240 104 Q234 92 222 82 Q208 104 176 102 Q164 104 159 118 Q152 136 157 152 Q158 172 146 180 Q136 166 143 150Z", c.main,
                 lines(("M222 80 Q196 66 160 98", "M224 74 Q190 50 154 84", "M228 78 Q246 88 250 116", "M148 120 Q144 140 150 166", "M252 124 Q256 144 250 166"), h))


CROP = "M152 120 Q141 108 148 94 Q139 80 153 70 Q153 54 171 52 Q182 38 200 44 Q218 36 229 50 Q247 52 248 70 Q261 80 252 94 Q259 108 248 120 "


@item("hair-curly-crop")
def crop(c, b):
    h = sh(c.main, 1.25)
    curls = ["M160 76 Q170 62 182 70", "M184 58 Q198 48 210 58", "M214 66 Q228 58 238 72", "M172 84 Q184 74 196 82", "M206 80 Q220 72 232 84", "M154 96 Q158 84 168 88"]
    if b:
        more = ["M160 116 Q172 104 184 114", "M190 108 Q204 98 216 110", "M220 116 Q232 106 242 118", "M172 140 Q184 130 194 140", "M204 138 Q218 128 230 140"]
        return piece(CROP + "Q249 146 232 160 Q216 170 200 164 Q184 170 168 160 Q151 146 152 120Z", c.main, lines(curls + more, h))
    return piece(CROP + "Q246 106 238 99 Q231 89 221 95 Q211 85 200 93 Q188 85 178 95 Q168 89 162 99 Q154 106 152 120Z", c.main, lines(curls, h))


@under("hair-long-straight")
@follow(0.35)
def straight_under(c):
    return piece("M200 44 Q138 44 138 120 L132 300 Q164 312 200 310 Q236 312 268 300 L262 120 Q262 44 200 44Z", c.main, fill("M150 120 L250 120 L252 316 L148 316Z", sh(c.main, 0.75)))


@item("hair-long-straight")
@follow(0.35)
def straight(c, b):
    h = sh(c.main, 1.22)
    if b:
        return piece("M200 44 Q138 44 138 120 L130 312 Q164 326 200 322 Q236 326 270 312 L262 120 Q262 44 200 44Z", c.main,
                     lines(("M200 48 L200 318", "M196 48 Q168 90 164 318", "M204 48 Q232 90 236 318", "M188 50 Q150 90 146 312", "M212 50 Q250 90 254 312"), h))
    return both(lambda: piece("M200 46 Q142 44 141 110 Q138 200 133 296 Q148 304 165 298 Q168 200 159 132 Q164 98 200 68Z", c.main,
                              lines(("M196 54 Q154 66 151 130 Q150 220 146 296", "M196 60 Q160 80 156 130 Q161 220 157 296"), h, 2.2)))


def braid(c, d, ticks):
    return line(d, sh(c.main, 0.62), 12.5) + line(d, c.main, 9) + "".join(line(t, sh(c.main, 1.28), 1.8) for t in ticks)


def straight_braid(c, x0, x1, y0, y1):
    ticks, n = [], int((y1 - y0) // 12)
    for i in range(1, n):
        y = y0 + i * 12
        x = x0 + (x1 - x0) * (y - y0) / (y1 - y0)
        ticks.append(f"M{x - 3} {y - 2} L{x} {y + 2} L{x + 3} {y - 2}")
    return braid(c, f"M{x0} {y0} L{x1} {y1}", ticks) + line(f"M{x1} {y1 - 12} L{x1} {y1 - 5}", c.trim, 10)


SMOOTH_FRONT = "M152 116 Q146 48 200 48 Q254 48 248 116 Q242 90 222 82 Q200 75 178 82 Q158 90 152 116Z"
SMOOTH_BACK = "M152 112 Q146 48 200 48 Q254 48 248 112 Q249 148 226 167 Q200 177 174 167 Q151 148 152 112Z"


@under("hair-box-braids")
@follow(0.35)
def braids_under(c):
    return "".join(straight_braid(c, x, x + (x - 200) * 0.12, 90, 296 - abs(x - 200) * 0.2) for x in (154, 168, 232, 246))


@item("hair-box-braids")
@follow(0.35)
def braids(c, b):
    parts = ("M200 50 L200 80", "M184 52 L178 82", "M216 52 L222 82", "M168 60 L160 94", "M232 60 L240 94")
    if b:
        cap = piece(SMOOTH_BACK, c.main, lines(("M200 50 L200 120", "M180 52 L176 120", "M220 52 L224 120", "M162 66 L158 120", "M238 66 L242 120"), sh(c.main, 0.6), 2))
        return cap + "".join(straight_braid(c, x, 200 + (x - 200) * 1.12, 112, 308 - abs(x - 200) * 0.25) for x in (150, 163, 175, 188, 200, 212, 225, 237, 250))
    side = lambda: straight_braid(c, 159, 150, 100, 288) + straight_braid(c, 149, 137, 104, 276)
    return both(side) + piece(SMOOTH_FRONT, c.main, lines(parts, sh(c.main, 0.6), 2))


@item("hair-fade")
def fade(c, b):
    h = sh(c.main, 1.3)
    curls = ("M168 68 Q174 60 182 67", "M186 60 Q194 53 202 60", "M206 66 Q214 58 222 66", "M224 74 Q230 68 236 75", "M180 78 Q188 70 196 77", "M204 78 Q212 71 219 78")
    if b:
        return (fill("M154 104 Q153 74 166 66 L234 66 Q247 74 246 104 Q246 134 232 152 Q200 162 168 152 Q154 134 154 104Z", c.main, 0.45)
                + fill("M154 100 Q153 72 166 62 L234 62 Q247 72 246 100 Q246 118 238 128 Q200 138 162 128 Q154 118 154 100Z", c.main, 0.55)
                + piece("M157 98 Q150 52 200 46 Q250 52 243 98 Q222 108 200 106 Q178 108 157 98Z", c.main, lines(curls + ("M176 94 Q184 86 192 94", "M208 94 Q216 86 224 94"), h)))
    side = lambda: fill("M155 118 Q151 86 162 74 L172 82 Q162 94 161 118Z", c.main, 0.6)
    return both(side) + piece("M160 88 Q150 50 200 46 Q250 50 240 88 Q232 80 220 84 Q200 78 180 84 Q168 80 160 88Z", c.main, lines(curls, h))


def scallops(cx, cy, rx, ry, start, end, n, bulge=1.13):
    """Curved bumps along an ellipse, angles in degrees, clockwise from the right."""
    p = lambda a, k=1: (cx + rx * k * math.cos(math.radians(a)), cy + ry * k * math.sin(math.radians(a)))
    step = (end - start) / n
    out = "M%.1f %.1f" % p(start)
    for i in range(n):
        a = start + i * step
        out += " Q%.1f %.1f %.1f %.1f" % (*p(a + step / 2, bulge), *p(a + step))
    return out


@under("hair-afro")
def afro_under(c):
    return piece(scallops(200, 104, 66, 64, 0, 360, 16) + "Z", sh(c.main, 0.82))


@item("hair-afro")
def afro(c, b):
    h = sh(c.main, 1.3)
    curls = ["M150 84 Q158 74 166 82", "M168 62 Q178 52 188 60", "M194 54 Q204 46 214 54", "M220 62 Q230 54 238 64", "M238 84 Q246 76 254 86", "M180 78 Q190 70 200 77", "M208 76 Q218 70 226 79", "M142 110 Q148 100 154 108", "M246 110 Q252 100 258 108"]
    if b:
        more = ["M164 110 Q174 100 184 110", "M194 104 Q204 94 214 104", "M220 112 Q230 102 240 112", "M154 136 Q164 126 174 136", "M184 134 Q194 124 204 134", "M214 138 Q224 128 234 138", "M176 156 Q186 148 196 156", "M206 156 Q216 148 226 156"]
        return piece(scallops(200, 104, 66, 64, 0, 360, 16) + "Z", c.main, lines(curls + more, h))
    return piece(scallops(200, 104, 66, 64, 142, 398, 12) + " Q242 126 241 108 Q236 94 224 95 Q213 85 200 91 Q187 85 176 95 Q164 94 159 108 Q158 126 148 143Z", c.main, lines(curls, h))


SLICK = ("M160 92 Q172 62 196 52", "M178 80 Q186 62 199 52", "M222 80 Q214 62 201 52", "M240 92 Q228 62 204 52")


@under("hair-ponytail")
def pony_under(c):
    return piece("M202 40 Q258 22 270 92 Q276 160 256 222 Q240 196 244 150 Q242 88 204 62Z", c.main, lines(("M214 42 Q252 50 258 110 Q262 160 254 206", "M212 50 Q244 66 250 120"), sh(c.main, 1.22))) + ell(209, 48, 10, 9, c.trim, 1, sh(c.trim, 0.62), 2)


@item("hair-ponytail")
def pony(c, b):
    h = sh(c.main, 1.22)
    if b:
        return (piece(SMOOTH_BACK, c.main, lines(("M160 130 Q170 90 194 66", "M176 158 Q182 110 197 68", "M224 158 Q218 110 203 68", "M240 130 Q230 90 206 66"), h))
                + piece("M184 62 Q170 130 182 206 Q190 234 200 244 Q210 234 218 206 Q230 130 216 62Z", c.main, lines(("M194 68 Q184 140 194 224", "M206 68 Q216 140 206 224"), h))
                + ell(200, 62, 18, 9, c.trim, 1, sh(c.trim, 0.62), 2))
    return piece(SMOOTH_FRONT, c.main, lines(SLICK, h))


@under("hair-messy-bun")
def bun_under(c):
    return bun_shape(c, 40)


def bun_shape(c, y):
    return piece(scallops(200, y, 25, 20, 0, 360, 9, 1.22) + "Z", c.main, lines((f"M184 {y + 4} Q190 {y - 14} 208 {y - 10}", f"M190 {y + 8} Q206 {y + 8} 214 {y - 4}", f"M194 {y - 2} Q200 {y - 6} 206 {y}"), sh(c.main, 1.25)))


@item("hair-messy-bun")
def bun(c, b):
    h = sh(c.main, 1.22)
    band = lambda y: line(f"M181 {y} Q200 {y + 7} 219 {y}", sh(c.trim, 0.62), 8) + line(f"M181 {y} Q200 {y + 7} 219 {y}", c.trim, 5)
    if b:
        return piece(SMOOTH_BACK, c.main, lines(("M160 130 Q168 84 192 58", "M176 160 Q180 104 197 60", "M224 160 Q220 104 203 60", "M240 130 Q232 84 208 58"), h)) + bun_shape(c, 44) + band(60) + lines(("M184 168 Q180 178 184 188", "M214 168 Q220 178 216 186"), c.main, 3, 1)
    strands = both(lambda: line("M156 104 Q148 126 154 150", sh(c.main, 0.62), 5.4) + line("M156 104 Q148 126 154 150", c.main, 3.4))
    return strands + piece(SMOOTH_FRONT, c.main, lines(SLICK, h)) + band(51)


# ===================================================================== shawls
@item("shawl-chunky-scarf")
def scarf(c, b):
    d = sh(c.main, 0.84)
    o = ""
    if not b:
        o += "".join(line(f"M{x} 338 L{x + 1} 354", sh(c.main, 0.75), 3) for x in range(216, 247, 5))
        o += piece("M208 222 L240 216 Q252 280 248 340 L212 342 Q216 280 208 222Z", c.main,
                   fill("M200 300 L260 298 L260 308 L200 310Z", c.trim) + fill("M200 316 L260 314 L260 324 L200 326Z", c.trim) + fill("M208 222 Q220 280 214 342 L222 342 Q228 280 220 222Z", d, 0.8))
    folds = line("M158 200 Q190 226 242 204", d, 5) + line("M166 216 Q200 240 236 218", d, 4) + line("M164 188 Q200 214 238 190", d, 4)
    return o + piece("M160 180 Q148 200 160 218 Q176 238 202 240 Q230 238 243 218 Q252 198 240 180 Q220 168 200 168 Q178 168 160 180Z", c.main, folds)


@item("shawl-hijab")
def hijab(c, b):
    d = sh(c.main, 0.84)
    if b:
        return piece("M200 42 Q138 42 141 112 Q141 150 149 176 Q134 194 140 222 Q166 280 200 282 Q234 280 260 222 Q266 194 251 176 Q259 150 259 112 Q262 42 200 42Z", c.main,
                     line("M160 84 Q200 130 240 84", d, 4) + line("M150 130 Q200 176 250 130", d, 4) + line("M148 180 Q200 226 252 180", d, 4) + line("M150 220 Q200 262 250 220", d, 4))
    outside = "M200 42 Q138 42 141 112 Q141 150 151 176 Q136 194 144 216 Q168 250 204 250 Q240 248 256 216 Q264 194 249 176 Q259 150 259 112 Q262 42 200 42Z"
    hole = " M200 76 Q159 76 159 118 Q161 152 181 167 Q200 178 219 167 Q239 152 241 118 Q241 76 200 76Z"
    return piece(outside + hole, c.main,
                 line("M152 90 Q170 58 204 58", d, 3.4) + line("M250 96 Q240 66 214 58", d, 3.4) + line("M150 178 Q190 206 238 170", d, 5) + line("M146 200 Q196 230 250 178", d, 5) + line("M156 222 Q206 244 254 200", d, 4))


@item("shawl-dupatta")
def dupatta(c, b):
    d = sh(c.main, 0.84)
    if b:
        tail = lambda: piece("M152 206 Q164 196 180 200 L184 500 L148 500 Q152 340 152 206Z", c.main,
                             fill("M140 470 L190 470 L190 480 L140 480Z", c.trim) + fill("M140 487 L190 487 L190 504 L140 504Z", c.trim) + line("M164 206 Q166 360 162 466", d, 3) + line("M174 206 Q176 360 174 466", d, 3))
        return both(tail)
    return piece("M148 210 Q156 200 172 198 Q178 244 200 246 Q222 244 228 198 Q244 200 252 210 Q248 304 200 312 Q152 304 148 210Z", c.main,
                 line("M150 216 Q156 300 200 306 Q244 300 250 216", c.trim, 7) + line("M156 206 Q166 280 200 284 Q234 280 244 206", d, 3) + line("M164 202 Q172 262 200 265 Q228 262 236 202", d, 3))


@item("shawl-wrap")
def wrap(c, b):
    d = sh(c.main, 0.84)
    edge = [(124, 336), (138, 344), (152, 351), (166, 358), (180, 365), (194, 371)]
    fringe = both(lambda: "".join(line(f"M{x} {y} L{x} {y + 15}", sh(c.main, 0.75), 3) for x, y in edge))
    neck = "Q200 206 174 196" if b else "Q200 232 174 196"
    inner = line("M112 318 Q160 338 200 358 Q240 338 288 318", c.trim, 7) + line("M112 302 Q160 322 200 342 Q240 322 288 302", c.trim, 3)
    inner += line("M150 214 Q134 262 136 320", d, 3) + line("M250 214 Q266 262 264 320", d, 3)
    if not b:
        inner += fill("M196 214 Q214 280 204 380 L222 380 Q226 280 212 210Z", d, 0.8)
    return fringe + piece(f"M174 196 Q138 202 122 244 Q108 290 114 332 Q160 350 200 374 Q240 350 286 332 Q292 290 278 244 Q262 202 226 196 {neck}Z", c.main, inner)


@item("shawl-bandana")
def bandana(c, b):
    if b:
        return (piece("M196 200 Q180 212 178 234 L190 230 L198 210Z", c.main) + piece("M204 200 Q220 212 222 232 L210 230 L202 210Z", c.main)
                + piece("M166 188 Q200 204 234 188 L235 200 Q200 216 165 200Z", c.main) + ell(200, 203, 8, 7, c.main, 1, sh(c.main, 0.62), 2))
    dots = "".join(ell(x, y, 2.4, 2.4, c.trim) for x, y in ((176, 206), (188, 212), (200, 214), (212, 212), (224, 206), (184, 224), (200, 228), (216, 224), (194, 240), (206, 240)))
    return piece("M166 186 Q200 206 234 186 L237 202 Q222 236 200 254 Q178 236 163 202Z", c.main, line("M168 196 Q200 214 232 196", sh(c.main, 0.8), 3) + dots)


# ================================================================ accessories
@item("acc-crossbody-bag")
def bag(c, b):
    o = line("M240 204 Q206 300 158 400", sh(c.main, 0.62), 9) + line("M240 204 Q206 300 158 400", c.main, 5)
    o += piece("M134 398 Q134 390 142 390 L194 390 Q202 390 202 398 L204 440 Q204 454 190 454 L146 454 Q132 454 132 440Z", c.main, fill("M130 446 L206 446 L206 456 L130 456Z", sh(c.main, 0.8)))
    if b:
        return o
    return o + piece("M132 390 L204 390 L203 412 Q200 426 168 428 Q136 426 133 412Z", sh(c.main, 1.1)) + ell(168, 422, 5.5, 5.5, c.trim, 1, sh(c.trim, 0.6), 1.6)


@item("acc-backpack")
def backpack(c, b):
    if not b:
        def strap():
            d = "M168 203 Q156 250 158 326"
            return line(d, sh(c.main, 0.62), 14) + line(d, c.main, 10) + line("M152 286 L164 287", c.trim, 5)
        return both(strap)
    inner = fill("M140 340 L260 340 L260 372 L140 372Z", sh(c.main, 0.86)) + line("M160 236 Q200 214 240 236", sh(c.main, 0.7), 2.4)
    return (line("M188 208 Q200 190 212 208", sh(c.main, 0.62), 6)
            + piece("M152 250 Q152 206 200 206 Q248 206 248 250 L250 352 Q250 366 236 366 L164 366 Q150 366 150 352Z", c.main, inner)
            + piece("M164 288 L236 288 L238 342 Q238 352 228 352 L172 352 Q162 352 162 342Z", c.trim, line("M160 302 L240 302", sh(c.trim, 0.72), 2.4)) + ell(200, 302, 4, 4, sh(c.trim, 0.6)))


def lens(x):
    return f"M{x - 16} 126 Q{x - 16} 111 {x} 111 Q{x + 16} 111 {x + 16} 126 Q{x + 16} 142 {x} 142 Q{x - 16} 142 {x - 16} 126Z"


def temples(c, b):
    if b:
        return line("M147 122 L153 126", c.main, 3.4) + line("M253 122 L247 126", c.main, 3.4)
    return line("M164 122 L150 119", c.main, 3) + line("M236 122 L250 119", c.main, 3) + line("M195 123 Q200 118 205 123", c.main, 3.4)


@item("acc-round-glasses")
def glasses(c, b):
    o = temples(c, b)
    return o if b else o + "".join(fill(lens(x), "#ffffff", 0.07) + line(lens(x), c.main, 3.6) for x in (180, 220))


@item("acc-sunglasses")
def sunglasses(c, b):
    o = temples(c, b)
    if b:
        return o
    for x, s in ((180, -1), (220, 1)):
        q = f"M{x - s * 17} 114 L{x + s * 18} 111 Q{x + s * 18} 142 {x} 142 Q{x - s * 16} 141 {x - s * 17} 114Z"
        o += piece(q, c.trim, fill(f"M{x - 12} 108 L{x - 3} 108 L{x - 13} 146 L{x - 22} 146Z", "#ffffff", 0.22), 1) + line(q, c.main, 3.6)
    return o


@item("acc-hoops")
def hoops(c, b):
    return "".join(ell(x, 149, 8, 10, "none", 1, sh(c.main, 0.62), 4.6) + ell(x, 149, 8, 10, "none", 1, c.main, 2.6) for x in (152, 248))


@item("acc-star-earrings")
def stars(c, b):
    def star(x, y, r):
        p = [(x + (r if i % 2 == 0 else r * 0.45) * math.sin(i * math.pi / 5), y - (r if i % 2 == 0 else r * 0.45) * math.cos(i * math.pi / 5)) for i in range(10)]
        return "M" + " L".join("%.1f %.1f" % q for q in p) + "Z"
    return "".join(line(f"M{x} 137 L{x} 146", sh(c.main, 0.62), 1.8) + piece(star(x, 154, 9), c.main, "", 1.6) for x in (152, 248))


@item("acc-pendant")
def pendant(c, b):
    if b:
        return line("M182 197 Q200 205 218 197", sh(c.main, 0.8), 2.4)
    return (line("M179 199 Q184 236 200 248 Q216 236 221 199", sh(c.main, 0.62), 3.4) + line("M179 199 Q184 236 200 248 Q216 236 221 199", c.main, 2)
            + piece("M200 268 Q186 258 190 250 Q196 245 200 252 Q204 245 210 250 Q214 258 200 268Z", c.trim, "", 1.8))


@item("acc-beanie")
def beanie(c, b):
    knit = lines([f"M{x} 34 Q{200 + (x - 200) * 1.25:.0f} 60 {200 + (x - 200) * 1.35:.0f} 92" for x in range(164, 240, 12)], sh(c.main, 0.82), 2.4)
    low = 8 if b else 0
    ribs = lines([f"M{x} {70 + low} L{x} {112 + low}" for x in range(146, 258, 9)], sh(c.trim, 0.8), 2)
    return (piece("M142 96 Q138 36 200 35 Q262 36 258 96Z", c.main, knit)
            + piece(f"M139 {86 + low} Q200 {70 + low} 261 {86 + low} Q264 {98 + low} 260 {108 + low} Q200 {92 + low} 140 {108 + low} Q136 {98 + low} 139 {86 + low}Z", c.trim, ribs))


@item("acc-cap")
def cap(c, b):
    seams = line("M200 36 L200 92", sh(c.main, 0.8), 2) + line("M196 37 Q166 54 162 96", sh(c.main, 0.8), 2) + line("M204 37 Q234 54 238 96", sh(c.main, 0.8), 2)
    button = ell(200, 37, 6, 3.4, c.trim, 1, sh(c.trim, 0.62), 1.6)
    if b:
        hole = " M182 108 Q184 90 200 90 Q216 90 218 108Z"
        return piece("M143 108 Q138 38 200 37 Q262 38 257 108 Q200 118 143 108Z" + hole, c.main, seams) + line("M180 110 Q200 114 220 110", c.trim, 6) + button
    return (piece("M143 98 Q138 38 200 37 Q262 38 257 98 Q200 84 143 98Z", c.main, seams) + button
            + piece("M145 91 Q200 71 255 91 Q270 108 250 112 Q200 93 150 112 Q130 108 145 91Z", c.trim, line("M147 104 Q200 84 253 104", sh(c.trim, 0.8), 2)))


@item("acc-belt")
def belt(c, b):
    o = piece("M145 361 Q200 371 255 361 L256 379 Q200 389 144 379Z", c.main, line("M144 365 Q200 375 256 365", sh(c.main, 1.25), 1.2) + line("M144 375 Q200 385 256 375", sh(c.main, 1.25), 1.2))
    if b:
        return o
    return o + piece("M187 361 L213 361 L213 390 L187 390Z M193 367 L193 384 L207 384 L207 367Z", c.trim, "", 1.6) + line("M193 375 L206 375", c.trim, 2.6)


@item("acc-watch")
def watch(c, b):
    o = piece("M104 413 L134 418 L132 432 L102 427Z", c.main)
    if b:
        return o
    return o + ell(118, 422.5, 10, 10, c.trim, 1, sh(c.trim, 0.55), 2) + line("M118 422.5 L118 416.5", "#3b3440", 1.8) + line("M118 422.5 L122 424", "#3b3440", 1.8)


# ======================================================================= tops
LONG_SLEEVE = "M150 206 Q126 214 118 262 Q107 330 99 402 Q97 420 106 422 L130 426 Q139 426 141 414 Q152 350 164 280Z"
SHORT_SLEEVE = "M152 205 Q130 211 122 242 L110 296 Q109 303 116 305 L146 311 Q153 312 154 305 L164 250Z"
SLIM_SLEEVE = "M150 206 Q129 213 121 262 Q113 330 104 408 Q103 420 110 422 L128 425 Q136 425 137 415 Q148 350 162 280Z"


def neckline(b, front=222, back=204):
    return f"Q200 {back if b else front} 174 198"


def ribs(c, xs, y0, y1, slant=0):
    return "".join(line(f"M{x} {y0} L{x - slant} {y1}", sh(c, 0.72), 1.3) for x in xs)


def side_shadow(c, bottom=412):
    return fill(f"M236 200 Q248 300 238 {bottom} L272 {bottom} L262 200Z", sh(c, 0.86), 0.7)


def long_sleeves(c, extra="", path=LONG_SLEEVE):
    return both(lambda: piece(path, c, fill("M140 250 Q138 330 124 430 L146 430 L168 260Z", sh(c, 0.86), 0.7) + extra))


def short_sleeves(c, extra=""):
    return both(lambda: piece(SHORT_SLEEVE, c, fill("M146 236 L140 315 L160 315 L170 240Z", sh(c, 0.86), 0.7) + line("M106 290 L156 300", sh(c, 0.75), 1.6) + extra))


def shirt_body(b, front=222, hem="L143 398 Q143 408 155 408 L245 408 Q257 408 257 398"):
    return f"M174 198 Q152 202 146 210 Q142 246 146 300 {hem} L254 300 Q258 246 254 210 Q248 202 226 198 {neckline(b, front)}Z"


@item("top-stripe-sweater")
def sweater(c, b):
    m, k = c.main, c.trim
    d = sh(m, 0.86)
    cuffs = fill("M100 292 L170 304 L168 322 L98 310Z", k) + fill("M90 400 L150 409 L150 432 L90 428Z", d) + ribs(m, range(104, 142, 6), 404, 424, 3)
    i = fill("M236 200 Q250 300 238 410 L265 410 L265 200Z", d, 0.7) + fill("M130 292 Q200 306 270 292 L270 312 Q200 326 130 312Z", k)
    i += fill("M130 386 L270 386 L270 410 L130 410Z", d) + ribs(m, range(148, 258, 7), 389, 405)
    i += line("M150 340 Q160 352 158 372", sh(m, 0.75), 2, 0.7) + line("M250 336 Q240 350 243 372", sh(m, 0.75), 2, 0.7)
    neck = "Q200 214 174 198" if not b else "Q200 203 174 198"
    return long_sleeves(m, cuffs) + piece(f"M174 198 Q152 202 146 210 Q140 246 145 300 L141 390 Q141 405 154 406 L246 406 Q259 405 259 390 L255 300 Q260 246 254 210 Q248 202 226 198 {neck}Z", m, i)


@item("top-bolt-tee")
def tee(c, b):
    m = c.main
    i = fill("M236 200 Q248 300 238 412 L262 412 L262 200Z", sh(m, 0.86), 0.7) + line("M140 399 L262 399", sh(m, 0.75), 1.6)
    i += line("M170 199 Q200 231 230 199" if not b else "M170 201 Q200 211 230 201", sh(m, 0.75), 2)
    if not b:
        i += piece("M206 250 L182 292 L197 292 L190 326 L219 280 L203 280 L214 250Z", c.trim, "", 1.8)
    return short_sleeves(m) + piece(shirt_body(b), m, i)


@item("top-hoodie")
def hoodie(c, b):
    m = c.main
    d = sh(m, 0.86)
    cuffs = fill("M90 400 L150 409 L150 432 L90 428Z", d) + ribs(m, range(104, 142, 6), 404, 424, 3)
    i = side_shadow(m, 414) + fill("M130 390 L270 390 L270 414 L130 414Z", d) + ribs(m, range(148, 258, 7), 393, 409)
    if not b:
        i += piece("M170 328 L230 328 L246 370 L246 386 L154 386 L154 370Z", sh(m, 0.94), "", 1.8)
    o = long_sleeves(m, cuffs) + piece(shirt_body(b, 216, "L141 394 Q141 410 154 410 L246 410 Q259 410 259 394"), m, i)
    if b:
        return o + piece("M160 198 Q158 184 200 184 Q242 184 240 198 Q246 246 200 268 Q154 246 160 198Z", sh(m, 0.96), line("M170 196 Q200 214 230 196", d, 3) + line("M200 214 L200 264", d, 2.4))
    o += piece("M164 208 Q156 174 200 170 Q244 174 236 208Z", sh(m, 0.8))
    o += piece("M163 206 Q158 186 175 178 Q182 204 200 214 Q218 204 225 178 Q242 186 237 206 Q218 231 200 233 Q182 231 163 206Z", m, line("M168 196 Q182 220 200 223 Q218 220 232 196", d, 3))
    return o + both(lambda: line("M188 222 Q185 250 187 272", sh(c.trim, 0.7), 4.4) + line("M188 222 Q185 250 187 272", c.trim, 2.8))


def collar(c, w=1.8):
    return both(lambda: piece("M178 190 Q168 194 166 206 L182 226 L200 212 Q184 206 178 190Z", c, "", w))


def back_collar(c):
    return piece("M176 192 Q200 184 224 192 L230 204 Q200 216 170 204Z", c, "", 1.8)


def buttons(c, x, ys, r=2.6):
    return "".join(ell(x, y, r, r, c) for y in ys)


@item("top-check-shirt")
def check_shirt(c, b):
    m, k = c.main, c.trim
    grid = lambda xs, ys: "".join(line(f"M{x} 190 L{x} 440", k, 5, 0.5) for x in xs) + "".join(line(f"M80 {y} Q200 {y + 6} 320 {y}", k, 5, 0.5) for y in ys)
    sleeve = "".join(line(f"M{118 + i * 14} 200 L{98 + i * 14} 430", k, 4.5, 0.5) for i in range(4)) + "".join(line(f"M90 {y} L170 {y + 12}", k, 4.5, 0.5) for y in range(226, 420, 26))
    sleeve += fill("M90 402 L150 411 L150 432 L90 428Z", sh(m, 0.86))
    i = grid(range(152, 256, 24), range(222, 420, 26)) + side_shadow(m, 430)
    hem = "L142 398 Q144 414 162 420 Q200 408 238 420 Q256 414 258 398"
    if b:
        return long_sleeves(m, sleeve) + piece(shirt_body(b, 222, hem), m, i) + back_collar(m)
    i += fill("M193 200 L207 200 L207 430 L193 430Z", sh(m, 0.92)) + line("M193 200 L193 430", sh(m, 0.7), 1.4) + buttons("#fffdf7", 200, range(240, 410, 32))
    return long_sleeves(m, sleeve) + piece(shirt_body(b, 222, hem), m, i) + collar(m)


@item("top-kurta")
def kurta(c, b):
    m, k = c.main, c.trim
    d = sh(m, 0.86)
    cuffs = line("M92 406 L150 414", k, 6)
    i = fill("M236 200 Q250 330 250 590 L290 590 L262 200Z", d, 0.7) + line("M110 558 Q200 566 290 558", k, 8) + line("M110 546 Q200 554 290 546", k, 2)
    i += lines(("M172 420 Q168 490 162 540", "M214 430 Q218 490 220 540"), d, 2.6, 0.8)
    shape = f"M174 198 Q152 202 146 210 Q142 246 147 300 Q147 390 138 460 L128 562 Q128 570 136 571 L264 571 Q272 570 272 562 L262 460 Q253 390 253 300 Q258 246 254 210 Q248 202 226 198 {neckline(b, 216)}Z"
    if not b:
        i += line("M172 199 Q200 226 228 199", k, 7) + fill("M192 212 L208 212 L208 312 L200 320 L192 312Z", k) + buttons(sh(k, 0.6), 200, (236, 258, 280, 302), 2.4)
    else:
        i += line("M172 200 Q200 210 228 200", k, 6)
    slits = both(lambda: line("M137 480 L130 566", sh(m, 0.62), 3))
    return long_sleeves(m, cuffs, SLIM_SLEEVE) + piece(shape, m, i) + slits


@item("top-turtleneck")
def turtleneck(c, b):
    m = c.main
    i = side_shadow(m) + "".join(line(f"M{x} 200 Q{200 + (x - 200) * 0.94:.0f} 310 {x} 412", sh(m, 0.88), 1.5) for x in range(152, 252, 8)) + line("M140 396 L262 396", sh(m, 0.75), 1.6)
    o = long_sleeves(m, line("M92 408 L150 416", sh(m, 0.75), 1.6), SLIM_SLEEVE) + piece(shirt_body(b, 206, "Q152 340 148 398 Q148 406 156 406 L244 406 Q252 406 252 398 Q248 340"), m, i)
    return o + piece("M183 174 Q200 182 217 174 Q221 190 224 204 Q200 216 176 204 Q179 190 183 174Z", m, ribs(m, range(182, 220, 6), 172, 212) + line("M181 187 Q200 196 219 187", sh(m, 0.8), 2))


@item("top-polo")
def polo(c, b):
    m, k = c.main, c.trim
    cuff = line("M106 297 L158 308", k, 6)
    i = side_shadow(m) + line("M140 399 L262 399", sh(m, 0.75), 1.6)
    if b:
        return short_sleeves(m, cuff) + piece(shirt_body(b), m, i) + back_collar(k)
    i += fill("M192 206 L208 206 L208 274 L192 274Z", sh(m, 0.92)) + line("M192 206 L192 274 L208 274 L208 206", sh(m, 0.7), 1.4) + buttons(k, 200, (238, 258))
    return short_sleeves(m, cuff) + piece(shirt_body(b), m, i) + collar(k)


# ---- outer layers: open at the front, so the base layer shows
OUTER_SLEEVE = "M150 203 Q122 211 113 262 Q102 330 94 404 Q92 424 102 426 L133 431 Q143 431 145 417 Q156 352 168 280Z"


def outer_sleeves(c, extra=""):
    return both(lambda: piece(OUTER_SLEEVE, c, fill("M142 250 Q140 330 126 436 L150 436 L172 260Z", sh(c, 0.86), 0.7) + extra))


def outer_body(c, b, hem, inner="", opening=182, back_inner=""):
    """Two open front panels, or one closed back."""
    if b:
        return piece(f"M174 196 Q150 200 143 209 Q138 246 142 300 L139 {hem - 8} Q139 {hem} 148 {hem} L252 {hem} Q261 {hem} 261 {hem - 8} L258 300 Q262 246 257 209 Q250 200 226 196 Q200 204 174 196Z", c, back_inner)
    return both(lambda: piece(f"M176 195 Q150 200 143 209 Q138 246 142 300 L139 {hem - 8} Q139 {hem} 148 {hem} L{opening} {hem} L{opening} 290 Q{opening} 232 176 195Z", c, inner))


@item("top-denim-jacket")
def denim_jacket(c, b):
    m = c.main
    s = sh(m, 1.4)
    cuffs = line("M88 408 L150 418", s, 1.5) + fill("M88 410 L150 420 L150 436 L88 432Z", sh(m, 0.88))
    front = line("M140 250 L186 250", s, 1.5) + line("M160 254 L156 372", s, 1.5) + line("M174 254 L176 372", s, 1.5) + fill("M130 374 L190 374 L190 392 L130 392Z", sh(m, 0.88)) + line("M130 374 L190 374", s, 1.5)
    front += piece("M150 256 L174 256 L174 276 L162 283 L150 276Z", sh(m, 1.08), "", 1.6) + buttons(c.trim, 178, (244, 284, 324, 364), 2.8)
    back = line("M136 250 L264 250", s, 1.5) + line("M168 252 L174 372", s, 1.5) + line("M232 252 L226 372", s, 1.5) + fill("M130 374 L270 374 L270 392 L130 392Z", sh(m, 0.88)) + line("M130 374 L270 374", s, 1.5)
    o = outer_sleeves(m, cuffs) + outer_body(m, b, 388, front, 184, back)
    return o + (back_collar(m) if b else both(lambda: piece("M178 188 Q164 192 160 204 L170 232 L186 220 Q180 204 178 188Z", sh(m, 1.06), "", 1.8)))


@item("top-bomber")
def bomber(c, b):
    m, k = c.main, c.trim
    cuffs = fill("M84 404 L152 414 L150 438 L84 434Z", k) + ribs(k, range(98, 146, 6), 408, 430, 3)
    hem = lambda x1: fill(f"M130 376 L{x1} 376 L{x1} 402 L130 402Z", k) + ribs(k, range(144, x1, 7), 379, 396)
    front = hem(190) + line("M154 318 L166 346", sh(m, 0.66), 2.4) + line("M181 220 L181 398", sh(m, 0.62), 2.4)
    o = outer_sleeves(m, cuffs) + outer_body(m, b, 398, front, 183, hem(266) + side_shadow(m, 376))
    if b:
        return o + piece("M174 190 Q200 182 226 190 L228 202 Q200 212 172 202Z", k, ribs(k, range(180, 226, 7), 186, 208))
    return o + both(lambda: piece("M178 188 Q168 192 168 202 Q174 226 183 240 L190 232 Q182 212 178 188Z", k, "", 1.8))


@item("top-cardigan")
def cardigan(c, b):
    m, k = c.main, c.trim
    cuffs = fill("M88 404 L150 414 L150 436 L88 432Z", sh(m, 0.88)) + ribs(m, range(100, 146, 6), 408, 428, 3)
    knit = "".join(line(f"M{x} 206 L{x} 450", sh(m, 0.9), 1.6) for x in range(146, 260, 9))
    front = knit + fill("M172 190 Q184 240 176 300 L176 460 L190 460 L190 190Z", sh(m, 1.12)) + piece("M148 372 L170 372 L170 404 L148 404Z", sh(m, 0.95), line("M146 380 L172 380", sh(m, 0.75), 1.8), 1.6) + buttons(k, 180, (300, 332, 364, 396, 428), 3)
    back = knit + fill("M130 432 L270 432 L270 452 L130 452Z", sh(m, 0.88))
    return outer_sleeves(m, cuffs) + outer_body(m, b, 446, front, 185, back)


@item("top-puffer-vest")
def puffer(c, b):
    m, k = c.main, c.trim
    rows = lambda x0, x1: "".join(line(f"M{x0} {y} Q{(x0 + x1) / 2} {y + 9} {x1} {y}", sh(m, 0.74), 2.4) + line(f"M{x0} {y + 8} Q{(x0 + x1) / 2} {y + 17} {x1} {y + 8}", sh(m, 1.2), 2.4, 0.7) for y in range(232, 392, 27))
    zipper = line("M183 200 L183 400", k, 3.4)
    o = outer_body(m, b, 398, rows(130, 190) + zipper, 185, rows(130, 270))
    if b:
        return o + piece("M174 182 Q200 174 226 182 L230 203 Q200 213 170 203Z", m, line("M172 192 Q200 200 228 192", sh(m, 0.74), 2.4))
    return o + both(lambda: piece("M176 178 Q164 184 164 202 Q174 226 185 238 L190 214 Q182 200 176 178Z", m, line("M166 194 Q176 212 188 224", sh(m, 0.74), 2.4)))


# ==================================================================== bottoms
def fly(c):
    return line("M152 428 Q172 426 176 400", sh(c, 0.82), 2.4) + line("M248 428 Q228 426 224 400", sh(c, 0.82), 2.4) + line("M200 400 L200 476", sh(c, 0.82), 2.4)


def back_pockets(c, stitch):
    p = lambda x: f"M{x} 420 L{x + 28} 420 L{x + 28} 446 L{x + 14} 454 L{x} 446Z"
    return "".join(fill(p(x), sh(c, 1.1)) + line(p(x), stitch, 1.5) for x in (160, 212)) + line("M200 400 L200 480", sh(c, 0.82), 2)


def inner_legs(c, end, outer=14):
    d = sh(c, 0.82)
    return both(lambda: fill(f"M200 470 Q194 560 193 {end} L{193 - outer} {end} Q180 560 190 462Z", d, 0.55))


def waistband(c, y=394):
    return fill(f"M140 372 L260 372 L260 {y} L140 {y}Z", sh(c, 1.1)) + line(f"M144 {y} L256 {y}", sh(c, 0.68), 1.6)


@item("bottom-wide-jeans")
def wide_jeans(c, b):
    m = c.main
    d, l = sh(m, 0.82), sh(m, 1.35)
    i = fill("M200 470 Q206 560 207 700 L226 700 Q224 560 214 460Z", d, 0.6) + fill("M193 700 Q193 570 200 478 L190 478 Q180 580 176 700Z", d, 0.6)
    i += line("M144 440 Q137 560 138 692", l, 1.6, 0.8) + line("M256 440 Q263 560 262 692", l, 1.6, 0.8) + line("M124 676 Q160 682 194 680", l, 1.6) + line("M206 680 Q240 682 276 676", l, 1.6)
    i += back_pockets(m, l) if b else fly(m) + line("M208 402 L208 440 Q207 452 200 456", l, 1.4)
    return piece("M149 378 L251 378 Q262 440 266 520 Q271 610 272 690 L207 694 Q207 570 200 478 Q193 570 193 694 L128 690 Q129 610 134 520 Q138 440 149 378Z", m, i)


@item("bottom-pleated-skirt")
def pleated_skirt(c, b):
    m = c.main
    i = "".join(fill(f"M{200 + a} 394 L{200 + a * 2.1} 580 L{200 + a * 2.1 + 9} 580 L{200 + a + 4} 394Z", sh(m, 0.84), 0.8) for a in (-42, -28, -14, 0, 14, 28, 40))
    i += fill("M140 372 L260 372 L260 394 L140 394Z", sh(m, 1.12)) + line("M145 394 L255 394", sh(m, 0.65), 1.8)
    if b:
        i += line("M200 380 L200 440", sh(m, 0.6), 2)
    return piece("M149 378 L251 378 Q264 460 280 554 Q240 570 200 570 Q160 570 120 554 Q136 460 149 378Z", m, i)


@item("bottom-slim-jeans")
def slim_jeans(c, b):
    m = c.main
    l = sh(m, 1.35)
    i = inner_legs(m, 760, 12) + both(lambda: line("M150 440 Q152 600 166 750", l, 1.5, 0.8) + line("M158 736 L194 739", l, 1.5) + line("M158 600 Q172 606 186 600", sh(m, 0.82), 2, 0.7) + line("M160 612 Q172 617 184 612", sh(m, 0.82), 2, 0.7))
    i += back_pockets(m, l) if b else fly(m) + line("M208 402 L208 440 Q207 452 200 456", l, 1.4)
    return piece("M150 378 L250 378 Q257 430 251 520 Q247 620 237 750 L208 753 Q207 600 200 478 Q193 600 192 753 L163 750 Q153 620 149 520 Q143 430 150 378Z", m, i)


@item("bottom-cargo")
def cargo(c, b):
    m = c.main
    s = sh(m, 0.74)
    i = inner_legs(m, 760) + both(lambda: line("M142 726 L196 730", s, 2)) + waistband(m)
    i += back_pockets(m, s) if b else fly(m)
    o = piece("M149 378 L251 378 Q263 440 263 520 Q263 620 254 742 L207 746 Q207 590 200 478 Q193 590 193 746 L146 742 Q137 620 137 520 Q137 440 149 378Z", m, i)
    return o + both(lambda: piece("M134 540 L166 540 L166 592 L134 592Z", sh(m, 1.05), line("M132 556 L168 556", s, 2), 1.8) + ell(150, 556, 2.6, 2.6, s))


@item("bottom-shorts")
def shorts(c, b):
    m = c.main
    l = sh(m, 1.35)
    i = inner_legs(m, 560) + both(lambda: line("M126 532 L200 536", l, 1.6)) + waistband(m)
    i += back_pockets(m, l) if b else fly(m)
    return piece("M149 378 L251 378 Q263 440 270 542 L206 547 Q205 510 200 478 Q195 510 194 547 L130 542 Q137 440 149 378Z", m, i)


@item("bottom-joggers")
def joggers(c, b):
    m, k = c.main, c.trim
    i = inner_legs(m, 760) + waistband(m) + both(lambda: line("M143 400 Q137 540 154 730", k, 6)) + ribs(m, range(148, 256, 8), 380, 392)
    if b:
        i += line("M200 396 L200 480", sh(m, 0.82), 2)
    else:
        i += both(lambda: line("M152 430 Q168 428 174 398", sh(m, 0.75), 2)) + line("M200 396 L200 476", sh(m, 0.82), 2)
        i += line("M196 390 Q190 408 192 424", k, 3) + line("M204 390 Q210 408 208 420", k, 3)
    legs = piece("M149 378 L251 378 Q263 440 261 520 Q260 640 242 734 L207 738 Q207 590 200 478 Q193 590 193 738 L158 734 Q140 640 139 520 Q137 440 149 378Z", m, i)
    return legs + both(lambda: piece("M160 732 L193 735 L192 757 L163 754Z", sh(m, 0.9), ribs(m, range(165, 194, 6), 733, 758), 1.8))


@item("bottom-flared")
def flared(c, b):
    m = c.main
    i = inner_legs(m, 780) + waistband(m) + both(lambda: line("M176 400 Q172 580 166 764", sh(m, 0.8), 1.8))
    i += line("M200 396 L200 480", sh(m, 0.8), 2)
    return piece("M150 378 L250 378 Q258 430 253 520 Q250 610 268 776 L205 780 Q207 600 200 478 Q193 600 195 780 L132 776 Q150 610 147 520 Q142 430 150 378Z", m, i)


@item("bottom-maxi-skirt")
def maxi_skirt(c, b):
    m, k = c.main, c.trim
    d = sh(m, 0.84)
    i = "".join(line(f"M{200 + a} 396 Q{200 + a * 1.4:.0f} 560 {200 + a * 1.9:.0f} 760", d, 3, 0.8) for a in (-38, -24, -9, 9, 24, 38))
    i += line("M100 560 Q200 578 300 560", k, 5) + line("M90 716 Q200 736 310 716", k, 8) + waistband(m)
    return piece("M149 378 L251 378 Q262 480 284 742 Q242 756 200 756 Q158 756 116 742 Q138 480 149 378Z", m, i)


# ====================================================================== socks
def sock_foot(c):
    return piece(FOOT, c, fill("M183 760 L200 760 L200 816 L184 816Z", "#000000", 0.1))


SOCK_SHADE = lambda y: fill(f"M183 {y} L200 {y} L200 785 L182.5 785Z", "#000000", 0.1)


@item("socks-striped-crew")
def crew(c, b):
    stripe = lambda y: fill(f"M155 {y} Q178 {y + 6} 200 {y} L200 {y + 8} Q178 {y + 14} 155 {y + 8}Z", c.trim)
    return both(lambda: sock_foot(c.main) + piece("M162 660 L191.5 660 Q191 720 191 782 L165 782 Q164 720 162 660Z", c.main, stripe(702) + stripe(718) + fill("M183 655 L200 655 L200 785 L182 785Z", "#000000", 0.1)))


@item("socks-ankle")
def ankle(c, b):
    return both(lambda: sock_foot(c.main) + piece("M163 734 L191 734 L191 782 L165 782Z", c.main, fill("M158 730 L196 730 L196 744 L158 744Z", c.trim) + fill("M183 730 L200 730 L200 785 L183 785Z", "#000000", 0.1)))


@item("socks-knee-high")
def knee_high(c, b):
    return both(lambda: sock_foot(c.main) + piece("M156 590 L194 590 Q192 680 191 782 L165 782 Q161 690 156 590Z", c.main,
                              fill("M150 586 L200 586 L200 604 L150 604Z", c.trim) + fill("M150 612 L200 612 L200 618 L150 618Z", c.trim) + ribs(c.trim, range(160, 196, 6), 588, 602) + SOCK_SHADE(586)))


@item("socks-tights")
def tights(c, b):
    return both(lambda: sock_foot(c.main) + piece("M152 392 L200 392 Q200 520 193.5 600 Q190.5 680 190 782 L165 782 Q160 690 157.5 610 Q150 500 152 392Z", c.main, fill("M188 392 L206 392 L196 785 L183 785Z", "#000000", 0.14)))


# ====================================================================== shoes
def sole(c, top=808):
    return piece(f"M143 {top} Q170 {top + 5} 201 {top} Q204 824 195 824 L149 824 Q140 824 143 {top}Z", c, line("M140 817 L206 817", sh(c, 0.8), 1.6))


@item("shoes-high-tops")
def high_tops(c, b):
    def one():
        toe = "M143 812 Q146 792 160 790 Q180 786 199 796 L201 816 L143 816Z" if not b else "M170 762 L188 762 L190 816 L168 816Z"
        o = piece("M159 762 Q159 778 149 792 Q141 806 146 814 L199 814 Q201 800 198 786 L197 762 Q178 772 159 762Z", c.main, fill(toe, c.trim))
        if not b:
            o += "".join(line(f"M{164 - i * 2} {774 + i * 6} L{191 + i} {775 + i * 6}", "#ffffff", 3) for i in range(3))
        return o + sole(c.sole)
    return both(one)


@item("shoes-ankle-boots")
def ankle_boots(c, b):
    def one():
        i = fill("M186 712 Q184 770 192 814 L206 814 L206 712Z", sh(c.main, 0.84), 0.7)
        i += fill("M172 714 L186 714 L184 754 L174 754Z", c.trim) if not b else line("M178 716 L178 812", sh(c.main, 0.6), 2)
        loop = line("M174 717 Q178 706 183 717", c.trim, 3.4) if b else ""
        return (loop + piece("M160 716 L194 716 Q193 760 199 790 L200 814 L146 814 Q141 804 150 793 Q161 778 160 716Z", c.main, i)
                + piece("M143 807 Q170 812 201 807 L203 825 L142 825Z", c.sole, line("M140 816 L206 816", sh(c.sole, 1.5), 1.6)))
    return both(one)


@item("shoes-sneakers")
def sneakers(c, b):
    def one():
        if b:
            i = fill("M168 776 L190 776 L188 796 L170 796Z", c.trim)
        else:
            i = fill("M143 814 Q144 800 156 796 Q178 790 200 800 L201 816Z", sh(c.main, 0.92)) + line("M150 804 Q160 796 162 784", c.trim, 5)
            i += "".join(line(f"M{166 - n * 2} {787 + n * 5} L{188 + n} {788 + n * 5}", "#ffffff", 2.6) for n in range(3))
        return piece("M161 777 Q157 787 149 794 Q141 804 145 814 L200 814 Q202 800 197 788 L195 776 Q178 787 161 777Z", c.main, i) + sole(c.sole)
    return both(one)


@item("shoes-loafers")
def loafers(c, b):
    def one():
        i = fill("M188 776 L206 776 L206 818 L190 818Z", sh(c.main, 0.86), 0.7)
        top = "Q178 786 161 780" if b else "Q190 798 176 798 Q164 797 161 780"
        if not b:
            i += line("M152 803 Q176 795 198 803", c.trim, 6) + line("M150 811 Q158 800 172 800", sh(c.main, 0.7), 1.6)
        return piece(f"M161 780 Q156 790 149 797 Q142 806 146 816 L199 816 Q202 800 196 779 {top}Z", c.main, i) + piece("M144 813 Q170 817 201 813 L202 824 L144 824Z", c.sole)
    return both(one)


@item("shoes-sandals")
def sandals(c, b):
    def strap(d):
        return line(d, sh(c.main, 0.62), 9.4) + line(d, c.main, 6)
    def one():
        o = piece("M147 810 Q172 814 198 810 Q202 824 194 824 L150 824 Q142 824 147 810Z", c.sole, line("M140 818 L206 818", sh(c.sole, 0.78), 1.6))
        o += strap("M165 777 Q178 783 191 777")
        if b:
            return o + strap("M178 780 L178 808")
        return o + strap("M157 796 Q174 789 191 798") + ell(188, 779, 3, 3, c.trim, 1, sh(c.trim, 0.6), 1.2)
    return both(one)


@item("shoes-rain-boots")
def rain_boots(c, b):
    def one():
        i = fill("M184 640 Q184 760 192 816 L208 816 L208 640Z", sh(c.main, 0.84), 0.7) + fill("M146 638 L204 638 L204 656 L146 656Z", c.trim)
        i += line("M164 668 Q166 720 164 770", "#ffffff", 4, 0.45) if not b else line("M176 660 L176 806", sh(c.main, 0.75), 2)
        return piece("M153 640 L197 640 Q196 720 198 784 Q202 800 200 814 L146 814 Q141 804 150 793 Q160 778 158 740Z", c.main, i) + sole(c.sole)
    return both(one)
