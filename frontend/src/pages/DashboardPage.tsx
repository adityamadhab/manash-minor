import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowRight,
  Cpu,
  Info,
  MailCheck,
  MailWarning,
  Percent,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { extractApiError, mailguardApi } from "../services/api";
import { useToast } from "../hooks/useToast";
import type { DashboardStatsResponse, PredictResponse } from "../types";

const PIE_COLORS = ["#F43F5E", "#10B981"];

export const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [quickSubject, setQuickSubject] = useState("");
  const [quickBody, setQuickBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [quickResult, setQuickResult] = useState<PredictResponse | null>(null);
  const { showToast } = useToast();

  const fetchStats = useCallback(async () => {
    try {
      const data = await mailguardApi.getDashboardStats();
      setStats(data);
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleQuickAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickBody.trim()) {
      showToast("Please enter email text for quick analysis.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await mailguardApi.predictEmail({
        subject: quickSubject,
        body: quickBody,
      });
      setQuickResult(res);
      showToast(
        res.predicted_label === "spam" ? "Spam detected and logged." : "Classified as legitimate email.",
        res.predicted_label === "spam" ? "info" : "success"
      );
      await fetchStats();
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-panel h-28 animate-pulse bg-slate-200/50 dark:bg-white/[0.04]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="glass-panel lg:col-span-2 h-80 animate-pulse" />
          <div className="glass-panel h-80 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Security Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time telemetry from SQLite prediction logs and the active ML engine.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchStats}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <Link
            to="/detect"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-md shadow-indigo-600/20 transition-colors"
          >
            Full Inspector <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Emails Analyzed",
            value: stats?.total_analyzed ?? 0,
            icon: Activity,
            accent: "text-indigo-500 bg-indigo-500/10 border-indigo-500/20",
          },
          {
            label: "Spam Emails Detected",
            value: stats?.spam_detected ?? 0,
            icon: MailWarning,
            accent: "text-rose-500 bg-rose-500/10 border-rose-500/20",
          },
          {
            label: "Legitimate Emails",
            value: stats?.ham_detected ?? 0,
            icon: MailCheck,
            accent: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
          },
          {
            label: "Spam Detection Rate",
            value: `${(stats?.spam_percentage ?? 0).toFixed(1)}%`,
            icon: Percent,
            accent: "text-amber-500 bg-amber-500/10 border-amber-500/20",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-panel p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
                <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1.5">{card.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${card.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Detection Activity Timeline */}
        <div className="glass-panel p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Detection Activity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Daily spam vs legitimate email volume</p>
            </div>
          </div>

          {stats && stats.activity_timeline.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.activity_timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spamGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="hamGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      borderColor: "rgba(255,255,255,0.1)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Area type="monotone" dataKey="spam" name="Spam" stroke="#F43F5E" fill="url(#spamGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="ham" name="Legitimate" stroke="#10B981" fill="url(#hamGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-sm text-slate-500 dark:text-slate-400">
              <Activity className="w-8 h-8 mb-2 opacity-40" />
              No detection activity logged yet. Analyze an email using the Quick Analysis panel or Detect page.
            </div>
          )}
        </div>

        {/* Spam vs Ham Distribution */}
        <div className="glass-panel p-6 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Spam vs Ham Distribution</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Cumulative classification split</p>

          {stats && stats.total_analyzed > 0 ? (
            <div className="flex-1 flex flex-col justify-between">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.distribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={4}
                    >
                      {stats.distribution.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0F172A",
                        borderColor: "rgba(255,255,255,0.1)",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-3">
                  <div className="text-xs text-rose-500 font-medium">Spam</div>
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {stats.spam_percentage.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3">
                  <div className="text-xs text-emerald-500 font-medium">Legitimate</div>
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {stats.ham_percentage.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 text-center">
              Analyze emails to populate distribution metrics.
            </div>
          )}
        </div>
      </div>

      {/* Quick Analysis + Active Model + Recent Predictions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Analysis Widget */}
        <div className="glass-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quick Email Analysis</h2>
            <Link to="/detect" className="text-xs text-indigo-500 hover:underline">
              Advanced view
            </Link>
          </div>
          <form onSubmit={handleQuickAnalyze} className="space-y-3">
            <input
              type="text"
              value={quickSubject}
              onChange={(e) => setQuickSubject(e.target.value)}
              placeholder="Email subject (optional)"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
            <textarea
              rows={4}
              value={quickBody}
              onChange={(e) => setQuickBody(e.target.value)}
              placeholder="Paste email body here to scan immediately..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Scanning..." : "Scan Now"}
            </button>
          </form>

          {quickResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                quickResult.predicted_label === "spam"
                  ? "bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-200"
                  : "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-200"
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                {quickResult.predicted_label === "spam" ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                {quickResult.predicted_label === "spam" ? "SPAM DETECTED" : "LEGITIMATE EMAIL"}
              </div>
              <div className="font-mono">
                Spam Prob: {(quickResult.spam_probability * 100).toFixed(1)}% · Confidence:{" "}
                {(quickResult.confidence * 100).toFixed(1)}%
              </div>
            </div>
          )}
        </div>

        {/* Recent Prediction History + Active Model Info */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-indigo-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Active ML Model</h2>
                <span
                  title="Selected automatically during training based on highest test F1-score with probability calibration."
                  className="text-slate-400 cursor-help"
                >
                  <Info className="w-3.5 h-3.5" />
                </span>
              </div>
              <Link to="/performance" className="text-xs text-indigo-500 hover:underline">
                View benchmarks
              </Link>
            </div>
            {stats?.active_model ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                  <div className="text-slate-500 dark:text-slate-400">Algorithm</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-1 truncate">
                    {stats.active_model.algorithm}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                  <div className="text-slate-500 dark:text-slate-400">Accuracy / F1</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                    {(stats.active_model.accuracy * 100).toFixed(2)}% / {(stats.active_model.f1_score * 100).toFixed(2)}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                  <div className="text-slate-500 dark:text-slate-400">ROC-AUC</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                    {(stats.active_model.roc_auc * 100).toFixed(2)}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                  <div className="text-slate-500 dark:text-slate-400">Training Corpus</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-1 truncate">
                    {stats.active_model.dataset_size.toLocaleString()} emails
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-amber-500">Model not loaded. Run `python train.py` inside backend/.</p>
            )}
          </div>

          <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Recent Predictions</h2>
              <Link to="/history" className="text-xs text-indigo-500 hover:underline">
                View all history
              </Link>
            </div>
            {stats && stats.recent_predictions.length > 0 ? (
              <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                {stats.recent_predictions.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white truncate">{item.subject || "(No Subject)"}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.sender || "No sender"} · {new Date(item.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {(item.spam_probability * 100).toFixed(1)}% spam
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          item.predicted_label === "spam"
                            ? "bg-rose-500/15 text-rose-500 border border-rose-500/25"
                            : "bg-emerald-500/15 text-emerald-500 border border-emerald-500/25"
                        }`}
                      >
                        {item.predicted_label === "spam" ? "SPAM" : "HAM"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                No recent email inspections yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
