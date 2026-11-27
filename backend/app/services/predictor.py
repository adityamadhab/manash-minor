import json
import logging
from pathlib import Path
from typing import Any, Dict, Optional

import joblib

from app.core.config import get_settings
from app.ml.explainer import explain_prediction
from app.ml.preprocessor import EmailPreprocessor

logger = logging.getLogger(__name__)


class ModelNotTrainedError(RuntimeError):
    """Raised when inference is requested before training artifacts exist."""


class PredictorService:
    """Singleton-style service managing trained ML artifacts and inference."""

    def __init__(self) -> None:
        self.model: Any = None
        self.vectorizer: Any = None
        self.class_diff_prior: Any = None
        self.metadata: Optional[Dict[str, Any]] = None
        self.metrics_report: Optional[Dict[str, Any]] = None
        self.preprocessor: Optional[EmailPreprocessor] = None
        self.load_error: Optional[str] = None

    @property
    def is_loaded(self) -> bool:
        return self.model is not None and self.vectorizer is not None and self.preprocessor is not None

    def load_artifacts(self) -> bool:
        settings = get_settings()
        models_dir: Path = settings.saved_models_path
        reports_dir: Path = settings.reports_path

        model_path = models_dir / "best_model.joblib"
        vec_path = models_dir / "tfidf_vectorizer.joblib"
        prior_path = models_dir / "class_diff_prior.joblib"
        meta_path = models_dir / "model_metadata.json"
        metrics_path = reports_dir / "model_metrics.json"

        if not model_path.exists() or not vec_path.exists():
            self.model = None
            self.vectorizer = None
            self.load_error = (
                "ML model artifacts not found. Run `python train.py` inside backend/ to download "
                "the dataset, train models, and generate saved_models/ artifacts."
            )
            logger.warning(self.load_error)
            return False

        try:
            self.model = joblib.load(model_path)
            self.vectorizer = joblib.load(vec_path)
            self.class_diff_prior = joblib.load(prior_path) if prior_path.exists() else None
            self.metadata = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
            self.metrics_report = (
                json.loads(metrics_path.read_text(encoding="utf-8")) if metrics_path.exists() else None
            )
            self.preprocessor = EmailPreprocessor(use_lemmatization=True, remove_stopwords=True)
            self.load_error = None
            logger.info(
                "Loaded trained model '%s' (%s)",
                self.metadata.get("model_name", "unknown"),
                self.metadata.get("algorithm", "unknown"),
            )
            return True
        except Exception as exc:
            self.model = None
            self.vectorizer = None
            self.load_error = f"Failed to load ML artifacts: {exc}"
            logger.exception("Error loading ML artifacts")
            return False

    def predict(self, subject: str, body: str, sender: Optional[str] = None) -> Dict[str, Any]:
        if not self.is_loaded:
            # Attempt lazy reload in case training just completed
            self.load_artifacts()
        if not self.is_loaded:
            raise ModelNotTrainedError(self.load_error or "Model has not been trained yet.")

        assert self.preprocessor is not None
        cleaned_text = self.preprocessor.preprocess_email(subject, body)
        if not cleaned_text:
            # Even if preprocessing removes all stopwords/punctuation, pass raw lowered text fallback
            cleaned_text = (f"{subject} {body}").strip().lower()

        features = self.vectorizer.transform([cleaned_text])
        probs = self.model.predict_proba(features)[0]
        ham_prob = float(probs[0])
        spam_prob = float(probs[1])

        predicted_label = "spam" if spam_prob >= 0.5 else "ham"
        # Normalized decision certainty margin: |P(spam) - P(ham)| in [0, 1], distinct from class probability
        confidence = round(abs(spam_prob - ham_prob), 4)

        explanation = explain_prediction(
            subject=subject,
            body=body,
            sender=sender,
            cleaned_text=cleaned_text,
            predicted_label=predicted_label,
            spam_probability=spam_prob,
            ham_probability=ham_prob,
            confidence=confidence,
            vectorizer=self.vectorizer,
            model=self.model,
            preprocessor=self.preprocessor,
            class_diff_prior=self.class_diff_prior,
        )

        return {
            "predicted_label": predicted_label,
            "spam_probability": round(spam_prob, 4),
            "ham_probability": round(ham_prob, 4),
            "confidence": confidence,
            "confidence_definition": "Normalized decision margin |P(spam) - P(ham)| from 0% (uncertain 50/50 split) to 100% (maximum certainty), distinct from calibrated class probabilities.",
            "explanation": explanation,
        }


predictor_service = PredictorService()
