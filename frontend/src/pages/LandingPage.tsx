import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Database,
  FileSearch,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { mailguardApi } from "../services/api";
import type { ModelMetricsResponse } from "../types";

export const LandingPage: React.FC = () => {
  const [metrics, setMetrics] = useState<ModelMetricsResponse | null>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  useEffect(() => {
    mailguardApi
      .getModelMetrics()
      .then((res) => setMetrics(res))
      .catch(() => setMetrics(null))
      .finally(() => setLoadingMetrics(false));
  }, []);

  const selected = metrics?.selected_model;
  const dataset = metrics?.metadata.dataset;

  return (
    <div className="relative overflow-hidden">
      {/* Subtle top glow */}
      <div className="pointer-events-none absolute inset-x-0 -top-40 h-[420px] bg-gradient-to-b from-indigo-600/20 via-violet-600/10 to-transparent blur-3xl" />

      {/* Hero Section */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-3xl mx-auto text-center"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-600 dark:text-indigo-300 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Intelligent Email Spam Detection Powered by Machine Learning
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1]">
            Protect Your Inbox with{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-blue-400 bg-clip-text text-transparent">
              Intelligent AI
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl mx-auto">
            MailGuard AI analyzes email subject lines and bodies using an end-to-end NLP pipeline, TF-IDF vectorization,
            and probability-calibrated supervised classifiers trained on real-world email corpora—delivering transparent,
            explainable threat verdicts in milliseconds.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/detect"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-medium text-sm shadow-lg shadow-indigo-600/25 transition-all"
            >
              Get Started
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/performance"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 dark:border-white/[0.12] bg-white/70 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-800 dark:text-slate-200 font-medium text-sm transition-all"
            >
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              Explore Model Benchmarks
            </Link>
          </div>
        </motion.div>

        {/* Live Evaluation Metrics Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
          className="mt-14 glass-panel p-6 shadow-xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">
                Verified Evaluation Telemetry
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {selected && dataset
                  ? `Selected Model: ${selected.algorithm} · Dataset: ${dataset.dataset_name} (${dataset.final_records.toLocaleString()} emails)`
                  : loadingMetrics
                  ? "Fetching live model metrics from backend..."
                  : "Train the ML pipeline (`python train.py`) to view live model metrics."}
              </p>
            </div>
            {selected && (
              <Link
                to="/performance"
                className="text-xs font-medium text-indigo-500 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                Full evaluation report <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {selected ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {[
                { label: "Test Accuracy", value: `${(selected.accuracy * 100).toFixed(2)}%` },
                { label: "Precision", value: `${(selected.precision * 100).toFixed(2)}%` },
                { label: "Recall", value: `${(selected.recall * 100).toFixed(2)}%` },
                { label: "F1-Score", value: `${(selected.f1_score * 100).toFixed(2)}%` },
                { label: "ROC-AUC", value: `${(selected.roc_auc * 100).toFixed(2)}%` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] p-4"
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">{stat.value}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {loadingMetrics ? "Loading verified test metrics..." : "Metrics unavailable until backend training completes."}
            </div>
          )}
        </motion.div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-slate-200/70 dark:border-white/[0.06]">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">How MailGuard AI Works</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            Every submitted email flows through a deterministic, security-hardened NLP and Machine Learning pipeline.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          {[
            {
              step: "01",
              title: "Safe Ingestion & Sanitization",
              desc: "Strips HTML tags, scripts, and control characters while normalizing URLs, emails, and currency tokens without executing external links.",
              icon: Lock,
            },
            {
              step: "02",
              title: "NLP Normalization & TF-IDF",
              desc: "Tokenizes text, filters stopwords, applies WordNet lemmatization, and projects unigrams/bigrams into a 20,000-feature TF-IDF space.",
              icon: FileSearch,
            },
            {
              step: "03",
              title: "Calibrated Classification",
              desc: "Computes calibrated spam and legitimate probabilities plus a separate decision confidence margin using the winning trained model.",
              icon: BrainCircuit,
            },
            {
              step: "04",
              title: "Explainable AI & Persistence",
              desc: "Extracts influential TF-IDF terms, highlights suspicious tokens safely, stores audit history in SQLite, and exports PDF/CSV reports.",
              icon: Database,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="glass-panel p-6 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs text-slate-400">{item.step}</span>
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-white text-base">{item.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Key Features & ML Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-slate-200/70 dark:border-white/[0.06]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="glass-panel p-7 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">
              <Cpu className="w-4 h-4" />
              Machine Learning Architecture
            </div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              Five Benchmarked Classifiers, Zero Guesswork
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Rather than hardcoding heuristic rules or picking an algorithm blindly, MailGuard AI trains, cross-validates,
              and benchmarks five supervised models on a stratified 80/20 split of the SpamAssassin Public Corpus.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {[
                "Multinomial Naive Bayes (Laplace-smoothed generative baseline)",
                "Complement Naive Bayes (skewed class-imbalance resilient)",
                "Logistic Regression (L2-regularized balanced linear probabilities)",
                "Linear SVM with Platt Sigmoid Calibration (CalibratedClassifierCV)",
                "Random Forest Classifier (balanced ensemble decision trees)",
              ].map((algo) => (
                <li key={algo} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{algo}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                icon: ShieldCheck,
                title: "Calibrated Probabilities",
                desc: "Distinguishes calibrated Spam/Ham probabilities from decision confidence margin—never exposing raw uncalibrated SVM scores.",
              },
              {
                icon: Sparkles,
                title: "Explainable Token Insights",
                desc: "Shows the exact TF-IDF unigrams and bigrams driving each verdict alongside structural indicators and probabilistic caveats.",
              },
              {
                icon: ShieldAlert,
                title: "Untrusted Content Isolation",
                desc: "Treats submitted HTML emails strictly as untrusted text—no external URL fetching, script execution, or attachment execution.",
              },
              {
                icon: Database,
                title: "Live Audit & Exports",
                desc: "Persists every inspection in SQLite with real-time dashboard analytics, search/filtering, CSV exports, and PDF reports.",
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="glass-panel p-5 space-y-2.5">
                  <Icon className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
                  <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{feat.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
