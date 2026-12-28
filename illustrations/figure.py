"""The avatar itself: body, head, faces, base-layer clothing and slot masks."""

from draw import both, ell, fill, line, piece, role, shade

SKIN = role("skin", "#d99a6c")
HAIR = role("hair", "#4a2c2a")
INK = "#2b2230"

LEG = "M155 395 L199 395 Q199 520 192 600 Q189 680 187 775 L168 775 Q162 690 160 610 Q153 500 155 395Z"
FOOT = "M167 764 Q166 780 156 794 Q150 808 160 812 L188 812 Q194 806 191 790 L190 764Z"
ARM = "M144 216 Q129 236 125 300 Q120 360 111 418 Q105 436 108 450 Q112 466 121 463 Q131 457 130 440 L131 422 Q143 362 149 310 Q156 262 160 224Z"
TORSO = "M186 160 L186 190 Q184 201 160 206 Q142 211 141 230 L151 300 Q157 340 154 366 Q151 390 152 412 L248 412 Q249 390 246 366 Q243 340 249 300 L259 230 Q258 211 240 206 Q216 201 214 190 L214 160Z"


def body(back):
    dark = shade(SKIN, 0.86)
    o = both(lambda: piece(LEG, SKIN, fill("M188 395 L205 395 L195 780 L184 780Z", dark, 0.7)) + piece(FOOT, SKIN))
    o += both(lambda: piece(ARM, SKIN) + line("M129 428 Q134 440 127 450", shade(SKIN, 0.62), 2))
    return o + piece(TORSO, SKIN, fill("M180 172 Q200 200 220 172 L220 190 Q200 208 180 190Z", dark))


BASE = "#d9dce3"


def base_bottom(back):
    return piece("M153 372 L247 372 Q252 420 250 480 L204 482 L200 440 L196 482 L150 480 Q148 420 153 372Z", BASE)


def base_top(back):
    return piece(
        "M170 203 Q150 207 139 216 L124 266 L148 274 L152 300 Q156 340 152 384 L248 384 Q244 340 248 300 L252 274 L276 266 L261 216 Q250 207 230 203 Q200 226 170 203Z",
        BASE,
        fill("M225 200 L262 210 L250 390 L230 390Z", shade(BASE, 0.9), 0.7),
    )


def head(back):
    o = "".join(ell(x, 126, 8, 12, SKIN, 1, shade(SKIN, 0.62), 2) for x in (154, 246))
    return o + piece("M155 108 Q155 62 200 62 Q245 62 245 108 Q246 148 224 166 Q200 184 176 166 Q154 148 155 108Z", SKIN)


# ---------------------------------------------------------------------- faces
def _eyes(rx=5.6, ry=7.6, lid=2.4, lashes=False):
    o = ""
    for x in (180, 220):
        o += ell(x, 125, rx, ry, INK) + ell(x + 2, 122, 2, 2, "#ffffff")
    o += line("M172 118 Q179 112 187 117", INK, lid) + line("M213 117 Q221 112 228 118", INK, lid)
    if lashes:
        o += line("M172 118 L168 114", INK, 2) + line("M228 118 L232 114", INK, 2)
    return o


def _cheeks(o=0.32):
    return ell(170, 143, 9, 5, "#e8705a", o) + ell(230, 143, 9, 5, "#e8705a", o)


def _brows(w=3.2, lift=0):
    return line(f"M171 {107 - lift} Q180 {101 - lift} 188 {106 - lift}", HAIR, w) + line(
        f"M212 {106 - lift} Q220 {101 - lift} 229 {107 - lift}", HAIR, w
    )


NOSE = lambda: line("M199 132 Q203 139 197 141", shade(SKIN, 0.84), 2.4)
LIP = "#8c3b3b"


def _smile(depth=9, x=11):
    return line(f"M{200 - x} 153 Q200 {153 + depth} {200 + x} 153", LIP, 2.8)


