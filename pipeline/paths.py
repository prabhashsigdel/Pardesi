"""Folder locations used by every pipeline step."""

from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent
RAW_DIR = PIPELINE_DIR / "raw"
INTERIM_DIR = PIPELINE_DIR / "interim"
APP_DATA_DIR = PIPELINE_DIR.parent / "src" / "data"
