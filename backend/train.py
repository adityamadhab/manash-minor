"""
End-to-end Machine Learning training and evaluation pipeline for MailGuard AI.

Downloads the SpamAssassin Public Corpus, applies consistent NLP preprocessing,
extracts TF-IDF unigram/bigram features, trains and evaluates 5 ML algorithms
with stratified splitting, 5-fold cross-validation, hyperparameter tuning,
probability calibration, and exports the best model + real evaluation reports.
"""

from datetime import datetime, timezone
import json
import logging
from pathlib import Path
import sys
import time
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import ComplementNB, MultinomialNB
from sklearn.svm import LinearSVC

# Ensure backend root is importable when executed directly
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.logging_config import setup_logging
from app.database.session import Base, SessionLocal, engine
from app.ml.dataset_loader import load_spamassassin_dataframe
from app.ml.preprocessor import EmailPreprocessor
from app.models.prediction import ModelInfoRecord

logger = logging.getLogger("mailguard.train")

RANDOM_STATE = 42


def _downsample_curve(x_vals: np.ndarray, y_vals: np.ndarray, max_points: int = 80) -> List[Dict[str, float]]:
    if len(x_vals) <= max_points:
        indices = np.arange(len(x_vals))
    else:
        indices = np.linspace(0, len(x_vals) - 1, max_points, dtype=int)
    return [
        {"x": round(float(x_vals[i]), 4), "y": round(float(y_vals[i]), 4)}
        for i in indices
    ]


