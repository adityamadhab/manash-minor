from collections import defaultdict
import csv
from datetime import datetime, timezone
import io
import json
import logging
import math
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, func, or_, text
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.prediction import ModelInfoRecord, PredictionRecord
from app.schemas.prediction import (
    DashboardStatsResponse,
    DeleteResponse,
    ExplanationPayload,
    HealthResponse,
    HistoryDetail,
    HistoryItem,
    HistoryListResponse,
    PredictRequest,
    PredictResponse,
)
from app.services.predictor import ModelNotTrainedError, predictor_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["MailGuard AI"])

CONFIDENCE_DEFINITION = (
    "Normalized decision margin |P(spam) - P(ham)| from 0% (uncertain 50/50 split) "
    "to 100% (maximum certainty), distinct from calibrated class probabilities."
)


def _to_history_item(record: PredictionRecord) -> HistoryItem:
    return HistoryItem(
        id=record.id,
        subject=record.subject,
        sender=record.sender,
        predicted_label=record.predicted_label,
        spam_probability=record.spam_probability,
        ham_probability=record.ham_probability,
        confidence=record.confidence,
        created_at=record.created_at,
    )


def _parse_explanation(raw_json: str) -> ExplanationPayload:
    data = json.loads(raw_json)
    return ExplanationPayload(**data)


@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    db_status = "connected"
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        logger.error("Database health check failed: %s", exc)
        db_status = "error"

    model_loaded = predictor_service.is_loaded
    if not model_loaded:
        predictor_service.load_artifacts()
        model_loaded = predictor_service.is_loaded

    model_name = None
    if model_loaded and predictor_service.metadata:
        model_name = predictor_service.metadata.get("model_name")

    overall_status = "ok" if (db_status == "connected" and model_loaded) else "degraded"
    message = (
        "Backend, database, and ML model are operational."
        if overall_status == "ok"
        else (predictor_service.load_error or "Database or model unavailable.")
    )

    return HealthResponse(
        status=overall_status,
        database=db_status,
        model_loaded=model_loaded,
        model_name=model_name,
        message=message,
    )


