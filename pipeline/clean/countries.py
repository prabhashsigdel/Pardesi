"""Map raw country names from the reports to standard ISO3 codes.

Lookup order: normalised name matches a standard name in countries.csv,
else an alias in country_aliases.csv. Anything unmatched is an error, so a
new spelling in a new report can never slip through silently.
"""

import re
from functools import lru_cache

import pandas as pd

from pipeline.paths import PIPELINE_DIR

REFERENCE_DIR = PIPELINE_DIR / "reference"


def normalise_name(raw: str) -> str:
    """'Bosnia and Her- zegovina' -> 'bosnia and herzegovina', 'Macau, Sar, China' -> 'macau sar china'."""
    text = raw.casefold()
    text = re.sub(r"-\s+", "", text)  # word broken across two lines
    text = re.sub(r"[(),*\-]", " ", text)
    return " ".join(text.split())


@lru_cache(maxsize=1)
def load_reference() -> tuple[pd.DataFrame, dict[str, str]]:
    """Return the countries table and a normalised-name -> iso3 lookup."""
    countries = pd.read_csv(REFERENCE_DIR / "countries.csv", keep_default_na=False)
    aliases = pd.read_csv(REFERENCE_DIR / "country_aliases.csv", keep_default_na=False)
    lookup = {normalise_name(n): code for n, code in zip(countries.name, countries.iso3)}
    for alias, code in zip(aliases.alias, aliases.iso3):
        if code not in set(countries.iso3):
            raise ValueError(f"alias {alias!r} points to unknown code {code!r}")
        key = normalise_name(alias)
        if key in lookup and lookup[key] != code:
            raise ValueError(f"alias {alias!r} clashes with existing mapping to {lookup[key]}")
        lookup[key] = code
    return countries, lookup


def to_iso3(raw_names: pd.Series) -> pd.Series:
    """Map raw names to ISO3 codes; raise listing every name that has no mapping."""
    _, lookup = load_reference()
    keys = raw_names.map(normalise_name)
    codes = keys.map(lookup)
    missing = sorted(set(raw_names[codes.isna()]))
    if missing:
        raise ValueError(f"no country mapping for: {missing}. Add them to reference/country_aliases.csv")
    return codes


def add_country_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Return a copy with iso3, country (standard name) and kind columns added."""
    countries, _ = load_reference()
    out = df.copy()
    out["iso3"] = to_iso3(out["country_raw"])
    info = countries.set_index("iso3")
    out["country"] = out["iso3"].map(info["name"])
    out["kind"] = out["iso3"].map(info["kind"])
    return out
