"""DE440 reference values for the position core (spec section 13), via Skyfield.

Per input case: TT, delta T, apparent geocentric longitudes in the true ecliptic and equinox
of date (Sun to Pluto; Mars to Pluto as system barycenters, as in the Swiss sepl files),
the osculating (true) lunar node, and the HD design instant (apparent Sun 88 degrees earlier).
Inputs before 1972 are read as UT1, later ones as UTC, the engine's convention.

setup: uv venv; uv pip sync --require-hashes requirements.lock
The first run downloads the DE440 kernel (about 120 MB) into .cache/ (git-ignored).
usage: .venv/bin/python positions.py
"""
import math

from skyfield.api import Loader
from skyfield.framelib import ecliptic_frame

import hashlib

from common import CACHE, load_inputs, package_versions, parse_utc, write_fixture

load = Loader(str(CACHE), verbose=False)
ts = load.timescale()
eph = load("de440.bsp")
earth = eph["earth"]
TARGETS = {
    "sun": "sun", "moon": "moon", "mercury": "mercury", "venus": "venus",
    "mars": "mars barycenter", "jupiter": "jupiter barycenter", "saturn": "saturn barycenter",
    "uranus": "uranus barycenter", "neptune": "neptune barycenter", "pluto": "pluto barycenter",
}


def time_of(iso: str):
    t = parse_utc(iso)
    second = t.second + t.microsecond / 1e6
    if t.year < 1972:
        return ts.ut1(t.year, t.month, t.day, t.hour, t.minute, second)
    return ts.utc(t.year, t.month, t.day, t.hour, t.minute, second)


def apparent_lon(t, name: str) -> float:
    _lat, lon, _distance = earth.at(t).observe(eph[name]).apparent().frame_latlon(ecliptic_frame)
    return lon.degrees % 360.0


def true_node(t) -> float:
    r, v = (eph["moon"] - earth).at(t).frame_xyz_and_velocity(ecliptic_frame)
    rx, ry, rz = r.au
    vx, vy, vz = v.au_per_d
    hx = ry * vz - rz * vy
    hy = rz * vx - rx * vz
    return math.degrees(math.atan2(hx, -hy)) % 360.0


def design_jd_tt(t) -> float:
    target = (apparent_lon(t, "sun") - 88.0) % 360.0

    def behind(tt: float) -> bool:
        return ((apparent_lon(ts.tt_jd(tt), "sun") - target + 540.0) % 360.0) - 180.0 < 0

    lo, hi = t.tt - 95.0, t.tt - 84.0
    while hi - lo > 1e-9:
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if behind(mid) else (lo, mid)
    return (lo + hi) / 2


def kernel_fingerprint() -> dict:
    path = CACHE / "de440.bsp"
    return {"kernelSha256": hashlib.sha256(path.read_bytes()).hexdigest(), "kernelBytes": path.stat().st_size}


def main() -> None:
    cases = {}
    for case in load_inputs():
        t = time_of(case["utc"])
        cases[case["id"]] = {
            "jdTt": t.tt,
            "deltaTSeconds": float(t.delta_t),
            "lon": {body: apparent_lon(t, target) for body, target in TARGETS.items()},
            "trueNode": true_node(t),
            "designJdTt": design_jd_tt(t),
        }
    meta = {
        **package_versions("skyfield", "jplephem"),
        "kernel": "de440.bsp",
        **kernel_fingerprint(),
        "deltaTAndUt1": "Skyfield's bundled delta T and UT1 tables (load.timescale(), builtin=True)",
        "frame": "apparent geocentric, true ecliptic and equinox of date",
        "planets": "Mars to Pluto as system barycenters",
        "timeScale": "inputs before 1972 read as UT1, later as UTC",
    }
    write_fixture("de440-reference.json", meta, {"cases": cases})


if __name__ == "__main__":
    main()