def _freckles():
    spots = [(163, 139), (170, 136), (176, 141), (168, 146), (224, 141), (230, 136), (237, 139), (232, 146), (193, 137), (207, 137)]
    return "".join(ell(x, y, 1.4, 1.4, shade(SKIN, 0.66), 0.8) for x, y in spots)


def _grin():
    return piece("M186 151 Q200 155 214 151 Q212 167 200 167 Q188 167 186 151Z", LIP, fill("M184 149 L216 149 L214 157 Q200 160 186 157Z", "#ffffff"), 1.8)


def _narrow_eyes():
    o = ""
    for x in (180, 220):
        o += ell(x, 126, 5.4, 5, INK) + ell(x + 2, 124, 1.7, 1.7, "#ffffff")
    return o + line("M170 124 Q179 117 189 123", INK, 2.6) + line("M211 123 Q221 117 230 124", INK, 2.6)


FACES = {
    "face-calm": lambda: _eyes() + _cheeks() + _brows() + NOSE() + _smile(),
    "face-lashes": lambda: _eyes(lashes=True) + _cheeks(0.4) + _brows(2.6, 1) + NOSE() + _smile(12, 13),
    "face-freckles": lambda: _eyes() + _cheeks(0.22) + _freckles() + _brows() + NOSE() + _smile(10, 12),
    "face-grin": lambda: _eyes(5.6, 7) + _cheeks() + _brows(3.4, 2) + NOSE() + _grin(),
    "face-narrow": lambda: _narrow_eyes() + _cheeks() + _brows(3) + NOSE() + _smile(8, 10),
    "face-bold": lambda: _eyes(6.2, 8.2) + _cheeks(0.25) + _brows(5) + NOSE() + _smile(5, 10),
}

# ---------------------------------------------------------------------- masks
# Drawn for shape a. The app trims a teen's own drawing to the front mask and
# fills the back mask with the drawing's main colour.
_HEAD_AREA = "M200 14 Q112 14 112 110 L112 330 Q200 350 288 330 L288 110 Q288 14 200 14Z"
_FACE_HOLE = "M200 84 Q158 84 158 118 Q160 152 180 168 Q200 180 220 168 Q240 152 242 118 Q242 84 200 84Z"
_TOP_AREA = "M170 176 Q140 196 118 206 Q100 260 88 420 L92 438 L146 438 L150 330 L132 580 L268 580 L250 330 L254 438 L308 438 L312 420 Q300 260 282 206 Q260 196 230 176Z"
_LOWER_AREA = "M144 366 L256 366 Q276 480 296 772 L104 772 Q124 480 144 366Z"
_SOCK_AREA = "M148 388 L252 388 L252 500 L246 760 Q250 790 250 818 L204 818 L200 500 L196 818 L150 818 Q150 790 154 760 L148 500Z"
_SHOE_AREA = "M150 632 L250 632 L250 760 Q268 796 268 828 L132 828 Q132 796 150 760Z"
_SHAWL_AREA = "M200 30 Q130 30 130 112 L142 180 Q108 220 104 350 L150 350 L150 512 L250 512 L250 350 L296 350 Q292 220 258 180 L270 112 Q270 30 200 30Z"
_ANYWHERE = "M200 14 Q120 14 120 110 L128 190 Q104 240 84 420 L92 480 L124 480 L130 828 L270 828 L276 480 L308 480 L316 420 Q296 240 272 190 L280 110 Q280 14 200 14Z"

MASKS = {
    "hair": (_HEAD_AREA + _FACE_HOLE, _HEAD_AREA),
    "shawl": (_SHAWL_AREA + _FACE_HOLE, _SHAWL_AREA),
    "accessories": (_ANYWHERE, _ANYWHERE),
    "top": (_TOP_AREA, _TOP_AREA),
    "bottoms": (_LOWER_AREA, _LOWER_AREA),
    "socks": (_SOCK_AREA, _SOCK_AREA),
    "shoes": (_SHOE_AREA, _SHOE_AREA),
}


def mask(slot, back):
    return f'<path d="{MASKS[slot][back]}" fill="#fff" fill-rule="evenodd"/>'
