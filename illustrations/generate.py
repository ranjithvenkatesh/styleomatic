"""Write every drawing in catalogue/drawings from the code in this folder.

    python3 illustrations/generate.py

Needs only Python 3.11 or later. Default colours come from the first colour of
each item in catalogue/catalogue.json. Drawings made by hand can sit in the
same folder; this script leaves files it does not know about alone.
"""

import json
from pathlib import Path
from types import SimpleNamespace

import backgrounds
import draw
import figure
import items

ROOT = Path(__file__).resolve().parent.parent / "catalogue"
OUT = ROOT / "drawings"


def svg(inner, box="0 0 400 860"):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{inner}</svg>\n'


def write(name, make, back=False):
    draw.reset_ids()
    inner = make()
    (OUT / f"{name}.svg").write_text(svg(draw.mirror(inner) if back else inner))


def main():
    catalogue = json.loads((ROOT / "catalogue.json").read_text())
    OUT.mkdir(exist_ok=True)

    shifts = {s["id"]: s["headShift"] for s in catalogue["shapes"]}
    expected = {s: draw.head_shift(s) for s in draw.SHAPES}
    if shifts != expected:
        raise SystemExit(f"catalogue.json shapes need these headShift values: {expected}")

    body_parts = {"body": figure.body, "base-bottom": figure.base_bottom, "base-top": figure.base_top, "head": figure.head}
    known = {i["id"]: i for i in catalogue["items"]}

    for shape in draw.SHAPES:
        draw.use_shape(shape)
        for name, make in figure.FACES.items():
            write(f"{name}_{shape}_front", make)
        for view, back in (("front", False), ("back", True)):
            for name, make in body_parts.items():
                write(f"{name}_{shape}_{view}", lambda: make(back), back)
            for name, make in items.ITEMS.items():
                colour = known[name]["colours"][0]
                roles = SimpleNamespace(**{k: draw.role(k, v) for k, v in colour["roles"].items()})
                write(f"{name}_{shape}_{view}", lambda: make(roles, back), back)
                if name in items.UNDER and not back:
                    write(f"{name}-under_{shape}_front", lambda: items.UNDER[name](roles))

    draw.use_shape("a")
    for slot in figure.MASKS:
        for view, back in (("front", False), ("back", True)):
            write(f"mask-{slot}_{view}", lambda: figure.mask(slot, back), back)
    for name, make in backgrounds.BACKGROUNDS.items():
        (OUT / f"{name}.svg").write_text(svg(make(), "0 0 1200 860"))
    print(len(list(OUT.glob("*.svg"))), "drawings in", OUT)


if __name__ == "__main__":
    main()
