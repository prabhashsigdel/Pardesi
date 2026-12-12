import pandas as pd
import pytest

from pipeline.clean.countries import add_country_columns, load_reference, normalise_name, to_iso3


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("Bosnia and Her- zegovina", "bosnia and herzegovina"),
        ("Macau, Sar, China", "macau sar china"),
        ("Hong Kong SAR (China)", "hong kong sar china"),
        ("West-Indies", "west indies"),
        ("Libya*", "libya"),
        ("  United Arab\nEmirates ", "united arab emirates"),
    ],
)
def test_normalise_name(raw, expected):
    assert normalise_name(raw) == expected


def test_to_iso3_maps_standard_names_aliases_and_typos():
    names = pd.Series(["UAE", "United Arab Emirates", "Combodia", "Hong Kong Sar,China", "Malabo", "Total"])

    assert list(to_iso3(names)) == ["ARE", "ARE", "KHM", "HKG", "GNQ", "_TOTAL"]


def test_to_iso3_fails_loudly_on_unknown_names():
    with pytest.raises(ValueError, match="Atlantis"):
        to_iso3(pd.Series(["Qatar", "Atlantis"]))


def test_bare_congo_is_ambiguous_not_guessed():
    out = add_country_columns(pd.DataFrame({"country_raw": ["Congo", "Republic of Congo"]}))

    assert list(out.kind) == ["ambiguous", "country"]
    assert list(out.iso3) == ["_CONGO", "COG"]


def test_every_alias_points_to_a_known_code():
    countries, lookup = load_reference()

    assert set(lookup.values()) <= set(countries.iso3)
