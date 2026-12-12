"""Download DoFE's public register of licensed recruitment agencies.

Run: python -m pipeline.fetch.agency_registry
Saves raw/dofe/agency_registry_<date>.json. One request; it is the same data
the public search page at foreignjob.dofe.gov.np/Home/RecruitmentAgency shows.
"""

import json
import urllib.request
from datetime import date

from pipeline.paths import RAW_DIR

URL = "https://foreignjob.dofe.gov.np/Home/Get_RecruitmentAgency?PermissionNo=&Name=&StatusID="
USER_AGENT = "Pardesi data pipeline (public-interest research; one request per run)"
TIMEOUT_SECONDS = 60
OUT_DIR = RAW_DIR / "dofe"


def fetch() -> list[dict]:
    request = urllib.request.Request(URL, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
        rows = json.load(response)
    if not isinstance(rows, list) or not rows or "permissionNo" not in rows[0]:
        raise ValueError("DoFE registry response did not look like a list of agencies")
    return rows


def main() -> None:
    rows = fetch()
    out = OUT_DIR / f"agency_registry_{date.today().isoformat()}.json"
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"saved {len(rows)} agencies -> {out}")


if __name__ == "__main__":
    main()
