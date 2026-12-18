"""Shared helpers for the yuhd reference generators. Run by hand; outputs are committed."""
import json
import sys
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
FIXTURES = REPO / "packages" / "engine" / "test" / "fixtures"
CACHE = HERE / ".cache"


def parse_utc(iso: str) -> datetime:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(timezone.utc)


def load_inputs() -> list[dict]:
    return json.loads((FIXTURES / "inputs.json").read_text())["cases"]


def package_versions(*names: str) -> dict:
    return {name: version(name) for name in names}


def write_fixture(name: str, meta: dict, payload: dict) -> None:
    FIXTURES.mkdir(parents=True, exist_ok=True)
    header = {"generator": f"tools/references/{Path(sys.argv[0]).name}", "python": sys.version.split()[0], **meta}
    text = json.dumps({"meta": header, **payload}, indent=1, sort_keys=True, ensure_ascii=False)
    (FIXTURES / name).write_text(text + "\n")
    print(f"wrote {FIXTURES / name}")
