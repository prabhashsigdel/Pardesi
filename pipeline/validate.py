"""Validate step: checks that stop the pipeline when the data looks wrong.

Each check returns a list of problems (empty when fine). Known typos in the
source reports are listed in reference/known_source_errors.csv and allowed.
"""

import re

import pandas as pd

from pipeline.paths import PIPELINE_DIR

NEPAL_PROVINCES = {"koshi", "madhesh", "bagmati", "gandaki", "lumbini", "karnali", "sudurpaschim",
                   "province", "province 1", "province 2", "district"}
NATIONAL_MATCH_YEARS = ["2012/13", "2013/14", "2014/15", "2015/16", "2016/17", "2017/18", "2018/19"]
NATIONAL_TOLERANCE = 0.005  # reports revise figures slightly between editions
EXPECTED_APPROVAL_YEARS = [f"{y}/{(y + 1) % 100:02d}" for y in range(2008, 2024)]


def known_errors() -> set[tuple]:
    df = pd.read_csv(PIPELINE_DIR / "reference" / "known_source_errors.csv")
    return set(zip(df.source, df.fiscal_year, df.country_raw, df.channel))


def check_no_provinces(*raw_tables: pd.DataFrame) -> list[str]:
    """Nepal provinces or 'district' must never appear as a destination."""
    names = {n.strip().lower() for df in raw_tables for n in df.country_raw.dropna()}
    return [f"Nepal province/district used as a country: {n!r}" for n in sorted(names & NEPAL_PROVINCES)]


def check_sex_adds_up(raw: pd.DataFrame, what: str, total_col: str = "total") -> list[str]:
    """female + male must equal the total on every row, apart from known source typos."""
    rows = raw.dropna(subset=["female", "male"])
    bad = rows[rows.female + rows.male != rows[total_col]]
    allowed = known_errors()
    channel = bad["channel"] if "channel" in bad else pd.Series("", index=bad.index)
    keys = zip(bad.source, bad.fiscal_year, bad.country_raw, channel)
    return [f"{what}: {s} {y} {c} {ch}: female + male != total"
            for s, y, c, ch in keys if (s, y, c, ch) not in allowed]


def check_men_outnumber_women(df: pd.DataFrame, what: str) -> list[str]:
    """Nepali labour migration is over 90% men; more women than men means swapped columns."""
    yearly = df.groupby("fiscal_year")[["female", "male"]].sum()
    swapped = yearly[yearly.female > yearly.male]
    return [f"{what} {y}: more women than men, columns probably swapped" for y in swapped.index]


def check_printed_totals(raw: pd.DataFrame) -> list[str]:
    """Where a table prints its own total columns, the channels must add up to them."""
    channels = ["agency", "individual_new", "regularisation", "renewal"]
    sub = raw[raw.fiscal_year.isin(["2017/18", "2018/19"]) & (raw.country_raw.str.lower() != "total")]
    wide = sub.pivot_table(index=["source", "fiscal_year", "country_raw"], columns="channel",
                           values="total", aggfunc="sum")
    gap = (wide[channels].sum(axis=1) - wide["total_with_renewal"]).abs()
    allowed = {(s, y, c) for s, y, c, _ in known_errors()}
    return [f"approvals {y} {c}: channels do not add up to printed total" for (s, y, c), g in gap.items()
            if g > 0 and (s, y, c) not in allowed]


def check_matches_national(new_by_country: pd.DataFrame, national: pd.DataFrame) -> list[str]:
    """Per-country new approvals must add up to the national series (within 0.5%)."""
    ours = new_by_country.groupby("fiscal_year").new_total.sum()
    theirs = national.set_index("fiscal_year").new_approvals
    problems = []
    for year in NATIONAL_MATCH_YEARS:
        gap = abs(ours[year] - theirs[year]) / theirs[year]
        if gap > NATIONAL_TOLERANCE:
            problems.append(f"new approvals {year}: {ours[year]} vs national {theirs[year]} ({gap:.1%} apart)")
    return problems


def check_all_years_present(new_by_country: pd.DataFrame) -> list[str]:
    missing = sorted(set(EXPECTED_APPROVAL_YEARS) - set(new_by_country.fiscal_year))
    return [f"approvals missing for {y}" for y in missing]


def check_deaths_within_national(deaths_by_country: pd.DataFrame, national_by_cause: pd.DataFrame) -> list[str]:
    """Country deaths can never exceed the national total for that year."""
    ours = deaths_by_country.groupby("fiscal_year").deaths.sum()
    national = national_by_cause.groupby("fiscal_year").deaths.sum()
    return [f"deaths {y}: countries add to {ours[y]}, more than national {national[y]}"
            for y in ours.index if ours[y] > national.get(y, 0)]


LABEL_WORDS_NOT_ALLOWED = re.compile(r"fraud|scam|cheat|blacklist|criminal|crook|swindl|fleec", re.IGNORECASE)


def check_agency_wording(events: pd.DataFrame) -> list[str]:
    """Our own event text describes actions, never judges: no 'fraud', 'scam', 'blacklist'..."""
    bad = events[events.reason.str.contains(LABEL_WORDS_NOT_ALLOWED)]
    return [f"agency event wording judges the agency: {r.agency_name!r}: {r.reason!r}" for r in bad.itertuples()]


def check_official_notices_matched(events: pd.DataFrame) -> list[str]:
    """Rows from DoFE notices carry licence numbers, so every one must match the register by number."""
    official = events[(events.kind == "official") & (events.permit_no != "")]
    bad = official[official.match != "licence_number"]
    return [f"DoFE notice row not matched by licence number: {r.agency_name} {r.permit_no}" for r in bad.itertuples()]


def run_checks(tables: dict[str, pd.DataFrame]) -> list[str]:
    """Run every check; return all problems found."""
    t = tables
    agency_checks = []
    if "agency_events" in t:
        agency_checks = [*check_agency_wording(t["agency_events"]), *check_official_notices_matched(t["agency_events"])]
    return [
        *agency_checks,
        *check_no_provinces(t["approvals_raw"], t["deaths_raw"], t["returnees_raw"]),
        *check_sex_adds_up(t["approvals_raw"], "approvals"),
        *check_sex_adds_up(t["returnees_raw"], "returnees"),
        *check_sex_adds_up(t["deaths_raw"], "deaths", total_col="deaths"),
        *check_men_outnumber_women(t["new_approvals"].rename(columns={"new_female": "female", "new_male": "male"}),
                                   "new approvals"),
        *check_men_outnumber_women(t["returnees"], "returnees"),
        *check_printed_totals(t["approvals_raw"]),
        *check_matches_national(t["new_approvals"], t["national_approvals"]),
        *check_all_years_present(t["new_approvals"]),
        *check_deaths_within_national(t["deaths"], t["deaths_national"]),
    ]
