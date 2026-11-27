# MailGuard AI

**Intelligent Email Spam Detection Powered by Machine Learning**

MailGuard AI is an end-to-end, production-quality full-stack Machine Learning web application designed for accurate, explainable email spam detection. It parses and trains on the real **SpamAssassin Public Corpus**, compares five supervised learning algorithms with probability calibration, persists predictions in **SQLite**, and exposes a modern SaaS analytics dashboard built with **FastAPI**, **Scikit-learn**, **React**, **TypeScript**, and **Tailwind CSS**.

---

## Key Features

- **Real Email ML Pipeline**: Automated download and RFC-822 parsing of the SpamAssassin Public Corpus (`easy_ham`, `easy_ham_2`, `hard_ham`, `spam`, `spam_2` — 5,839 deduplicated emails).
- **Consistent NLP Preprocessing**: Safe HTML/script stripping, URL/email/currency/number token normalization, stopword filtering, and WordNet lemmatization shared identically between training and inference.
- **5 Benchmarked Algorithms**:
  - Logistic Regression (Selected Best — F1: **97.01%**, Accuracy: **98.20%**, ROC-AUC: **99.74%**)
  - Support Vector Machine (LinearSVC with 5-fold Platt Sigmoid Calibration)
  - Complement Naive Bayes
  - Multinomial Naive Bayes
  - Random Forest
- **Calibrated Probabilities vs Confidence**: Clearly distinguishes calibrated Spam/Ham class probabilities from the decision confidence margin (`|P(spam) - P(ham)|`).
- **Explainable AI**: Extracts top spam-indicative and legitimate-indicative TF-IDF features from model coefficients, safely highlights matching terms in plain text, and provides structural signal context with a probabilistic disclaimer.
- **Full-Stack Analytics & Exports**:
  - Live Security Dashboard with quick-scan widget, distribution donut chart, and activity timeline
  - Searchable, filterable, sortable Detection History backed by SQLite
  - Downloadable **PDF Prediction Reports** and **CSV History Export**
  - Dark & Light theme toggle

---

## Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI REST endpoints
│   │   ├── core/           # Config, logging, security & rate-limit middleware
│   │   ├── database/       # SQLAlchemy engine & session management
│   │   ├── ml/             # Dataset loader, NLP preprocessor, XAI explainer
│   │   ├── models/         # SQLAlchemy ORM models (predictions, model_info)
│   │   ├── schemas/        # Pydantic v2 request/response validation
│   │   ├── services/       # Singleton PredictorService
│   │   └── main.py         # FastAPI application entrypoint
│   ├── datasets/           # Downloaded & processed SpamAssassin corpus
│   ├── saved_models/       # Serialized joblib models, TF-IDF vectorizer & metadata
│   ├── reports/            # JSON evaluation metrics (model_metrics.json)
│   ├── tests/              # Pytest unit & integration tests
│   ├── train.py            # End-to-end dataset, training & evaluation script
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # Navbar, HighlightedText
│   │   ├── hooks/          # useTheme, useToast
│   │   ├── layouts/        # MainLayout
│   │   ├── pages/          # Landing, Dashboard, Detect, History, Performance, About
│   │   ├── services/       # Axios API client
│   │   ├── types/          # TypeScript interfaces
│   │   └── utils/          # PDF report generator, sample emails
│   └── package.json
├── docs/
│   └── ARCHITECTURE.md
├── .env.example
└── README.md
```

---

## Setup & Running Instructions

### 1. Install Backend Python Dependencies

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -c "import nltk; nltk.download('stopwords'); nltk.download('wordnet'); nltk.download('omw-1.4'); nltk.download('punkt_tab')"
```

### 2. Install Frontend Node Dependencies

```bash
cd frontend
npm install
```

### 3. Download Dataset & Train ML Models

The training script automatically downloads the SpamAssassin Public Corpus (`https://spamassassin.apache.org/old/publiccorpus/`), preprocesses emails, runs 5-fold cross-validation across all 5 classifiers, calibrates Linear SVM, selects the best model, and writes artifacts to `backend/saved_models/` and `backend/reports/model_metrics.json`:

```bash
cd backend
source .venv/bin/activate
python train.py
```

> **Offline Alternative**: If automatic download is blocked by a firewall, manually download `20030228_easy_ham.tar.bz2`, `20030228_easy_ham_2.tar.bz2`, `20030228_hard_ham.tar.bz2`, `20030228_spam.tar.bz2`, and `20050311_spam_2.tar.bz2` into `backend/datasets/spamassassin/` and re-run `python train.py`.

### 4. Start the FastAPI Backend

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive Swagger API docs are available at `http://localhost:8000/docs`.

### 5. Start the React Frontend

In a second terminal:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Tests

### Backend Unit & API Integration Tests

```bash
cd backend
.venv/bin/pytest -v tests/test_mailguard.py
```

### Frontend Production Build Check

```bash
cd frontend
npm run build
```

---

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Backend, database, and ML model readiness status |
| `POST` | `/api/predict` | Analyze email subject, sender, and body; persist result |
| `GET` | `/api/history` | Paginated, searchable, filterable prediction history |
| `GET` | `/api/history/{id}` | Full prediction record including body & explanation |
| `DELETE` | `/api/history/{id}` | Delete a single prediction record |
| `DELETE` | `/api/history` | Clear all prediction history |
| `GET` | `/api/history/export/csv` | Download prediction history as CSV |
| `GET` | `/api/dashboard/stats` | Aggregated counts, distribution, activity timeline & recent items |
| `GET` | `/api/model/info` | Active model metadata, dataset stats & TF-IDF config |
| `GET` | `/api/model/metrics` | Full 5-model benchmark metrics, confusion matrices, ROC & PR curves |
