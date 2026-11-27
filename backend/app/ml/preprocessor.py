from dataclasses import asdict, dataclass
import html
import re
from typing import Dict, List, Optional

import nltk
from nltk.corpus import stopwords
from nltk.stem import WordNetLemmatizer
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

from app.core.security import strip_html_safely

URL_RE = re.compile(r"(https?://\S+|www\.\S+)", re.IGNORECASE)
EMAIL_RE = re.compile(r"\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b")
CURRENCY_RE = re.compile(r"([$€£¥₹]\s?\d[\d,]*(?:\.\d+)?|\b(?:usd|eur|gbp|dollars?)\b)", re.IGNORECASE)
HTML_TAG_RE = re.compile(r"<[^>]+>")
NUMBER_RE = re.compile(r"\b\d+(?:[.,]\d+)*\b")
NON_ALPHA_RE = re.compile(r"[^a-zA-Z\s]")
WHITESPACE_RE = re.compile(r"\s+")


@dataclass
class StructuralSignals:
    url_count: int
    has_html: bool
    exclamation_count: int
    uppercase_ratio: float
    currency_mentions: int
    char_count: int
    word_count: int

    def to_dict(self) -> Dict[str, object]:
        return asdict(self)


class EmailPreprocessor:
    """Consistent NLP preprocessing pipeline shared between training and inference."""

    def __init__(self, use_lemmatization: bool = True, remove_stopwords: bool = True) -> None:
        self.use_lemmatization = use_lemmatization
        self.remove_stopwords = remove_stopwords
        self._stopwords = self._load_stopwords()
        self._lemmatizer = self._load_lemmatizer() if use_lemmatization else None

    @staticmethod
    def _load_stopwords() -> set[str]:
        try:
            words = set(stopwords.words("english"))
        except LookupError:
            try:
                nltk.download("stopwords", quiet=True)
                words = set(stopwords.words("english"))
            except Exception:
                words = set(ENGLISH_STOP_WORDS)
        # Keep negation tokens slightly informative? Standard English stopwords work well for spam TF-IDF;
        # preserving "not", "no", "never" helps preserve context in legitimate vs phishing phrases.
        words.difference_update({"not", "no", "never", "nor"})
        return words

    @staticmethod
    def _load_lemmatizer() -> Optional[WordNetLemmatizer]:
        try:
            lemmatizer = WordNetLemmatizer()
            # Trigger corpus load to verify availability
            lemmatizer.lemmatize("emails")
            return lemmatizer
        except LookupError:
            try:
                nltk.download("wordnet", quiet=True)
                nltk.download("omw-1.4", quiet=True)
                lemmatizer = WordNetLemmatizer()
                lemmatizer.lemmatize("emails")
                return lemmatizer
            except Exception:
                return None

    @staticmethod
    def extract_structural_signals(
        subject: str,
        body: str,
        sender: Optional[str] = None,
    ) -> StructuralSignals:
        combined_raw = f"{subject or ''} {body or ''}"
        alpha_chars = [ch for ch in combined_raw if ch.isalpha()]
        upper_chars = [ch for ch in alpha_chars if ch.isupper()]
        uppercase_ratio = round(len(upper_chars) / len(alpha_chars), 4) if alpha_chars else 0.0

        plain_text = strip_html_safely(combined_raw)
        words = plain_text.split()

        return StructuralSignals(
            url_count=len(URL_RE.findall(combined_raw)),
            has_html=bool(HTML_TAG_RE.search(body or "")),
            exclamation_count=combined_raw.count("!"),
            uppercase_ratio=uppercase_ratio,
            currency_mentions=len(CURRENCY_RE.findall(combined_raw)),
            char_count=len(combined_raw.strip()),
            word_count=len(words),
        )

    def clean_text(self, text: str) -> str:
        if not text:
            return ""

        # Decode HTML entities and safely strip HTML tags/scripts
        decoded = html.unescape(text)
        no_html = strip_html_safely(decoded)

        # Normalize structured tokens prior to punctuation stripping
        normalized = URL_RE.sub(" urltoken ", no_html)
        normalized = EMAIL_RE.sub(" emailtoken ", normalized)
        normalized = CURRENCY_RE.sub(" currencytoken ", normalized)
        normalized = NUMBER_RE.sub(" numbertoken ", normalized)

        # Lowercase and remove non-alphabetic characters
        lowered = normalized.lower()
        alpha_only = NON_ALPHA_RE.sub(" ", lowered)
        collapsed = WHITESPACE_RE.sub(" ", alpha_only).strip()

        if not collapsed:
            return ""

        tokens: List[str] = []
        for token in collapsed.split(" "):
            if len(token) < 2:
                continue
            if self.remove_stopwords and token in self._stopwords:
                continue
            if self._lemmatizer is not None:
                try:
                    token = self._lemmatizer.lemmatize(token)
                except Exception:
                    pass
            tokens.append(token)

        return " ".join(tokens)

    def preprocess_email(self, subject: str, body: str) -> str:
        combined = f"{subject or ''} {body or ''}".strip()
        return self.clean_text(combined)
