"""Organised violence per country and year, from UCDP (Uppsala Conflict Data Program).

Source: UCDP Organized Violence Country-Year dataset v26.1 (1989-2025), CC BY 4.0,
https://ucdp.uu.se/downloads/ (raw/ucdp/organizedviolencecy-261-csv.zip).

Columns kept (UCDP "best" estimates):
  state_based  deaths in fighting where at least one side is a government
               (UCDP: 1,000+ a year = war, 25-999 = minor armed conflict)
  non_state    deaths in fighting between non-government groups
  one_sided    deliberate killings of civilians
"""

import zipfile

import pandas as pd

from pipeline.clean.countries import load_reference, normalise_name
from pipeline.paths import PIPELINE_DIR, RAW_DIR

ZIP_PATH = RAW_DIR / "ucdp" / "organizedviolencecy-261-csv.zip"
NAME_MAP = PIPELINE_DIR / "reference" / "ucdp_country_names.csv"
VERSION = "26.1"
# Names of states that no longer exist; none has rows after 1992 (Czechoslovakia split on 1993-01-01).
HISTORICAL = {"Czechoslovakia", "German Democratic Republic", "Yemen (South Yemen)"}
LAST_HISTORICAL_YEAR = 1992
HOME = "Nepal"  # not a destination

COLUMNS = {"sb_total_deaths_best": "state_based", "ns_total_deaths_best": "non_state",
           "os_total_deaths_best": "one_sided"}


def read_raw() -> pd.DataFrame:
    with zipfile.ZipFile(ZIP_PATH) as archive:
        (name,) = archive.namelist()
        with archive.open(name) as f:
            df = pd.read_csv(f)
    if not set(df.Version.astype(str)) == {VERSION}:
        raise ValueError(f"expected UCDP version {VERSION}, found {sorted(set(df.Version.astype(str)))}")
    return df


def ucdp_to_iso3(names: pd.Series) -> pd.Series:
    """UCDP country names to ISO3, using our reference names first, then the UCDP name map."""
    _, lookup = load_reference()
    special = pd.read_csv(NAME_MAP, keep_default_na=False).set_index("ucdp_name").iso3
    codes = names.map(lambda n: lookup.get(normalise_name(n)) or special.get(n))
    missing = sorted(set(names[codes.isna()]) - HISTORICAL - {HOME})
    if missing:
        raise ValueError(f"no ISO3 for UCDP countries {missing}; add them to reference/ucdp_country_names.csv")
    return codes


def extract() -> pd.DataFrame:
    """iso3, year, state_based, non_state, one_sided, total (deaths)."""
    raw = read_raw()
    late_historical = raw[raw.country.isin(HISTORICAL) & (raw.year > LAST_HISTORICAL_YEAR)]
    if not late_historical.empty:
        raise ValueError(f"historical states have rows after {LAST_HISTORICAL_YEAR}: {sorted(set(late_historical.country))}")
    raw = raw[~raw.country.isin(HISTORICAL | {HOME})]
    out = raw[["country", "year", *COLUMNS]].rename(columns={"country": "country_ucdp", **COLUMNS})
    out[list(COLUMNS.values())] = out[list(COLUMNS.values())].fillna(0).astype(int)
    out.insert(0, "iso3", ucdp_to_iso3(out.country_ucdp).values)
    out["total"] = out[list(COLUMNS.values())].sum(axis=1)
    if out.duplicated(["iso3", "year"]).any():
        raise ValueError("UCDP: more than one row for a country and year after mapping")
    return out.sort_values(["iso3", "year"]).reset_index(drop=True)
