"""Write packages/engine/test/fixtures/inputs.json from the old oracle's INPUTS only.

The oracle (research-local/oracle/golden.json, git-excluded) supplies instants and places;
its expected values are dropped. A case keeps a name only when the person has died and
their published chart is a reference (spec section 13). Everyone else becomes a fixture ID.
The BaZi candidates stay anonymous until a published source is confirmed.
Anyone alive on 2026-12-17 is left out; their ordinals in the oracle's case list are in
LIVING_ORDINALS, and their fixture IDs stay reserved so the other IDs do not shift.

setup: uv venv; uv pip sync --require-hashes requirements.lock
usage: .venv/bin/python sanitize_inputs.py ../../research-local/oracle/golden.json
"""
import json
import sys
from datetime import timedelta

from common import parse_utc, write_fixture

NAMED_REFERENCES = {
    "famous-jyotish:Gandhi": "gandhi",
    "famous-hd:Ra Uru Hu": "ra-uru-hu",
}
LIVING_ORDINALS = {3, 6}
PREFIX = {"random": "rnd", "solar-term-edge": "term-edge", "zi-hour-edge": "zi-edge"}
TAG = {"random": "random", "solar-term-edge": "term-edge", "zi-hour-edge": "zi-edge"}


def iso_ms(raw: str) -> str:
    t = parse_utc(raw)
    t = t.replace(microsecond=0) + timedelta(milliseconds=round(t.microsecond / 1000))
    frac = f".{t.microsecond // 1000:03d}" if t.microsecond else ""
    return t.strftime("%Y-%m-%dT%H:%M:%S") + frac + "Z"


def main(golden_path: str) -> None:
    golden = json.load(open(golden_path))
    counters: dict[str, int] = {}
    cases = []
    for ordinal, case in enumerate(golden["cases"]):
        kind = case["id"].split(":")[0]
        if case["id"] in NAMED_REFERENCES:
            new_id, tags = NAMED_REFERENCES[case["id"]], ["named"]
        else:
            prefix = PREFIX.get(kind, "ref")
            counters[prefix] = counters.get(prefix, 0) + 1
            new_id, tags = f"{prefix}-{counters[prefix]:03d}", [TAG[kind]] if kind in TAG else []
        if ordinal in LIVING_ORDINALS:
            continue
        cases.append({"id": new_id, "utc": iso_ms(case["utc"]), "lat": case["lat"], "lon": case["lon"], "tags": tags})
    meta = {"source": "old-engine oracle INPUTS only (instants and places); expected values dropped; people alive on 2026-12-17 excluded", "count": len(cases)}
    write_fixture("inputs.json", meta, {"cases": cases})


if __name__ == "__main__":
    main(sys.argv[1])