def train_and_evaluate() -> Dict[str, Any]:
    settings = get_settings()
    setup_logging(settings.LOG_LEVEL)

    saved_models_dir = settings.saved_models_path
    reports_dir = settings.reports_path
    datasets_dir = settings.datasets_path

    saved_models_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)
    datasets_dir.mkdir(parents=True, exist_ok=True)

    logger.info("Initializing EmailPreprocessor and loading SpamAssassin corpus...")
    preprocessor = EmailPreprocessor(use_lemmatization=True, remove_stopwords=True)
    df, dataset_stats = load_spamassassin_dataframe(datasets_dir, preprocessor, force_rebuild=True)
    logger.info(
        "Dataset ready: %d total emails (%d ham, %d spam); dropped %d empty, %d duplicates.",
        dataset_stats.final_records,
        dataset_stats.ham_count,
        dataset_stats.spam_count,
        dataset_stats.missing_dropped,
        dataset_stats.duplicates_dropped,
    )

    X_text = df["cleaned_text"].values
    y = df["label"].values.astype(int)

    X_train_text, X_test_text, y_train, y_test = train_test_split(
        X_text,
        y,
        test_size=0.20,
        random_state=RANDOM_STATE,
        stratify=y,
    )

    tfidf_config = {
        "ngram_range": (1, 2),
        "max_features": 20000,
        "min_df": 2,
        "max_df": 0.95,
        "sublinear_tf": True,
    }
    vectorizer = TfidfVectorizer(**tfidf_config)
    X_train = vectorizer.fit_transform(X_train_text)
    X_test = vectorizer.transform(X_test_text)
    logger.info("TF-IDF fitted: %d features, train shape %s, test shape %s", len(vectorizer.get_feature_names_out()), X_train.shape, X_test.shape)

    # Precompute class difference prior for Random Forest feature directionality in Explainable AI
    spam_mean = np.asarray(X_train[y_train == 1].mean(axis=0)).ravel()
    ham_mean = np.asarray(X_train[y_train == 0].mean(axis=0)).ravel()
    class_diff_prior = spam_mean - ham_mean

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)

    candidates: List[Tuple[str, str, Any, Dict[str, List[Any]], bool]] = [
        (
            "multinomial_nb",
            "Multinomial Naive Bayes",
            MultinomialNB(),
            {"alpha": [0.1, 0.5, 1.0]},
            False,
        ),
        (
            "complement_nb",
            "Complement Naive Bayes",
            ComplementNB(),
            {"alpha": [0.1, 0.5, 1.0]},
            False,
        ),
        (
            "logistic_regression",
            "Logistic Regression",
            LogisticRegression(class_weight="balanced", max_iter=1500, random_state=RANDOM_STATE),
            {"C": [0.5, 1.0, 2.5, 5.0]},
            False,
        ),
        (
            "linear_svm_calibrated",
            "Support Vector Machine (Calibrated Linear SVM)",
            LinearSVC(class_weight="balanced", random_state=RANDOM_STATE, max_iter=3000),
            {"C": [0.5, 1.0, 2.0]},
            True,
        ),
        (
            "random_forest",
            "Random Forest",
            RandomForestClassifier(
                n_estimators=200,
                class_weight="balanced",
                random_state=RANDOM_STATE,
                n_jobs=-1,
            ),
            {"max_depth": [None, 40]},
            False,
        ),
    ]

    model_results: List[Dict[str, Any]] = []
    trained_models: Dict[str, Any] = {}

    for key, display_name, base_estimator, param_grid, needs_calibration in candidates:
        logger.info("Training & tuning %s ...", display_name)
        t0 = time.perf_counter()

        grid = GridSearchCV(
            estimator=base_estimator,
            param_grid=param_grid,
            scoring="f1",
            cv=cv,
            n_jobs=-1,
        )
        grid.fit(X_train, y_train)
        best_est = grid.best_estimator_
        best_params = grid.best_params_
        cv_f1_mean = float(grid.best_score_)

        if needs_calibration:
            final_model = CalibratedClassifierCV(estimator=best_est, method="sigmoid", cv=5)
            final_model.fit(X_train, y_train)
            calibration_method = "Platt Sigmoid Calibration (CalibratedClassifierCV, 5-fold)"
        else:
            final_model = best_est
            calibration_method = "Native Probabilistic Output (predict_proba)"

        train_time_sec = round(time.perf_counter() - t0, 4)

        cv_auc_scores = cross_val_score(final_model, X_train, y_train, cv=3, scoring="roc_auc", n_jobs=-1)
        cv_roc_auc_mean = float(np.mean(cv_auc_scores))

        p0 = time.perf_counter()
        y_pred = final_model.predict(X_test)
        y_prob = final_model.predict_proba(X_test)[:, 1]
        pred_total_ms = (time.perf_counter() - p0) * 1000.0
        pred_per_email_ms = pred_total_ms / len(y_test)

        acc = float(accuracy_score(y_test, y_pred))
        prec = float(precision_score(y_test, y_pred, zero_division=0))
        rec = float(recall_score(y_test, y_pred, zero_division=0))
        f1 = float(f1_score(y_test, y_pred, zero_division=0))
        roc_auc = float(roc_auc_score(y_test, y_prob))
        cm = confusion_matrix(y_test, y_pred).tolist()
        cls_report = classification_report(
            y_test,
            y_pred,
            target_names=["Legitimate (Ham)", "Spam"],
            output_dict=True,
            zero_division=0,
        )

        fpr, tpr, _ = roc_curve(y_test, y_prob)
        pr_precision, pr_recall, _ = precision_recall_curve(y_test, y_prob)

        roc_curve_points = _downsample_curve(fpr, tpr)
        pr_curve_points = _downsample_curve(pr_recall[::-1], pr_precision[::-1])

        result_entry = {
            "key": key,
            "algorithm": display_name,
            "best_params": best_params,
            "calibration": calibration_method,
            "cv_f1_mean": round(cv_f1_mean, 4),
            "cv_roc_auc_mean": round(cv_roc_auc_mean, 4),
            "accuracy": round(acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
            "roc_auc": round(roc_auc, 4),
            "confusion_matrix": cm,
            "classification_report": cls_report,
            "roc_curve": roc_curve_points,
            "pr_curve": pr_curve_points,
            "training_time_sec": train_time_sec,
            "prediction_time_total_ms": round(pred_total_ms, 3),
            "prediction_time_per_email_ms": round(pred_per_email_ms, 4),
        }
        model_results.append(result_entry)
        trained_models[key] = final_model

        logger.info(
            "%s -> Acc: %.4f | Prec: %.4f | Rec: %.4f | F1: %.4f | ROC-AUC: %.4f | Time: %.2fs",
            display_name,
            acc,
            prec,
            rec,
            f1,
            roc_auc,
            train_time_sec,
        )

    # Select best model by test F1-score, tie-broken by ROC-AUC and Accuracy
    sorted_results = sorted(
        model_results,
        key=lambda r: (r["f1_score"], r["roc_auc"], r["accuracy"]),
        reverse=True,
    )
    best_result = sorted_results[0]
    best_model = trained_models[best_result["key"]]
    training_date = datetime.now(timezone.utc).isoformat()

    logger.info("Selected best model: %s (F1=%.4f, ROC-AUC=%.4f)", best_result["algorithm"], best_result["f1_score"], best_result["roc_auc"])

    # Save artifacts
    joblib.dump(best_model, saved_models_dir / "best_model.joblib")
    joblib.dump(vectorizer, saved_models_dir / "tfidf_vectorizer.joblib")
    joblib.dump(class_diff_prior, saved_models_dir / "class_diff_prior.joblib")
    for model_key, model_obj in trained_models.items():
        joblib.dump(model_obj, saved_models_dir / f"{model_key}.joblib")

    metadata = {
        "model_name": f"MailGuard-{best_result['key']}",
        "selected_key": best_result["key"],
        "algorithm": best_result["algorithm"],
        "calibration": best_result["calibration"],
        "best_params": best_result["best_params"],
        "training_date": training_date,
        "random_state": RANDOM_STATE,
        "train_size": int(len(X_train_text)),
        "test_size": int(len(X_test_text)),
        "split_ratio": "80% Train / 20% Test (Stratified)",
        "tfidf_config": {
            "ngram_range": list(tfidf_config["ngram_range"]),
            "max_features": tfidf_config["max_features"],
            "vocabulary_size": int(len(vectorizer.get_feature_names_out())),
            "min_df": tfidf_config["min_df"],
            "max_df": tfidf_config["max_df"],
            "sublinear_tf": tfidf_config["sublinear_tf"],
        },
        "preprocessing_steps": [
            "Missing & empty email removal",
            "Duplicate text removal",
            "Safe HTML tag & script stripping",
            "URL, email, currency & number normalization tokens",
            "Lowercasing & punctuation removal",
            "English stopword filtering (preserving negations)",
            "WordNet lemmatization",
        ],
        "dataset": dataset_stats.to_dict(),
    }

    report_payload = {
        "metadata": metadata,
        "selected_model": best_result,
        "models_comparison": sorted_results,
    }

    (saved_models_dir / "model_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    (reports_dir / "model_metrics.json").write_text(json.dumps(report_payload, indent=2), encoding="utf-8")

    # Persist model metadata into SQLite
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        db.query(ModelInfoRecord).delete()
        db.add(
            ModelInfoRecord(
                model_name=metadata["model_name"],
                algorithm=best_result["algorithm"],
                dataset_name=dataset_stats.dataset_name,
                dataset_size=dataset_stats.final_records,
                training_date=datetime.fromisoformat(training_date),
                accuracy=best_result["accuracy"],
                precision=best_result["precision"],
                recall=best_result["recall"],
                f1_score=best_result["f1_score"],
                roc_auc=best_result["roc_auc"],
            )
        )
        db.commit()
    finally:
        db.close()

    logger.info("Training pipeline complete. Artifacts saved to %s and %s", saved_models_dir, reports_dir)
    return report_payload


if __name__ == "__main__":
    train_and_evaluate()
