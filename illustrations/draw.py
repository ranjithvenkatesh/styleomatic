"""Drawing primitives: colour roles, body-shape warping and SVG pieces.

Colours are either hex values or role references such as
``var(--main,#e8705a)``. Shades of a role are written as ``color-mix`` so a
drawing follows its CSS variables without any script.
"""

import itertools
import math
import re

_ids = itertools.count()


def reset_ids():
    """Start clip-path ids at c0 again, so every file is reproducible."""
    global _ids
    _ids = itertools.count()


def role(name, default):
    return f"var(--{name},{default})"


def shade(colour, factor):
    """Darken (factor < 1) or lighten (factor > 1) a colour."""
    if colour.startswith("#"):
        rgb = [int(colour[i : i + 2], 16) for i in (1, 3, 5)]
        if factor <= 1:
            rgb = [v * factor for v in rgb]
        else:
            rgb = [v + (255 - v) * (factor - 1) for v in rgb]
        return "#%02x%02x%02x" % tuple(int(v) for v in rgb)
    keep = factor if factor <= 1 else 2 - factor
    other = "#000" if factor <= 1 else "#fff"
    return f"color-mix(in srgb,{colour} {round(keep * 100, 1):g}%,{other})"


# --------------------------------------------------------------- body shapes
# Everything is drawn once, for shape "a". The other shapes scale the width at
# each height, the arm thickness, and the length of torso and legs.
HEIGHTS = [100, 150, 185, 215, 270, 330, 400, 470, 600, 700, 760, 800]
SHAPES = {
    "a": dict(w=[1] * 12, arm=1, torso=1, leg=1),
    "b": dict(w=[0.98, 0.97, 0.93, 0.93, 0.9, 0.9, 0.89, 0.87, 0.88, 0.92, 0.96, 1], arm=0.88, torso=1.04, leg=1.07),
    "c": dict(w=[1.01, 1.04, 1.18, 1.2, 1.2, 1.16, 1.04, 1.06, 1.08, 1.08, 1.04, 1], arm=1.22, torso=1.03, leg=1.02),
    "d": dict(w=[1.01, 1.03, 1.02, 1.02, 1.05, 1.12, 1.26, 1.27, 1.2, 1.12, 1.05, 1], arm=1.08, torso=0.98, leg=0.98),
    "e": dict(w=[1.03, 1.1, 1.16, 1.2, 1.36, 1.52, 1.46, 1.42, 1.32, 1.2, 1.08, 1], arm=1.32, torso=1, leg=0.97),
    "f": dict(w=[1, 1, 0.95, 0.95, 0.97, 1, 1, 1, 1, 1, 1, 1], arm=0.96, torso=0.88, leg=0.84),
}
FLOOR = 824
_shape = "a"
_softness = 1


def use_shape(name):
    global _shape
    _shape = name


def follow(amount):
    """Let a loose piece, such as long hair, follow the body width only partly."""

    def wrap(f):
        def run(*args):
            global _softness
            _softness = amount
            try:
                return f(*args)
            finally:
                _softness = 1

        return run

    return wrap


def _interp(xs, ys, x):
    if x <= xs[0]:
        return ys[0]
    for i in range(1, len(xs)):
        if x <= xs[i]:
            k = (x - xs[i - 1]) / (xs[i] - xs[i - 1])
            k = (1 - math.cos(math.pi * k)) / 2
            return ys[i - 1] + (ys[i] - ys[i - 1]) * k
    return ys[-1]


def _height(y, s):
    return (
        min(y, 185)
        + max(0, min(y, 400) - 185) * s["torso"]
        + max(0, min(y, 760) - 400) * s["leg"]
        + max(0, y - 760)
    )


def head_shift(name):
    """How far the head moves down (or up, if negative) compared with shape a."""
    return round(FLOOR - _height(FLOOR, SHAPES[name]), 1)


