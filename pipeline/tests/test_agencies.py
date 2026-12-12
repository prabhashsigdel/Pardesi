import re

import pandas as pd
import pdfplumber
import pytest

from pipeline.clean import agencies as ag
from pipeline.extract import agency_notices
from pipeline.validate import check_agency_wording, check_official_notices_matched


def registry(*rows):
    df = pd.DataFrame(rows, columns=["permit_no", "name", "status"])
    df["serial"] = df.permit_no.map(ag.permit_serial)
    df["name_key"] = df.name.map(ag.normalise_name)
    return df


@pytest.fixture
def no_reviewed_names(monkeypatch):
    monkeypatch.setattr(ag, "load_name_matches", lambda: {})


def events(*rows):
    return pd.DataFrame(rows, columns=["agency_name", "permit_no", "date"])


def test_normalise_name_drops_suffixes_former_names_and_punctuation():
    assert ag.normalise_name("APEX H.R. CONSULTANCY PVT. LTD.(FUTURE SKILLS)") == "apex h r consultancy"
    assert ag.normalise_name("Paradise International Pvt Ltd") == ag.normalise_name("PARADISE INTERNATIONAL P. LTD.")


def test_permit_serial_and_issue_year():
    assert ag.permit_serial("1241/074/75") == "1241"
    assert ag.permit_serial("1670|080|081") == "1670"
    assert ag.permit_serial("JITCO/ MOH REF") is None
    assert ag.permit_year_ad("1241/074/75") == 2017
    assert ag.permit_year_ad("326/059/60") == 2002
    assert ag.permit_year_ad("1792") is None


def test_match_prefers_licence_number_over_name(no_reviewed_names):
    reg = registry(("880/067/68", "GRAND SUITE JOB PVT. LTD.", "Active"))
    out = ag.match_events(events(("Some Other Spelling", "880/067/68", "2026-07-10")), reg)

    assert (out.serial[0], out.match[0]) == ("880", "licence_number")


def test_exact_name_match_needs_one_register_entry_licensed_before_the_event(no_reviewed_names):
    reg = registry(("158/057/58", "MAHAKALI OVERSEAS PVT. LTD.", "Blocked"),
                   ("1800/082/083", "NEW START MANPOWER PVT. LTD.", "Active"))
    out = ag.match_events(events(("Mahakali Overseas", "", "2014-02-17"),
                                 ("New Start Manpower", "", "2014-02-17"),
                                 ("Nobody Known", "", "2014-02-17")), reg)

    assert list(out.match) == ["exact_name", "name_reused_later", "unmatched"]
    assert out.serial[1] is None  # a later company with the same name gets nothing


def test_reviewed_spelling_and_possible_matches(monkeypatch):
    monkeypatch.setattr(ag, "load_name_matches", lambda: {
        "galibhent manpower": ("326", "spelling_variant"), "kapil manpower": ("185", "possible")})
    reg = registry(("326/059/60", "GALLIVANT MANPOWER PVT. LTD.", "Blocked"),
                   ("185/057/58", "KAPEEL MANPOWER PVT. LTD.", "Active"))
    out = ag.match_events(events(("Galibhent Manpower", "", "2014-02-17"), ("Kapil Manpower", "", "2016-06-18")), reg)

    assert list(out.match) == ["spelling_variant", "possible"]


@pytest.mark.parametrize("severity, years_ago, match, tier", [
    ("serious", 2, "licence_number", "high"),
    ("serious", 12, "exact_name", "caution"),
    ("moderate", 1, "licence_number", "caution"),
    ("moderate", 8, "licence_number", "note"),
    ("minor", 0.5, "licence_number", "note"),
    ("news", 0.5, "exact_name", "note"),
    ("serious", 1, "possible", "note"),  # a similar name never counts as more than "be careful"
])
def test_event_tier(severity, years_ago, match, tier):
    assert ag.event_tier(severity, years_ago, match) == tier


def test_agency_tier_takes_the_worst_and_blocked_licences_are_high():
    assert ag.agency_tier("Active", []) == "none"
    assert ag.agency_tier("Active", ["note", "caution"]) == "caution"
    assert ag.agency_tier("Blocked", ["note"]) == "high"
    assert ag.agency_tier("Deactivated By System (Renewal Expired)", []) == "none"


def test_wording_check_rejects_judging_words():
    df = pd.DataFrame({"agency_name": ["A", "B"], "reason": ["Licence revoked by DoFE", "A known fraudster"]})

    assert check_agency_wording(df) == ["agency event wording judges the agency: 'B': 'A known fraudster'"]


def test_reference_wording_is_neutral():
    manual = ag.load_manual_actions()

    assert check_agency_wording(manual) == []


def test_official_notice_rows_must_match_by_licence_number():
    df = pd.DataFrame({"kind": ["official", "official", "news"], "permit_no": ["1/070/71", "2/070/71", ""],
                       "match": ["licence_number", "unmatched", "unmatched"], "agency_name": ["A", "B", "C"]})

    assert check_official_notices_matched(df) == ["DoFE notice row not matched by licence number: B 2/070/71"]


def test_notice_2083_03_26_lists_156_and_433_agencies():
    df = agency_notices.extract_all()

    assert df.groupby("reason").size().sort_values().tolist() == [156, 433]
    assert not df.permit_no.duplicated().any()
    assert df.agency_name.iloc[12] == "AL-HAYAT MANAGEMENT SYSTEM PVT. LTD."  # first row of page 2


def test_transcribed_fines_appear_in_the_notice_pdf():
    with pdfplumber.open(agency_notices.NOTICE_DIR / "notice_2083_03_26_action.pdf") as pdf:
        page_text = re.sub(r"\s", "", pdf.pages[20].extract_text())
    fines = ag.load_manual_actions().query("action == 'fined'")

    assert len(fines) == 8
    for permit in fines.permit_no:
        serial = ag.permit_serial(permit)
        assert serial in page_text, permit
