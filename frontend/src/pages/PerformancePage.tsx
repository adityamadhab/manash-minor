import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award, Clock, Cpu, Database, Layers } from "lucide-react";
import { extractApiError, mailguardApi } from "../services/api";
import type { ModelMetricEntry, ModelMetricsResponse } from "../types";

export const PerformancePage: React.FC = () => {
  const [data, setData] = useState<ModelMetricsResponse | null>(null);
  const [activeCurveModelKey, setActiveCurveModelKey] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    mailguardApi
      .getModelMetrics()
      .then((res) => {
        setData(res);
        setActiveCurveModelKey(res.selected_model.key);
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="glass-panel h-32 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel h-80 animate-pulse" />
          <div className="glass-panel h-80 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="glass-panel p-8 text-center space-y-3 border-amber-500/30">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Model Evaluation Metrics Unavailable</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {error || "Run `python train.py` inside backend/ to generate real model metrics."}
          </p>
        </div>
      </div>
    );
  }

  const { metadata, selected_model, models_comparison } = data;
  const inspectedModel: ModelMetricEntry =
    models_comparison.find((m) => m.key === activeCurveModelKey) || selected_model;

  const comparisonChartData = models_comparison.map((m) => ({
    name: m.algorithm.replace("Support Vector Machine (Calibrated Linear SVM)", "Calibrated Linear SVM"),
    Accuracy: +(m.accuracy * 100).toFixed(2),
    Precision: +(m.precision * 100).toFixed(2),
    Recall: +(m.recall * 100).toFixed(2),
    "F1-Score": +(m.f1_score * 100).toFixed(2),
    "ROC-AUC": +(m.roc_auc * 100).toFixed(2),
  }));

  const cm = inspectedModel.confusion_matrix;
  const tn = cm[0]?.[0] ?? 0;
  const fp = cm[0]?.[1] ?? 0;
  const fn = cm[1]?.[0] ?? 0;
  const tp = cm[1]?.[1] ?? 0;
  const cmTotal = tn + fp + fn + tp || 1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Machine Learning Model Performance
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Authentic evaluation benchmarks generated from stratified 80/20 test evaluation and 5-fold cross-validation.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs font-medium text-indigo-500 dark:text-indigo-300">
          <Award className="w-4 h-4" />
          Winner: {selected_model.algorithm}
        </div>
      </div>

      {/* Dataset & Pipeline Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Database className="w-4 h-4 text-indigo-400" />
            Dataset Source
          </div>
          <div className="font-semibold text-sm text-slate-900 dark:text-white">{metadata.dataset.dataset_name}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {metadata.dataset.final_records.toLocaleString()} deduplicated emails ({metadata.dataset.ham_count} ham,{" "}
            {metadata.dataset.spam_count} spam)
          </div>
        </div>

        <div className="glass-panel p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Layers className="w-4 h-4 text-indigo-400" />
            Train / Test Split
          </div>
          <div className="font-semibold text-sm text-slate-900 dark:text-white">{metadata.split_ratio}</div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {metadata.train_size.toLocaleString()} train / {metadata.test_size.toLocaleString()} test
          </div>
        </div>

        <div className="glass-panel p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Cpu className="w-4 h-4 text-indigo-400" />
            TF-IDF Vectorizer
          </div>
          <div className="font-semibold text-sm text-slate-900 dark:text-white">
            {metadata.tfidf_config.vocabulary_size.toLocaleString()} Features
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Unigrams + Bigrams ({metadata.tfidf_config.ngram_range.join("-")}) · Sublinear TF
          </div>
        </div>

        <div className="glass-panel p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="w-4 h-4 text-indigo-400" />
            Training Timestamp
          </div>
          <div className="font-semibold text-sm text-slate-900 dark:text-white">
            {new Date(metadata.training_date).toLocaleDateString()}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate" title={selected_model.calibration}>
            {selected_model.calibration}
          </div>
        </div>
      </div>

      {/* Selected Model Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          { label: "Accuracy", val: selected_model.accuracy },
          { label: "Precision", val: selected_model.precision },
          { label: "Recall", val: selected_model.recall },
          { label: "F1-Score", val: selected_model.f1_score },
          { label: "ROC-AUC", val: selected_model.roc_auc },
        ].map((metric) => (
          <div key={metric.label} className="glass-panel p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</div>
            <div className="text-2xl font-bold font-mono text-indigo-500 dark:text-indigo-300 mt-1">
              {(metric.val * 100).toFixed(2)}%
            </div>
          </div>
        ))}
      </div>

      {/* Model Comparison Bar Chart */}
      <div className="glass-panel p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Algorithm Benchmark Comparison</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Held-out test set scores across all 5 trained algorithms (%)
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonChartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94A3B8" }} />
              <YAxis domain={[90, 100]} tick={{ fontSize: 11, fill: "#94A3B8" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0F172A",
                  borderColor: "rgba(255,255,255,0.1)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Accuracy" fill="#6366F1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Precision" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Recall" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="F1-Score" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="ROC-AUC" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Algorithm Selector for Confusion Matrix & Curves */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Detailed Diagnostics & Curves
        </h2>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Inspect Model:</span>
          <select
            value={inspectedModel.key}
            onChange={(e) => setActiveCurveModelKey(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/[0.1] font-medium focus:outline-none"
          >
            {models_comparison.map((m) => (
              <option key={m.key} value={m.key}>
                {m.algorithm} {m.key === selected_model.key ? "(Selected Best)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Confusion Matrix + ROC + PR Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Confusion Matrix Heatmap */}
        <div className="glass-panel p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Confusion Matrix</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{inspectedModel.algorithm}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
              <div className="text-[11px] uppercase font-semibold text-emerald-500">True Negative (Ham)</div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">{tn}</div>
              <div className="text-xs text-slate-500 font-mono">{((tn / cmTotal) * 100).toFixed(1)}%</div>
            </div>
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25">
              <div className="text-[11px] uppercase font-semibold text-rose-400">False Positive</div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">{fp}</div>
              <div className="text-xs text-slate-500 font-mono">{((fp / cmTotal) * 100).toFixed(1)}%</div>
            </div>
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25">
              <div className="text-[11px] uppercase font-semibold text-amber-400">False Negative</div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">{fn}</div>
              <div className="text-xs text-slate-500 font-mono">{((fn / cmTotal) * 100).toFixed(1)}%</div>
            </div>
            <div className="p-4 rounded-xl bg-indigo-500/15 border border-indigo-500/30">
              <div className="text-[11px] uppercase font-semibold text-indigo-400">True Positive (Spam)</div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">{tp}</div>
              <div className="text-xs text-slate-500 font-mono">{((tp / cmTotal) * 100).toFixed(1)}%</div>
            </div>
          </div>

          <div className="mt-4 text-xs text-slate-500 dark:text-slate-400 flex justify-between pt-3 border-t border-slate-200/70 dark:border-white/[0.06]">
            <span>Test Samples: {cmTotal}</span>
            <span className="font-mono">CV F1: {(inspectedModel.cv_f1_mean * 100).toFixed(2)}%</span>
          </div>
        </div>

        {/* ROC Curve */}
        <div className="glass-panel p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">ROC Curve</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            True Positive Rate vs False Positive Rate (AUC: {(inspectedModel.roc_auc * 100).toFixed(2)}%)
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={inspectedModel.roc_curve} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="x" type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                <Tooltip
                  formatter={(val: number) => val.toFixed(4)}
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    borderColor: "rgba(255,255,255,0.1)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Line type="monotone" dataKey="y" name="TPR" stroke="#6366F1" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Precision-Recall Curve */}
        <div className="glass-panel p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Precision-Recall Curve</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Precision vs Recall across probability thresholds
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={inspectedModel.pr_curve} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="x" type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                <Tooltip
                  formatter={(val: number) => val.toFixed(4)}
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    borderColor: "rgba(255,255,255,0.1)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Line type="monotone" dataKey="y" name="Precision" stroke="#10B981" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Full Metrics Comparison Table */}
      <div className="glass-panel overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Complete Benchmark Matrix</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200/80 dark:border-white/[0.08] text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Algorithm</th>
                <th className="px-4 py-3">Accuracy</th>
                <th className="px-4 py-3">Precision</th>
                <th className="px-4 py-3">Recall</th>
                <th className="px-4 py-3">F1-Score</th>
                <th className="px-4 py-3">ROC-AUC</th>
                <th className="px-4 py-3">Train Time</th>
                <th className="px-4 py-3">Latency / Email</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              {models_comparison.map((m) => (
                <tr
                  key={m.key}
                  className={
                    m.key === selected_model.key ? "bg-indigo-500/[0.07]" : "hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                  }
                >
                  <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                    {m.algorithm}
                    {m.key === selected_model.key && (
                      <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/20 text-indigo-400">
                        SELECTED
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono">{(m.accuracy * 100).toFixed(2)}%</td>
                  <td className="px-4 py-3.5 font-mono">{(m.precision * 100).toFixed(2)}%</td>
                  <td className="px-4 py-3.5 font-mono">{(m.recall * 100).toFixed(2)}%</td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-indigo-500 dark:text-indigo-300">
                    {(m.f1_score * 100).toFixed(2)}%
                  </td>
                  <td className="px-4 py-3.5 font-mono">{(m.roc_auc * 100).toFixed(2)}%</td>
                  <td className="px-4 py-3.5 font-mono">{m.training_time_sec.toFixed(2)}s</td>
                  <td className="px-4 py-3.5 font-mono">{m.prediction_time_per_email_ms.toFixed(4)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Classification Report for Inspected Model */}
      <div className="glass-panel overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Classification Report — {inspectedModel.algorithm}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200/80 dark:border-white/[0.08] text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Class / Average</th>
                <th className="px-4 py-3">Precision</th>
                <th className="px-4 py-3">Recall</th>
                <th className="px-4 py-3">F1-Score</th>
                <th className="px-4 py-3">Support</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              {["Legitimate (Ham)", "Spam", "macro avg", "weighted avg"].map((rowKey) => {
                const row = inspectedModel.classification_report[rowKey] as Record<string, number> | undefined;
                if (!row) return null;
                return (
                  <tr key={rowKey}>
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{rowKey}</td>
                    <td className="px-4 py-3 font-mono">{(row.precision * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3 font-mono">{(row.recall * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3 font-mono">{(row["f1-score"] * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3 font-mono">{row.support}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
