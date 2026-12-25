"""DE440 reference points on the Earth for the engine's Earth report, via Skyfield.

Per input case and body (Sun to Saturn): the latitude and longitude the body stood straight above, from its apparent
geocentric right ascension and declination of date and the apparent sidereal time at Greenwich.
Inputs before 1972 are read as UT1, later ones as UTC, the engine's convention.

setup and usage: as positions.py
"""
from common import load_inputs, package_versions, write_fixture
from positions import TARGETS, earth, eph, kernel_fingerprint, time_of

BODIES = ("sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn")


def overhead(t, name: str) -> list[float]:
    ra, dec, _distance = earth.at(t).observe(eph[TARGETS[name]]).apparent().radec(epoch="date")
    lon = (ra.hours * 15.0 - t.gast * 15.0 + 540.0) % 360.0 - 180.0
    return [round(dec.degrees, 6), round(lon, 6)]


def main() -> None:
    cases = {}
    for case in load_inputs():
        t = time_of(case["utc"])
        cases[case["id"]] = {body: overhead(t, body) for body in BODIES}
    meta = {
        **package_versions("skyfield", "jplephem"),
        "kernel": "de440.bsp",
        **kernel_fingerprint(),
        "frame": "apparent geocentric, true equator and equinox of date; [latitude, longitude], degrees, east positive",
        "planets": "Mars to Saturn as system barycenters",
        "timeScale": "inputs before 1972 read as UT1, later as UTC",
    }
    write_fixture("de440-overhead.json", meta, {"cases": cases})


if __name__ == "__main__":
    main()
