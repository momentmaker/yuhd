"""DE440 solar-term instants (apparent Sun longitude = k * 15 degrees), 1800-2050, via Skyfield.

usage: .venv/bin/python solar_terms.py
(no -I: it drops the script directory from sys.path and common cannot be imported)
"""
from skyfield import almanac_east_asia
from skyfield.api import Loader
from skyfield.searchlib import find_discrete

from common import CACHE, package_versions, write_fixture


def main() -> None:
    load = Loader(str(CACHE), verbose=False)
    ts = load.timescale()
    eph = load("de440.bsp")
    times, indices = find_discrete(ts.utc(1799, 12, 1), ts.utc(2051, 1, 31), almanac_east_asia.solar_terms(eph))
    terms = [[(int(i) * 15) % 360, round((t.ut1 - 2440587.5) * 86_400_000)] for t, i in zip(times, indices)]
    meta = {
        **package_versions("skyfield"),
        "kernel": "de440.bsp",
        "definition": "apparent geocentric Sun longitude of date",
        "scale": "UT1 Unix milliseconds",
    }
    write_fixture("de440-solar-terms.json", meta, {"terms": terms})


if __name__ == "__main__":
    main()
