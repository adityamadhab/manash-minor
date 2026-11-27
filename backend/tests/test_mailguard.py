from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.session import Base, get_db
from app.main import create_app
from app.ml.preprocessor import EmailPreprocessor
from app.services.predictor import ModelNotTrainedError, PredictorService, predictor_service


@pytest.fixture()
def test_client(tmp_path):
    db_file = tmp_path / "test_mailguard.db"
    test_engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


def test_preprocessor_html_url_and_signals():
    preprocessor = EmailPreprocessor(use_lemmatization=True, remove_stopwords=True)
    raw_html = (
        "<html><script>alert('xss')</script><body>"
        "<h1>URGENT!! Claim $5000 NOW!</h1>"
        "<p>Visit https://phish.example.com/login or email admin@example.com</p>"
        "</body></html>"
    )
    cleaned = preprocessor.preprocess_email("WIN PRIZE", raw_html)
    assert "script" not in cleaned
    assert "alert" not in cleaned
    assert "urltoken" in cleaned
    assert "emailtoken" in cleaned
    assert "currencytoken" in cleaned

    signals = preprocessor.extract_structural_signals("WIN PRIZE", raw_html)
    assert signals.url_count == 1
    assert signals.has_html is True
    assert signals.exclamation_count >= 3
    assert signals.currency_mentions >= 1


def test_model_loading_and_untrained_error(tmp_path, monkeypatch):
    # Verify real trained model loads when artifacts exist
    loaded = predictor_service.load_artifacts()
    assert loaded is True
    assert predictor_service.is_loaded is True

    # Verify clean error when pointing to an empty directory without artifacts
    empty_service = PredictorService()
    monkeypatch.setattr("app.core.config.Settings.saved_models_path", property(lambda self: tmp_path))
    monkeypatch.setattr("app.core.config.Settings.reports_path", property(lambda self: tmp_path))
    assert empty_service.load_artifacts() is False
    with pytest.raises(ModelNotTrainedError):
        empty_service.predict("Hello", "Body text")


def test_predict_validation_rejects_empty_and_invalid(test_client: TestClient):
    res_empty = test_client.post("/api/predict", json={"subject": "Test", "body": "   "})
    assert res_empty.status_code == 422

    res_missing = test_client.post("/api/predict", json={"subject": "Only subject"})
    assert res_missing.status_code == 422

    res_oversized_subject = test_client.post(
        "/api/predict",
        json={"subject": "x" * 600, "body": "Valid body content"},
    )
    assert res_oversized_subject.status_code == 422


def test_predict_spam_and_ham_and_probabilities(test_client: TestClient):
    spam_payload = {
        "subject": "URGENT: Claim your FREE $1,000,000 lottery prize winner!!",
        "sender": "promo-winner@prize-claim-now.biz",
        "body": (
            "Congratulations! You have been selected as our guaranteed cash prize winner. "
            "Click here immediately http://claim-free-cash.biz/verify to claim $1,000,000 USD. "
            "Act now, limited time offer, 100% free credit card bonus!"
        ),
    }
    spam_res = test_client.post("/api/predict", json=spam_payload)
    assert spam_res.status_code == 200
    spam_data = spam_res.json()
    assert spam_data["predicted_label"] == "spam"
    assert abs((spam_data["spam_probability"] + spam_data["ham_probability"]) - 1.0) < 0.01
    assert spam_data["spam_probability"] > 0.5
    assert spam_data["confidence"] == pytest.approx(
        abs(spam_data["spam_probability"] - spam_data["ham_probability"]), abs=0.01
    )
    assert "disclaimer" in spam_data["explanation"]
    assert len(spam_data["explanation"]["suspicious_terms"]) > 0

    ham_payload = {
        "subject": "Re: Project meeting agenda for Thursday afternoon",
        "sender": "colleague@university.edu",
        "body": (
            "Hi team, could we review the architecture slides before Thursday's 2pm meeting? "
            "I updated the PostgreSQL migration notes in the shared repository and attached the minutes "
            "from last week's sprint retrospective. Let me know if the room booking works for everyone."
        ),
    }
    ham_res = test_client.post("/api/predict", json=ham_payload)
    assert ham_res.status_code == 200
    ham_data = ham_res.json()
    assert ham_data["predicted_label"] == "ham"
    assert abs((ham_data["spam_probability"] + ham_data["ham_probability"]) - 1.0) < 0.01
    assert ham_data["ham_probability"] > 0.5


def test_history_crud_filters_and_dashboard_stats(test_client: TestClient):
    # Insert 2 predictions
    r1 = test_client.post(
        "/api/predict",
        json={
            "subject": "Free viagra discount pills offer",
            "sender": "spam@deals.biz",
            "body": "Buy cheap discount medication online now click http://deals.biz/buy",
        },
    )
    r2 = test_client.post(
        "/api/predict",
        json={
            "subject": "Weekly Python user group notes",
            "sender": "organizer@pygroup.org",
            "body": "Thanks everyone for attending the Python packaging talk yesterday evening.",
        },
    )
    assert r1.status_code == 200 and r2.status_code == 200
    id1 = r1.json()["id"]
    id2 = r2.json()["id"]

    # List all history
    hist = test_client.get("/api/history?page=1&page_size=10").json()
    assert hist["total"] == 2
    assert len(hist["items"]) == 2

    # Filter by label and search
    spam_only = test_client.get("/api/history?label=spam").json()
    assert all(item["predicted_label"] == "spam" for item in spam_only["items"])

    search_res = test_client.get("/api/history?search=Python").json()
    assert search_res["total"] == 1
    assert search_res["items"][0]["id"] == id2

    # Detail endpoint
    detail = test_client.get(f"/api/history/{id1}").json()
    assert detail["id"] == id1
    assert "email_body" in detail

    # Dashboard stats
    stats = test_client.get("/api/dashboard/stats").json()
    assert stats["total_analyzed"] == 2
    assert stats["spam_detected"] + stats["ham_detected"] == 2
    assert len(stats["recent_predictions"]) == 2

    # CSV Export
    csv_res = test_client.get("/api/history/export/csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]

    # Delete single item
    del_one = test_client.delete(f"/api/history/{id1}")
    assert del_one.status_code == 200
    assert test_client.get(f"/api/history/{id1}").status_code == 404

    # Clear remaining history
    del_all = test_client.delete("/api/history")
    assert del_all.status_code == 200
    assert del_all.json()["deleted_count"] == 1
    assert test_client.get("/api/history").json()["total"] == 0


def test_health_and_model_endpoints(test_client: TestClient):
    health = test_client.get("/api/health").json()
    assert health["status"] == "ok"
    assert health["model_loaded"] is True

    info = test_client.get("/api/model/info")
    assert info.status_code == 200
    assert "algorithm" in info.json()
    assert "dataset" in info.json()

    metrics = test_client.get("/api/model/metrics")
    assert metrics.status_code == 200
    metrics_data = metrics.json()
    assert len(metrics_data["models_comparison"]) == 5
    assert "confusion_matrix" in metrics_data["selected_model"]
