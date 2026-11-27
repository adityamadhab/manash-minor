import React from "react";
import { BookOpen, CheckCircle2, Cpu, Database, GitBranch, Layers, Shield, Sparkles } from "lucide-react";

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-xs font-medium text-indigo-500 dark:text-indigo-300">
          <BookOpen className="w-3.5 h-3.5" />
          MCA Academic Major Project Documentation
        </div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">About MailGuard AI</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Intelligent Email Spam Detection System combining Natural Language Processing, Calibrated Supervised Learning,
          Explainable AI, and Full-Stack Web Engineering.
        </p>
      </div>

      {/* Overview & Problem Statement */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Project Overview</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            MailGuard AI is an end-to-end spam classification platform built on a genuine email corpus (SpamAssassin
            Public Corpus). Users can submit email subjects, senders, and bodies through a modern SaaS web interface to
            receive calibrated spam/ham probabilities, decision confidence margins, and transparent TF-IDF feature
            attributions persisted in SQLite.
          </p>
        </div>

        <div className="glass-panel p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Problem Statement</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Unsolicited bulk email, credential phishing, and financial scams evolve continuously to evade static keyword
            blacklists. Rule-only filters suffer from brittle maintenance and high false-positive rates, while opaque
            black-box detectors fail to explain why a message was flagged.
          </p>
        </div>
      </div>

      {/* Objectives */}
      <div className="glass-panel p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Core Objectives</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700 dark:text-slate-300">
          {[
            "Build a unified NLP preprocessing pipeline consistent across training and real-time inference.",
            "Train, tune, and compare five supervised ML classifiers using stratified CV and TF-IDF n-grams.",
            "Calibrate model outputs so probabilities are statistically meaningful rather than raw decision margins.",
            "Deliver Explainable AI token attribution and safe plain-text keyword highlighting.",
            "Provide a responsive analytics dashboard, searchable SQLite audit history, CSV export, and PDF reports.",
            "Enforce input sanitization, request size limits, rate limiting, and zero execution of untrusted HTML.",
          ].map((obj) => (
            <div key={obj} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{obj}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Existing vs Proposed System */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel p-6 space-y-3 border-rose-500/20">
          <h3 className="text-base font-semibold text-rose-500">Existing Rule-Based / Legacy Systems</h3>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc list-inside">
            <li>Manual regular-expression blacklists easily bypassed by obfuscation.</li>
            <li>No calibrated probability estimation or separation from decision confidence.</li>
            <li>Lack of explainability for why legitimate emails get misclassified.</li>
            <li>Often trained on short SMS datasets rather than multi-part RFC-822 emails.</li>
          </ul>
        </div>
        <div className="glass-panel p-6 space-y-3 border-emerald-500/20">
          <h3 className="text-base font-semibold text-emerald-500">Proposed MailGuard AI System</h3>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc list-inside">
            <li>Data-driven TF-IDF unigram + bigram statistical modeling on real RFC-822 emails.</li>
            <li>Automated benchmark selection across 5 algorithms with Platt-calibrated probabilities.</li>
            <li>Per-prediction Explainable AI highlighting influential terms and structural signals.</li>
            <li>Full-stack FastAPI + SQLite + React dashboard with audit exports and automated tests.</li>
          </ul>
        </div>
      </div>

      {/* Technologies Used */}
      <div className="glass-panel p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Technology Stack</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-1.5">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Frontend</div>
            <p className="text-slate-500 dark:text-slate-400">
              React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide Icons, Axios, jsPDF
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-1.5">
            <Layers className="w-4 h-4 text-indigo-400" />
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Backend API</div>
            <p className="text-slate-500 dark:text-slate-400">
              Python 3.13, FastAPI, Pydantic v2, Uvicorn, BeautifulSoup4, Pytest
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-1.5">
            <Cpu className="w-4 h-4 text-indigo-400" />
            <div className="font-semibold text-sm text-slate-900 dark:text-white">ML & NLP</div>
            <p className="text-slate-500 dark:text-slate-400">
              Scikit-learn, NLTK (Stopwords & WordNet Lemmatizer), Pandas, NumPy, Joblib
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-1.5">
            <Database className="w-4 h-4 text-indigo-400" />
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Database & Security</div>
            <p className="text-slate-500 dark:text-slate-400">
              SQLite, SQLAlchemy ORM, Parameterized Queries, CORS, Rate Limiting, Size Caps
            </p>
          </div>
        </div>
      </div>

      {/* ML Workflow & Future Scope */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel p-6 space-y-3">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Machine Learning Workflow</h3>
          </div>
          <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
            <li>Automated ingestion & RFC-822 parsing of SpamAssassin Public Corpus</li>
            <li>Deduplication, missing-value filtering, HTML stripping & token normalization</li>
            <li>Stratified 80/20 split & 20,000-feature TF-IDF (unigrams + bigrams)</li>
            <li>5-fold CV hyperparameter tuning across 5 models + SVM Platt calibration</li>
            <li>Artifact serialization (`best_model.joblib`, `tfidf_vectorizer.joblib`) & JSON reports</li>
          </ol>
        </div>

        <div className="glass-panel p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-indigo-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Future Scope</h3>
          </div>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc list-inside">
            <li>IMAP/Gmail OAuth inbox integration for automated real-time folder triage.</li>
            <li>Transformer embeddings (DistilBERT / DeBERTa) for semantic phishing detection.</li>
            <li>SPF, DKIM, and DMARC header authentication scoring alongside body NLP.</li>
            <li>User feedback loop for continuous active-learning model retraining.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
