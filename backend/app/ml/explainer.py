from typing import Any, Dict, List, Optional

import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import ComplementNB, MultinomialNB

from app.ml.preprocessor import EmailPreprocessor, StructuralSignals


def _extract_feature_weights(model: Any, class_diff_prior: Optional[np.ndarray] = None) -> Optional[np.ndarray]:
    """Return signed 1D feature weights where positive means spam-indicative and negative means ham-indicative."""
    if isinstance(model, CalibratedClassifierCV):
        coefs: List[np.ndarray] = []
        for calibrated in getattr(model, "calibrated_classifiers_", []):
            est = getattr(calibrated, "estimator", None) or getattr(calibrated, "base_estimator", None)
            if est is not None and hasattr(est, "coef_"):
                coefs.append(est.coef_[0])
        if coefs:
            return np.mean(coefs, axis=0)

    if isinstance(model, LogisticRegression) or hasattr(model, "coef_"):
        coef = getattr(model, "coef_", None)
        if coef is not None:
            return coef[0] if coef.ndim > 1 else coef

    if isinstance(model, MultinomialNB):
        # log P(w | spam) - log P(w | ham)
        return model.feature_log_prob_[1] - model.feature_log_prob_[0]

    if isinstance(model, ComplementNB):
        # In ComplementNB, feature_log_prob_[c] stores log weights used as decision scores;
        # class 1 minus class 0 reflects spam vs ham preference.
        if hasattr(model, "feature_log_prob_") and model.feature_log_prob_.shape[0] >= 2:
            return model.feature_log_prob_[1] - model.feature_log_prob_[0]

    if hasattr(model, "feature_importances_") and class_diff_prior is not None:
        return model.feature_importances_ * class_diff_prior

    return None


def explain_prediction(
    subject: str,
    body: str,
    sender: Optional[str],
    cleaned_text: str,
    predicted_label: str,
    spam_probability: float,
    ham_probability: float,
    confidence: float,
    vectorizer: TfidfVectorizer,
    model: Any,
    preprocessor: EmailPreprocessor,
    class_diff_prior: Optional[np.ndarray] = None,
    top_k: int = 8,
) -> Dict[str, Any]:
    """Generate an honest, model-grounded explanation for a single email prediction."""
    signals: StructuralSignals = preprocessor.extract_structural_signals(subject, body, sender)
    feature_names = vectorizer.get_feature_names_out()
    tfidf_vec = vectorizer.transform([cleaned_text])
    nonzero_indices = tfidf_vec.nonzero()[1]
    tfidf_values = tfidf_vec.toarray()[0]

    weights = _extract_feature_weights(model, class_diff_prior=class_diff_prior)

    spam_terms: List[Dict[str, Any]] = []
    ham_terms: List[Dict[str, Any]] = []

    if weights is not None and len(nonzero_indices) > 0:
        contributions = []
        for idx in nonzero_indices:
            score = float(weights[idx] * tfidf_values[idx])
            contributions.append((feature_names[idx], score, float(tfidf_values[idx])))

        contributions.sort(key=lambda item: item[1], reverse=True)
        for term, score, tfidf_val in contributions:
            if score > 0 and len(spam_terms) < top_k:
                spam_terms.append(
                    {"term": str(term), "contribution": round(score, 4), "tfidf": round(tfidf_val, 4), "direction": "spam"}
                )
        for term, score, tfidf_val in reversed(contributions):
            if score < 0 and len(ham_terms) < top_k:
                ham_terms.append(
                    {"term": str(term), "contribution": round(score, 4), "tfidf": round(tfidf_val, 4), "direction": "ham"}
                )
    elif len(nonzero_indices) > 0:
        # Fallback if a custom estimator lacks linear weights: report highest TF-IDF terms in the email
        top_tfidf = sorted(
            [(feature_names[idx], float(tfidf_values[idx])) for idx in nonzero_indices],
            key=lambda x: x[1],
            reverse=True,
        )[:top_k]
        for term, tfidf_val in top_tfidf:
            target = spam_terms if predicted_label == "spam" else ham_terms
            target.append(
                {
                    "term": str(term),
                    "contribution": round(tfidf_val, 4),
                    "tfidf": round(tfidf_val, 4),
                    "direction": predicted_label,
                }
            )

    patterns_detected: List[str] = []
    if signals.url_count > 0:
        patterns_detected.append(f"Contains {signals.url_count} URL link(s) (normalized as urltoken)")
    if signals.has_html:
        patterns_detected.append("Contains HTML markup")
    if signals.currency_mentions > 0:
        patterns_detected.append(f"Contains {signals.currency_mentions} currency/monetary reference(s)")
    if signals.exclamation_count >= 2:
        patterns_detected.append(f"High exclamation mark usage ({signals.exclamation_count})")
    if signals.uppercase_ratio >= 0.25 and signals.char_count >= 20:
        patterns_detected.append(f"Elevated uppercase character ratio ({round(signals.uppercase_ratio * 100, 1)}%)")

    if predicted_label == "spam":
        top_words = ", ".join(f"'{t['term']}'" for t in spam_terms[:5])
        summary = (
            f"The trained model assigned a calibrated spam probability of {spam_probability * 100:.1f}% "
            f"(confidence margin: {confidence * 100:.1f}%). "
        )
        if top_words:
            summary += f"Influential TF-IDF features associated with spam in this email include {top_words}."
        else:
            summary += "Overall vocabulary and token distribution leaned toward spam patterns."
    else:
        top_words = ", ".join(f"'{t['term']}'" for t in ham_terms[:5])
        summary = (
            f"The trained model classified this email as legitimate with a calibrated ham probability of "
            f"{ham_probability * 100:.1f}% (confidence margin: {confidence * 100:.1f}%). "
        )
        if top_words:
            summary += (
                f"It found fewer spam indicators and stronger legitimate vocabulary signals such as {top_words}."
            )
        else:
            summary += "The overall TF-IDF feature profile contained fewer spam-associated patterns."

    disclaimer = (
        "Probabilistic ML notice: Individual words or patterns alone do not prove an email is spam or legitimate. "
        "Predictions are statistical estimates and may occasionally produce false positives or false negatives."
    )

    return {
        "summary": summary,
        "disclaimer": disclaimer,
        "suspicious_terms": spam_terms,
        "legitimate_terms": ham_terms,
        "patterns_detected": patterns_detected,
        "structural_signals": signals.to_dict(),
    }
