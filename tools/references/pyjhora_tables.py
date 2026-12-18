"""PyJHora 5.0.6 dignity tables for the engine's dignity test (spec section 6.1).

setup: uv venv; uv pip sync --require-hashes requirements.lock
usage: cd tools/references && .venv/bin/python pyjhora_tables.py
Run without -I: -I drops the script directory from sys.path, so common and jhora_offline cannot import.
"""
import jhora_offline  # noqa: F401
from jhora import const

from common import package_versions, write_fixture

PLANETS = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]


def by_planet(rows):
    return {PLANETS[i]: [PLANETS[j] for j in rows[i]] for i in range(7)}


def main() -> None:
    payload = {
        "houseStrengths": {PLANETS[i]: list(const.house_strengths_of_planets[i]) for i in range(7)},
        "strengthCodes": {
            "own": const._OWNER_RULER, "exalted": const._EXALTED_UCCHAM, "friend": const._FRIEND,
            "neutral": const._NEUTRAL_SAMAM, "enemy": const._ENEMY, "debilitated": const._DEBILITATED_NEECHAM,
        },
        "moolatrikona": {PLANETS[i]: list(const.moola_trikona_range_of_planets[i]) for i in range(7)},
        "friends": by_planet(const._friendly_planets),
        "neutrals": by_planet(const._neutral_planets),
        "enemies": by_planet(const._enemy_planets),
    }
    write_fixture("pyjhora-tables.json", {**package_versions("PyJHora"), "source": "jhora/const.py"}, payload)


if __name__ == "__main__":
    main()
