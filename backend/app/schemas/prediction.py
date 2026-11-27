from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator

from app.core.config import get_settings
from app.core.security import sanitize_input_text

settings = get_settings()


class PredictRequest(BaseModel):
    subject: str = Field(default="", max_length=settings.MAX_SUBJECT_LENGTH)
    body: str = Field(..., min_length=1, max_length=settings.MAX_BODY_LENGTH)
    sender: Optional[str] = Field(default=None, max_length=settings.MAX_SENDER_LENGTH)

    @field_validator("subject", mode="before")
    @classmethod
    def clean_subject(cls, v: Any) -> str:
        return sanitize_input_text(v or "")

    @field_validator("sender", mode="before")
    @classmethod
    def clean_sender(cls, v: Any) -> Optional[str]:
        cleaned = sanitize_input_text(v)
        return cleaned if cleaned else None

    @field_validator("body", mode="before")
    @classmethod
    def clean_body(cls, v: Any) -> str:
        cleaned = sanitize_input_text(v)
        if not cleaned:
            raise ValueError("Email body must not be empty.")
        return cleaned


class FeatureTerm(BaseModel):
    term: str
    contribution: float
    tfidf: float
    direction: str


class ExplanationPayload(BaseModel):
    summary: str
    disclaimer: str
    suspicious_terms: List[FeatureTerm]
    legitimate_terms: List[FeatureTerm]
    patterns_detected: List[str]
    structural_signals: Dict[str, Any]


class PredictResponse(BaseModel):
    id: int
    subject: str
    sender: Optional[str]
    predicted_label: str
    spam_probability: float
    ham_probability: float
    confidence: float
    confidence_definition: str
    explanation: ExplanationPayload
    created_at: datetime


class HistoryItem(BaseModel):
    id: int
    subject: str
    sender: Optional[str]
    predicted_label: str
    spam_probability: float
    ham_probability: float
    confidence: float
    created_at: datetime


class HistoryDetail(HistoryItem):
    email_body: str
    explanation: ExplanationPayload


class HistoryListResponse(BaseModel):
    items: List[HistoryItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class DeleteResponse(BaseModel):
    deleted: bool
    message: str
    deleted_count: int = 1


class DashboardStatsResponse(BaseModel):
    total_analyzed: int
    spam_detected: int
    ham_detected: int
    spam_percentage: float
    ham_percentage: float
    average_spam_probability: float
    distribution: List[Dict[str, Any]]
    activity_timeline: List[Dict[str, Any]]
    recent_predictions: List[HistoryItem]
    active_model: Optional[Dict[str, Any]]


class HealthResponse(BaseModel):
    status: str
    database: str
    model_loaded: bool
    model_name: Optional[str] = None
    message: str