@router.post("/predict", response_model=PredictResponse, status_code=status.HTTP_200_OK)
def predict_email(payload: PredictRequest, db: Session = Depends(get_db)) -> PredictResponse:
    try:
        result = predictor_service.predict(
            subject=payload.subject,
            body=payload.body,
            sender=payload.sender,
        )
    except ModelNotTrainedError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        logger.exception("Prediction failed unexpectedly")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An internal error occurred while analyzing the email.",
        ) from exc

    record = PredictionRecord(
        subject=payload.subject or "(No Subject)",
        sender=payload.sender,
        email_body=payload.body,
        predicted_label=result["predicted_label"],
        spam_probability=result["spam_probability"],
        ham_probability=result["ham_probability"],
        confidence=result["confidence"],
        explanation=json.dumps(result["explanation"]),
        created_at=datetime.now(timezone.utc),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return PredictResponse(
        id=record.id,
        subject=record.subject,
        sender=record.sender,
        predicted_label=record.predicted_label,
        spam_probability=record.spam_probability,
        ham_probability=record.ham_probability,
        confidence=record.confidence,
        confidence_definition=result["confidence_definition"],
        explanation=ExplanationPayload(**result["explanation"]),
        created_at=record.created_at,
    )


@router.get("/history", response_model=HistoryListResponse)
def get_history(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    label: Literal["all", "spam", "ham"] = Query("all"),
    search: Optional[str] = Query(None, max_length=200),
    sort_by: Literal["created_at", "spam_probability"] = Query("created_at"),
    sort_order: Literal["asc", "desc"] = Query("desc"),
    db: Session = Depends(get_db),
) -> HistoryListResponse:
    query = db.query(PredictionRecord)

    if label in ("spam", "ham"):
        query = query.filter(PredictionRecord.predicted_label == label)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                PredictionRecord.subject.ilike(term),
                PredictionRecord.sender.ilike(term),
                PredictionRecord.email_body.ilike(term),
            )
        )

    total = query.count()
    sort_column = (
        PredictionRecord.spam_probability
        if sort_by == "spam_probability"
        else PredictionRecord.created_at
    )
    order_expr = desc(sort_column) if sort_order == "desc" else sort_column.asc()

    records = (
        query.order_by(order_expr, desc(PredictionRecord.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

    return HistoryListResponse(
        items=[_to_history_item(r) for r in records],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/history/export/csv")
def export_history_csv(db: Session = Depends(get_db)) -> StreamingResponse:
    records = db.query(PredictionRecord).order_by(desc(PredictionRecord.created_at)).all()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "id",
            "subject",
            "sender",
            "predicted_label",
            "spam_probability",
            "ham_probability",
            "confidence",
            "created_at",
        ]
    )
    for r in records:
        writer.writerow(
            [
                r.id,
                r.subject,
                r.sender or "",
                r.predicted_label,
                r.spam_probability,
                r.ham_probability,
                r.confidence,
                r.created_at.isoformat() if r.created_at else "",
            ]
        )
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=mailguard_detection_history.csv"},
    )


@router.get("/history/{record_id}", response_model=HistoryDetail)
def get_history_detail(record_id: int, db: Session = Depends(get_db)) -> HistoryDetail:
    record = db.query(PredictionRecord).filter(PredictionRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prediction record not found.")

    return HistoryDetail(
        id=record.id,
        subject=record.subject,
        sender=record.sender,
        email_body=record.email_body,
        predicted_label=record.predicted_label,
        spam_probability=record.spam_probability,
        ham_probability=record.ham_probability,
        confidence=record.confidence,
        explanation=_parse_explanation(record.explanation),
        created_at=record.created_at,
    )


@router.delete("/history/{record_id}", response_model=DeleteResponse)
def delete_history_item(record_id: int, db: Session = Depends(get_db)) -> DeleteResponse:
    record = db.query(PredictionRecord).filter(PredictionRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prediction record not found.")
    db.delete(record)
    db.commit()
    return DeleteResponse(deleted=True, message=f"Prediction #{record_id} deleted.", deleted_count=1)


@router.delete("/history", response_model=DeleteResponse)
def clear_history(db: Session = Depends(get_db)) -> DeleteResponse:
    deleted_count = db.query(PredictionRecord).delete()
    db.commit()
    return DeleteResponse(
        deleted=True,
        message=f"Cleared {deleted_count} prediction record(s) from history.",
        deleted_count=deleted_count,
    )


@router.get("/dashboard/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(db: Session = Depends(get_db)) -> DashboardStatsResponse:
    total_analyzed = db.query(func.count(PredictionRecord.id)).scalar() or 0
    spam_detected = (
        db.query(func.count(PredictionRecord.id))
        .filter(PredictionRecord.predicted_label == "spam")
        .scalar()
        or 0
    )
    ham_detected = total_analyzed - spam_detected

    spam_pct = round((spam_detected / total_analyzed) * 100, 2) if total_analyzed > 0 else 0.0
    ham_pct = round((ham_detected / total_analyzed) * 100, 2) if total_analyzed > 0 else 0.0
    avg_spam_prob = db.query(func.avg(PredictionRecord.spam_probability)).scalar()
    avg_spam_prob_val = round(float(avg_spam_prob), 4) if avg_spam_prob is not None else 0.0

    all_records = db.query(PredictionRecord).order_by(PredictionRecord.created_at.asc()).all()
    daily_buckets = defaultdict(lambda: {"spam": 0, "ham": 0, "total": 0})
    for rec in all_records:
        day_key = rec.created_at.strftime("%Y-%m-%d") if rec.created_at else "unknown"
        daily_buckets[day_key]["total"] += 1
        if rec.predicted_label == "spam":
            daily_buckets[day_key]["spam"] += 1
        else:
            daily_buckets[day_key]["ham"] += 1

    activity_timeline = [
        {"date": day, "spam": counts["spam"], "ham": counts["ham"], "total": counts["total"]}
        for day, counts in sorted(daily_buckets.items())[-14:]
    ]

    recent_records = (
        db.query(PredictionRecord)
        .order_by(desc(PredictionRecord.created_at), desc(PredictionRecord.id))
        .limit(6)
        .all()
    )

    active_model = None
    if predictor_service.is_loaded and predictor_service.metadata:
        selected = (predictor_service.metrics_report or {}).get("selected_model", {})
        active_model = {
            "model_name": predictor_service.metadata.get("model_name"),
            "algorithm": predictor_service.metadata.get("algorithm"),
            "calibration": predictor_service.metadata.get("calibration"),
            "training_date": predictor_service.metadata.get("training_date"),
            "dataset_name": predictor_service.metadata.get("dataset", {}).get("dataset_name"),
            "dataset_size": predictor_service.metadata.get("dataset", {}).get("final_records"),
            "accuracy": selected.get("accuracy"),
            "f1_score": selected.get("f1_score"),
            "roc_auc": selected.get("roc_auc"),
        }
    else:
        db_model = db.query(ModelInfoRecord).order_by(desc(ModelInfoRecord.id)).first()
        if db_model:
            active_model = {
                "model_name": db_model.model_name,
                "algorithm": db_model.algorithm,
                "training_date": db_model.training_date.isoformat(),
                "dataset_name": db_model.dataset_name,
                "dataset_size": db_model.dataset_size,
                "accuracy": db_model.accuracy,
                "f1_score": db_model.f1_score,
                "roc_auc": db_model.roc_auc,
            }

    return DashboardStatsResponse(
        total_analyzed=total_analyzed,
        spam_detected=spam_detected,
        ham_detected=ham_detected,
        spam_percentage=spam_pct,
        ham_percentage=ham_pct,
        average_spam_probability=avg_spam_prob_val,
        distribution=[
            {"name": "Spam", "value": spam_detected, "percentage": spam_pct},
            {"name": "Legitimate (Ham)", "value": ham_detected, "percentage": ham_pct},
        ],
        activity_timeline=activity_timeline,
        recent_predictions=[_to_history_item(r) for r in recent_records],
        active_model=active_model,
    )


@router.get("/model/info")
def get_model_info():
    if not predictor_service.is_loaded:
        predictor_service.load_artifacts()
    if not predictor_service.is_loaded or not predictor_service.metadata:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=predictor_service.load_error or "Model has not been trained yet.",
        )

    metadata = predictor_service.metadata
    selected = (predictor_service.metrics_report or {}).get("selected_model", {})
    return {
        "model_name": metadata.get("model_name"),
        "algorithm": metadata.get("algorithm"),
        "calibration": metadata.get("calibration"),
        "best_params": metadata.get("best_params"),
        "training_date": metadata.get("training_date"),
        "split_ratio": metadata.get("split_ratio"),
        "train_size": metadata.get("train_size"),
        "test_size": metadata.get("test_size"),
        "tfidf_config": metadata.get("tfidf_config"),
        "preprocessing_steps": metadata.get("preprocessing_steps"),
        "dataset": metadata.get("dataset"),
        "selected_metrics": {
            "accuracy": selected.get("accuracy"),
            "precision": selected.get("precision"),
            "recall": selected.get("recall"),
            "f1_score": selected.get("f1_score"),
            "roc_auc": selected.get("roc_auc"),
        },
    }


@router.get("/model/metrics")
def get_model_metrics():
    if not predictor_service.is_loaded:
        predictor_service.load_artifacts()
    if not predictor_service.metrics_report:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=predictor_service.load_error
            or "Model evaluation metrics not found. Run `python train.py` to generate them.",
        )
    return predictor_service.metrics_report