def pt(x, y):
    """Map a point drawn for shape a onto the current body shape."""
    s = SHAPES[_shape]
    u = x - 200
    m = abs(u)
    w = 1 + (_interp(HEIGHTS, s["w"], y) - 1) * _softness
    arm_at = _interp([150, 200, 300, 380, 440, 480], [200, 50, 50, 54, 64, 200], y)
    gap = _interp([410, 480, 600, 760], [0, 4, 8, 12], y)
    n = m if m <= gap else gap + (min(m, arm_at) - gap) * w + max(0, m - arm_at) * (1 + (s["arm"] - 1) * _softness)
    return 200 + math.copysign(n, u), _height(y, s) + FLOOR - _height(FLOOR, s)


def _num(v):
    return f"{v:.1f}".removesuffix(".0")


def _pts(*pairs):
    return " ".join(f"{_num(x)} {_num(y)}" for x, y in pairs)


def warp(d):
    """Warp a path made of M, L, Q and Z onto the current body shape."""
    out = []
    cur = start = None
    for cmd, args in re.findall(r"([MLQZ])([^MLQZ]*)", d):
        v = [float(t) for t in re.findall(r"-?[\d.]+", args)]
        if cmd == "M":
            cur = start = (v[0], v[1])
            out.append("M" + _pts(pt(*cur)))
        elif cmd == "Z":
            out.append("Z")
            cur = start
        else:
            size = 2 if cmd == "L" else 4
            for i in range(0, len(v), size):
                seg = v[i : i + size]
                end = (seg[-2], seg[-1])
                ctrl = ((cur[0] + end[0]) / 2, (cur[1] + end[1]) / 2) if cmd == "L" else (seg[0], seg[1])
                if _shape == "a":
                    out.append("L" + _pts(pt(*end)) if cmd == "L" else "Q" + _pts(pt(*ctrl), pt(*end)))
                else:
                    out.extend(_split(cur, ctrl, end))
                cur = end
    return "".join(out)


def _split(cur, ctrl, end):
    """Warp a curve in short parts, so long edges bend with the body."""

    def at(t):
        return pt(*[(1 - t) ** 2 * cur[j] + 2 * t * (1 - t) * ctrl[j] + t * t * end[j] for j in (0, 1)])

    n = max(1, min(6, int(math.dist(cur, end) // 40) + 1))
    for i in range(n):
        a, m, b = at(i / n), at((i + 0.5) / n), at((i + 1) / n)
        yield "Q" + _pts((2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2), b)


# ---------------------------------------------------------------- SVG pieces
def piece(d, c, inner="", w=2.2):
    """A filled, outlined shape. ``inner`` is clipped to it."""
    d = warp(d)
    outline = (
        f'<path d="{d}" fill="none" stroke="{shade(c, 0.62)}" stroke-width="{w}" stroke-linejoin="round"/>'
    )
    if not inner:
        return f'<path d="{d}" fill="{c}" fill-rule="evenodd"/>' + outline
    i = f"c{next(_ids)}"
    return (
        f'<clipPath id="{i}"><path d="{d}" clip-rule="evenodd"/></clipPath>'
        f'<path d="{d}" fill="{c}" fill-rule="evenodd"/><g clip-path="url(#{i})">{inner}</g>' + outline
    )


def ell(cx, cy, rx, ry, c, o=1, stroke="", w=0):
    x, y = pt(cx, cy)
    return (
        f'<ellipse cx="{_num(x)}" cy="{_num(y)}" rx="{rx}" ry="{ry}" fill="{c}"'
        + (f' opacity="{o}"' if o != 1 else "")
        + (f' stroke="{stroke}" stroke-width="{w}"' if stroke else "")
        + "/>"
    )


def fill(d, c, o=1):
    return f'<path d="{warp(d)}" fill="{c}"' + (f' opacity="{o}"' if o != 1 else "") + "/>"


def line(d, c, w=2, o=1):
    return (
        f'<path d="{warp(d)}" fill="none" stroke="{c}" stroke-width="{w}" '
        'stroke-linecap="round" stroke-linejoin="round"' + (f' opacity="{o}"' if o != 1 else "") + "/>"
    )


def mirror(s):
    return f'<g transform="translate(400,0) scale(-1,1)">{s}</g>'


def both(f):
    """Draw something for the left side and mirror it to the right."""
    return f() + mirror(f())
