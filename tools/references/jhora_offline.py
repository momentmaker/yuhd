"""Stub the network-capable modules PyJHora imports so its import paths cannot call out.

Blocks: the modules requests, geocoder, certifi, timezonefinder, geopy and geopy.geocoders
(replaced by stubs whose attributes raise), and urllib.request.urlopen and
urllib.request.urlretrieve (replaced by functions that raise). Raw sockets and any other
route to the network stay open: this guards PyJHora's own imports, nothing else.
"""
import sys
import types
import urllib.request


def _refuse(*_args, **_kwargs):
    raise RuntimeError("network disabled in yuhd reference generation")


for _name in ("requests", "geocoder", "certifi", "timezonefinder", "geopy", "geopy.geocoders"):
    _module = types.ModuleType(_name)
    _module.__getattr__ = lambda _attr: _refuse
    sys.modules[_name] = _module
sys.modules["timezonefinder"].TimezoneFinder = _refuse
sys.modules["geopy.geocoders"].Nominatim = _refuse
sys.modules["requests"].RequestException = RuntimeError
urllib.request.urlopen = _refuse
urllib.request.urlretrieve = _refuse
