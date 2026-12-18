"""PyJHora 5.0.6 end-to-end Jyotish reference (spec section 13).

Settings: LAHIRI ayanamsa, mean node, apparent positions (not FLG_TRUEPOS), dasha year
365.256364 days (MEAN_SIDEREAL_YEAR), D9 and D10 with chart_method 1. PyJHora's shipped
defaults differ (True Pushya, true node, FLG_TRUEPOS); every setting is set here and recorded.
pyswisseph reads the engine's own DE441 files. PyJHora builds its Julian day from civil time,
so the time is shifted by UT1-UTC: PyJHora then sees the same UT1 instant as the engine.

setup: uv venv; uv pip sync --require-hashes requirements.lock
usage: cd tools/references && .venv/bin/python pyjhora_reference.py
Run without -I: -I drops the script directory from sys.path, so common and jhora_offline cannot import.
"""
import jhora_offline  # noqa: F401
from jhora import const

const.PLANET_POSITIONS_TRUE = False
const.set_node_mode(False)

import swisseph as swe  # noqa: E402
from jhora import utils  # noqa: E402
from jhora.horoscope.chart import charts  # noqa: E402
from jhora.horoscope.dhasa.graha import vimsottari  # noqa: E402
from jhora.panchanga import drik  # noqa: E402

from common import REPO, load_inputs, package_versions, parse_utc, write_fixture  # noqa: E402

NAMES = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]


def ref_of(lon: float, d9: int, d10: int) -> dict:
    n, p, _ = drik.nakshatra_pada(lon)
    return {"lon": lon, "nakshatra": [n - 1, p], "d9": d9, "d10": d10}


def varga(fn, positions):
    return {str(k): r for k, (r, _) in fn(positions, chart_method=1)}


def main() -> None:
    swe.set_ephe_path(str(REPO / "packages" / "engine" / "ephe"))
    drik.set_ayanamsa_mode("LAHIRI")
    if hasattr(drik, "set_planet_list"):
        drik.set_planet_list(set_rahu_ketu_as_true_nodes=False)
    cases = {}
    for case in load_inputs():
        if case["lat"] is None or case["lon"] is None:
            continue
        t = parse_utc(case["utc"])
        second = t.second + t.microsecond / 1e6
        _jd_et, jd_ut1 = swe.utc_to_jd(t.year, t.month, t.day, t.hour, t.minute, second, swe.GREG_CAL)
        naive = swe.julday(t.year, t.month, t.day, t.hour + t.minute / 60 + second / 3600)
        dob = drik.Date(t.year, t.month, t.day)
        tob = (t.hour, t.minute, second + (jd_ut1 - naive) * 86400.0)
        jd = utils.julian_day_number(dob, tob)
        place = drik.Place("fixture", case["lat"], case["lon"], 0.0)
        rasi = charts.rasi_chart(jd, place)
        positions = [[k, (r, l)] for k, (r, l) in rasi]
        lons = {str(k): r * 30 + l for k, (r, l) in rasi}
        d9 = varga(charts.navamsa_chart, positions)
        d10 = varga(charts.dasamsa_chart, positions)
        _balance, rows = vimsottari.get_dhasa_antardhasa(
            dob, tob, place,
            dhasa_level_index=const.MAHA_DHASA_DEPTH.ANTARA,
            dhasa_duration_type=const.DHASA_YEAR_DURATION.MEAN_SIDEREAL_YEAR,
            return_exact_bounds=True,
        )
        delta_t_days = swe.deltat(jd)
        cases[case["id"]] = {
            "jdUt": jd,
            "jdTt": jd + delta_t_days,
            "deltaTSeconds": delta_t_days * 86400.0,
            "lagna": ref_of(lons["L"], d9["L"], d10["L"]),
            "grahas": {NAMES[i]: ref_of(lons[str(i)], d9[str(i)], d10[str(i)]) for i in range(9)},
            "vimshottari": [[NAMES[lords[0]], NAMES[lords[1]], start, end] for lords, start, end, _ in rows],
        }
    meta = {
        **package_versions("PyJHora", "pyswisseph"),
        "ayanamsa": "LAHIRI", "node": "mean", "positions": "apparent (PLANET_POSITIONS_TRUE = False)",
        "dashaYear": f"MEAN_SIDEREAL_YEAR = {const.sidereal_year} days", "vargaMethod": {"D9": 1, "D10": 1},
        "ephemeris": "packages/engine/ephe (DE441)",
        "deltaT": "jdTt and deltaTSeconds come from swe.deltat(jdUt) under pyswisseph, SE 2.10.03 default Delta T model",
    }
    write_fixture("pyjhora-reference.json", meta, {"cases": cases})


if __name__ == "__main__":
    main()
