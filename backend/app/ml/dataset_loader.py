from dataclasses import asdict, dataclass
import email
from email import policy
import email.message
import logging
from pathlib import Path
import tarfile
from typing import Dict, List, Optional, Tuple
import urllib.request

import pandas as pd

from app.core.security import strip_html_safely
from app.ml.preprocessor import EmailPreprocessor

logger = logging.getLogger(__name__)

SPAMASSASSIN_ARCHIVES = [
    ("20030228_easy_ham.tar.bz2", "https://spamassassin.apache.org/old/publiccorpus/20030228_easy_ham.tar.bz2", 0),
    ("20030228_easy_ham_2.tar.bz2", "https://spamassassin.apache.org/old/publiccorpus/20030228_easy_ham_2.tar.bz2", 0),
    ("20030228_hard_ham.tar.bz2", "https://spamassassin.apache.org/old/publiccorpus/20030228_hard_ham.tar.bz2", 0),
    ("20030228_spam.tar.bz2", "https://spamassassin.apache.org/old/publiccorpus/20030228_spam.tar.bz2", 1),
    ("20050311_spam_2.tar.bz2", "https://spamassassin.apache.org/old/publiccorpus/20050311_spam_2.tar.bz2", 1),
]


@dataclass
class DatasetStats:
    dataset_name: str
    dataset_source: str
    raw_records: int
    missing_dropped: int
    duplicates_dropped: int
    final_records: int
    spam_count: int
    ham_count: int
    spam_ratio: float

    def to_dict(self) -> Dict[str, object]:
        return asdict(self)


def _decode_bytes(payload: bytes, charset: Optional[str] = None) -> str:
    for enc in [charset, "utf-8", "latin-1", "cp1252"]:
        if not enc:
            continue
        try:
            return payload.decode(enc, errors="replace")
        except LookupError:
            continue
    return payload.decode("utf-8", errors="replace")


def parse_rfc822_email(raw_bytes: bytes) -> Tuple[str, str]:
    """Parse an RFC-822 raw email into (subject, body_text)."""
    try:
        msg = email.message_from_bytes(raw_bytes, policy=policy.default)
    except Exception:
        text = _decode_bytes(raw_bytes)
        return "", text

    subject = str(msg.get("Subject") or "").strip()
    plain_parts: List[str] = []
    html_parts: List[str] = []

    if msg.is_multipart():
        for part in msg.walk():
            content_disposition = str(part.get("Content-Disposition") or "").lower()
            if "attachment" in content_disposition:
                continue
            content_type = part.get_content_type()
            payload = part.get_payload(decode=True)
            if not payload:
                continue
            text = _decode_bytes(payload, part.get_content_charset())
            if content_type == "text/plain":
                plain_parts.append(text)
            elif content_type == "text/html":
                html_parts.append(strip_html_safely(text))
    else:
        payload = msg.get_payload(decode=True)
        if payload:
            text = _decode_bytes(payload, msg.get_content_charset())
            if msg.get_content_type() == "text/html":
                html_parts.append(strip_html_safely(text))
            else:
                plain_parts.append(text)
        else:
            raw_payload = msg.get_payload()
            if isinstance(raw_payload, str):
                plain_parts.append(raw_payload)

    body = "\n".join(plain_parts).strip() if plain_parts else "\n".join(html_parts).strip()
    return subject, body


def download_spamassassin_corpus(dataset_dir: Path) -> Path:
    """Download and extract SpamAssassin Public Corpus archives into dataset_dir."""
    corpus_dir = dataset_dir / "spamassassin"
    extracted_dir = corpus_dir / "extracted"
    corpus_dir.mkdir(parents=True, exist_ok=True)
    extracted_dir.mkdir(parents=True, exist_ok=True)

    for filename, url, _label in SPAMASSASSIN_ARCHIVES:
        archive_path = corpus_dir / filename
        if not archive_path.exists() or archive_path.stat().st_size == 0:
            logger.info("Downloading %s ...", url)
            req = urllib.request.Request(url, headers={"User-Agent": "MailGuardAI-Trainer/1.0"})
            with urllib.request.urlopen(req, timeout=60) as resp, open(archive_path, "wb") as out:
                out.write(resp.read())

        marker_file = extracted_dir / f".{filename}.done"
        if not marker_file.exists():
            logger.info("Extracting %s ...", filename)
            with tarfile.open(archive_path, "r:bz2") as tar:
                tar.extractall(path=extracted_dir, filter="data")
            marker_file.write_text("ok", encoding="utf-8")

    return extracted_dir


def load_spamassassin_dataframe(
    dataset_dir: Path,
    preprocessor: EmailPreprocessor,
    force_rebuild: bool = False,
) -> Tuple[pd.DataFrame, DatasetStats]:
    """Load, parse, clean, and deduplicate SpamAssassin emails."""
    processed_csv = dataset_dir / "spamassassin_processed.csv"
    extracted_dir = download_spamassassin_corpus(dataset_dir)

    records: List[Dict[str, object]] = []
    folder_label_map = {
        "easy_ham": 0,
        "easy_ham_2": 0,
        "hard_ham": 0,
        "spam": 1,
        "spam_2": 1,
    }

    for folder_name, label in folder_label_map.items():
        folder_path = extracted_dir / folder_name
        if not folder_path.exists():
            logger.warning("Expected SpamAssassin folder missing: %s", folder_path)
            continue
        for file_path in sorted(folder_path.iterdir()):
            if not file_path.is_file() or file_path.name == "cmds" or file_path.name.startswith("."):
                continue
            try:
                raw_bytes = file_path.read_bytes()
                subject, body = parse_rfc822_email(raw_bytes)
                records.append(
                    {
                        "subject": subject,
                        "body": body,
                        "label": label,
                        "source_folder": folder_name,
                    }
                )
            except Exception as exc:
                logger.debug("Skipping unreadable email %s: %s", file_path, exc)

    raw_count = len(records)
    df = pd.DataFrame(records)
    if df.empty:
        raise RuntimeError("No emails could be parsed from the SpamAssassin corpus.")

    # Missing-value / empty text removal
    df["subject"] = df["subject"].fillna("").astype(str)
    df["body"] = df["body"].fillna("").astype(str)
    df["cleaned_text"] = [
        preprocessor.preprocess_email(subj, body)
        for subj, body in zip(df["subject"], df["body"])
    ]
    non_empty_mask = df["cleaned_text"].str.strip().str.len() > 0
    missing_dropped = int((~non_empty_mask).sum())
    df = df[non_empty_mask].copy()

    # Duplicate removal based on normalized cleaned text
    before_dedup = len(df)
    df = df.drop_duplicates(subset=["cleaned_text"], keep="first").reset_index(drop=True)
    duplicates_dropped = int(before_dedup - len(df))

    spam_count = int((df["label"] == 1).sum())
    ham_count = int((df["label"] == 0).sum())
    final_count = len(df)

    if force_rebuild or not processed_csv.exists():
        df[["subject", "label", "source_folder", "cleaned_text"]].to_csv(processed_csv, index=False)

    stats = DatasetStats(
        dataset_name="SpamAssassin Public Corpus (2003-2005)",
        dataset_source="https://spamassassin.apache.org/old/publiccorpus/",
        raw_records=raw_count,
        missing_dropped=missing_dropped,
        duplicates_dropped=duplicates_dropped,
        final_records=final_count,
        spam_count=spam_count,
        ham_count=ham_count,
        spam_ratio=round(spam_count / final_count, 4) if final_count else 0.0,
    )
    return df, stats
