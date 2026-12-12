"""Clean the extracted tables into tidy, comparable per-country data.

- Country names become ISO3 codes (see countries.py); Total rows are dropped.
- Rows for the same place, year and channel are summed (a report can list a
  country twice, and several spellings map to one code).
- Approvals get one comparable "new approvals" figure per country and year.
  Reports split channels differently over time, so the rule depends on the year:
    2008/09-2011/12  agency only (individual applicants by country not published)
    2012/13-2016/17  agency + individual applicants
    2017/18 onwards  every channel except renewals
  This matches the national series, which also excludes renewals.
"""

import pandas as pd

from pipeline.clean.countries import add_country_columns

COUNTS = ["female", "male", "total"]
KEEP_KINDS = ["country", "territory", "region", "ambiguous", "unknown"]
AGENCY_ONLY_YEARS = {"2008/09", "2009/10", "2010/11", "2011/12"}
NOT_NEW = {"renewal", "total_with_renewal", "total_without_renewal"}
PRINTED_TOTAL_CHANNELS = {"total_with_renewal", "total_without_renewal"}


def _with_countries(df: pd.DataFrame) -> pd.DataFrame:
    out = add_country_columns(df)
    return out[out.kind.isin(KEEP_KINDS)]


def clean_approvals(raw: pd.DataFrame) -> pd.DataFrame:
    """Long table: one row per (year, place, channel), printed total columns removed."""
    df = _with_countries(raw)
    df = df[~df.channel.isin(PRINTED_TOTAL_CHANNELS)]
    keys = ["fiscal_year", "iso3", "country", "kind", "channel"]
    return df.groupby(keys, as_index=False)[COUNTS].sum()


def new_approvals_by_country(approvals: pd.DataFrame) -> pd.DataFrame:
    """One row per (year, place): new approvals, renewals, and how complete the year is."""
    keys = ["fiscal_year", "iso3", "country", "kind"]
    new = approvals[~approvals.channel.isin(NOT_NEW)].groupby(keys)[COUNTS].sum()
    new.columns = [f"new_{c}" for c in COUNTS]
    renewals = approvals[approvals.channel == "renewal"].groupby(keys)["total"].sum().rename("renewals")
    out = new.join(renewals, how="outer").reset_index()
    out["renewals"] = out["renewals"].astype("Int64")
    out["coverage"] = out.fiscal_year.map(lambda y: "agency_only" if y in AGENCY_ONLY_YEARS else "full")
    return out


def clean_deaths(raw: pd.DataFrame) -> pd.DataFrame:
    """One row per (year, place) of reported deaths."""
    df = _with_countries(raw)
    keys = ["fiscal_year", "iso3", "country", "kind"]
    return df.groupby(keys, as_index=False)[["female", "male", "deaths"]].sum(min_count=1)


def clean_returnees(raw: pd.DataFrame) -> pd.DataFrame:
    """One row per (year, place) of returnees, duplicate rows summed."""
    df = _with_countries(raw)
    keys = ["fiscal_year", "iso3", "country", "kind"]
    return df.groupby(keys, as_index=False)[COUNTS].sum()
