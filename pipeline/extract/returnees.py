"""Extract returnee migrant workers by destination country, 2020/21 to 2023/24.

Both source tables print two years and then a Total block (men, women,
total each). The Total block is used to check the years add up, then dropped.
Column order in both reports is Men, Women, Total. The hackathon CSV had
male and female swapped.
"""

import pandas as pd

from pipeline.extract.approvals_by_year import YearTable, extract_table

SOURCES = [
    YearTable("labour_migration_report_2022 annex 16", "moless/labour_migration_report_2022.pdf",
              [239, 240, 241, 242, 243], ["2020/21", "2021/22", "total"], channel="returnee",
              label_columns=1, reader="sideways_whole"),
    YearTable("labour_migration_report_2024 annex 12", "moless/labour_migration_report_2024.pdf",
              [141, 142, 143, 144], ["2022/23", "2023/24", "total"], channel="returnee",
              label_columns=1, reader="upright"),
]

COUNTS = ["female", "male", "total"]


def check_and_drop_total_block(df: pd.DataFrame) -> pd.DataFrame:
    """Fail if a country's years do not add up to its printed Total block.

    Names are summed on both sides because a source can list a country twice
    (the 2022 annex has two separate Cambodia rows).
    """
    keys = ["source", "country_raw"]
    years = df[df.fiscal_year != "total"]
    printed = df[df.fiscal_year == "total"].groupby(keys)[COUNTS].sum()
    summed = years.groupby(keys)[COUNTS].sum()
    diff = (summed - printed.reindex(summed.index)).abs().sum(axis=1)
    bad = diff[diff > 0]
    if len(bad):
        raise ValueError(f"returnee years do not add up to their Total block: {list(bad.index)}")
    return years.drop(columns="channel").reset_index(drop=True)


def extract_all() -> pd.DataFrame:
    df = pd.concat([extract_table(t) for t in SOURCES], ignore_index=True)
    return check_and_drop_total_block(df)
