"""Remittance costs to Nepal from World Bank Remittance Prices Worldwide (RPW).

Run:  python -m pipeline.remittance subset   (full xlsx -> raw/worldbank/rpw_to_nepal.csv, the rows we use)
      python -m pipeline.remittance build    (-> src/data/pipeline/remittance.json)

The full RPW file (~50 MB) is downloaded by hand from remittanceprices.worldbank.org/data-download
(the site blocks scripted downloads) and is not committed; the Nepal subset is, unchanged row by row.
Cost = "cc1 total cost %": fee plus exchange-rate margin for sending the equivalent of USD 200.
Licence: free reuse with attribution "The World Bank, Remittance Prices Worldwide".
"""

import json
import sys

import pandas as pd

from pipeline.paths import APP_DATA_DIR, RAW_DIR

RAW_XLSX = RAW_DIR / "worldbank" / "rpw_dataset_2011_2025_q1.xlsx"
SUBSET_CSV = RAW_DIR / "worldbank" / "rpw_to_nepal.csv"
OUT_FILE = APP_DATA_DIR / "pipeline" / "remittance.json"
SHEET = "Dataset (from Q2 2016)"
KEEP = ["period", "source_code", "source_name", "destination_code", "firm", "firm_type",
        "payment instrument", "access point", "speed actual", "cc1 total cost %", "date"]
TREND_QUARTERS = 8


def subset() -> None:
    from python_calamine import CalamineWorkbook

    rows = CalamineWorkbook.from_path(str(RAW_XLSX)).get_sheet_by_name(SHEET).to_python()
    df = pd.DataFrame(rows[1:], columns=rows[0])
    df = df[df["destination_code"] == "NPL"][KEEP]
    df.to_csv(SUBSET_CSV, index=False)
    print(f"saved {len(df)} rows -> {SUBSET_CSV.name}")


def period_key(p: str) -> tuple[int, int]:
    """'2025_1Q' -> (2025, 1) so periods sort in time order."""
    year, q = p.split("_")
    return int(year), int(q[0])


def label(p: str) -> str:
    year, q = period_key(p)
    return f"{year}-Q{q}"


def build_payload(df: pd.DataFrame) -> dict:
    df = df.copy()
    df["cost"] = pd.to_numeric(df["cc1 total cost %"], errors="coerce")
    df = df[df["cost"].notna() & (df["cost"] >= 0)]
    corridors = []
    for code, g in df.groupby("source_code"):
        periods = sorted(g["period"].unique(), key=period_key)
        latest = g[g["period"] == periods[-1]]
        best = latest.loc[latest["cost"].idxmin()]
        trend = [{"period": label(p), "avg_cost_pct": round(float(g[g["period"] == p]["cost"].mean()), 2)}
                 for p in periods[-TREND_QUARTERS:]]
        corridors.append({
            "iso3": code,
            "name": str(latest["source_name"].iloc[0]),
            "period": label(periods[-1]),
            "avg_cost_pct": round(float(latest["cost"].mean()), 2),
            "providers": int(len(latest)),
            "cheapest": {"firm": str(best["firm"]), "type": str(best["firm_type"]),
                         "cost_pct": round(float(best["cost"]), 2)},
            "trend": trend,
        })
    corridors.sort(key=lambda c: c["avg_cost_pct"])
    return {
        "amount_usd": 200,
        "corridors": corridors,
        "source": "The World Bank, Remittance Prices Worldwide, remittanceprices.worldbank.org",
    }


def build() -> dict:
    payload = build_payload(pd.read_csv(SUBSET_CSV))
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT_FILE.name}: {len(payload['corridors'])} corridors")
    return payload


if __name__ == "__main__":
    {"subset": subset, "build": build}[sys.argv[1] if len(sys.argv) > 1 else "build"]()
