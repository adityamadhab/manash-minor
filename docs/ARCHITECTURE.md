# MailGuard AI — System Architecture & ML Methodology

## 1. System Architecture

MailGuard AI separates presentation, REST orchestration, persistence, and Machine Learning inference into modular layers:

1. **Presentation Layer (`frontend/`)**: React 18 + TypeScript + Vite SPA styled with Tailwind CSS, Framer Motion transitions, and Recharts visualizations. Communicates with FastAPI via Axios (`/api/*` proxied in development).
2. **API & Security Layer (`backend/app/api/`, `backend/app/core/`)**: FastAPI application with Pydantic v2 validation, request payload size caps (`256 KB`), sliding-window in-memory rate limiting on `POST /api/predict`, restricted CORS, and HTML sanitization via BeautifulSoup.
3. **ML Inference & Explainability (`backend/app/ml/`, `backend/app/services/`)**: `PredictorService` loads serialized `best_model.joblib`, `tfidf_vectorizer.joblib`, and `model_metadata.json` into memory at startup. Every inference passes through the exact `EmailPreprocessor` used during `train.py`.
4. **Persistence Layer (`backend/app/database/`, `backend/app/models/`)**: SQLAlchemy ORM backed by SQLite (`predictions` and `model_info` tables) using parameterized queries.

## 2. Dataset & Model Selection Methodology

- **Corpus**: SpamAssassin Public Corpus (2003–2005), comprising `easy_ham`, `easy_ham_2`, `hard_ham`, `spam`, and `spam_2`.
- **Cleaning**: 5 empty records and 202 duplicate cleaned emails were removed, yielding **5,839** unique emails (**4,090** ham, **1,749** spam).
- **Split**: Stratified 80/20 split (`4,671` training, `1,168` testing, `random_state=42`).
- **Feature Extraction**: `TfidfVectorizer(ngram_range=(1, 2), max_features=20000, min_df=2, max_df=0.95, sublinear_tf=True)`.
- **Calibration**: `LinearSVC` is wrapped in `CalibratedClassifierCV(method="sigmoid", cv=5)` so every compared algorithm exposes genuine probability estimates (`predict_proba`).
- **Selection Criterion**: Models are ranked by held-out test F1-score (with ROC-AUC and Accuracy as tie-breakers). On the SpamAssassin split, **Logistic Regression** achieved the highest F1-score (**0.9701**), Accuracy (**0.9820**), and ROC-AUC (**0.9974**).
