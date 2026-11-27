import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { HighlightedText } from "../components/HighlightedText";
import { useToast } from "../hooks/useToast";
import { extractApiError, mailguardApi } from "../services/api";
import type { HistoryDetail, HistoryItem } from "../types";
import { downloadPredictionPdf } from "../utils/exportPdf";

export const HistoryPage: React.FC = () => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [labelFilter, setLabelFilter] = useState<"all" | "spam" | "ham">("all");
  const [search, setSearch] = useState("");
  const [sortOption, setSortOption] = useState<"date_desc" | "date_asc" | "prob_desc" | "prob_asc">("date_desc");
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState<HistoryDetail | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const { showToast } = useToast();

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    const sortMap = {
      date_desc: { sort_by: "created_at" as const, sort_order: "desc" as const },
      date_asc: { sort_by: "created_at" as const, sort_order: "asc" as const },
      prob_desc: { sort_by: "spam_probability" as const, sort_order: "desc" as const },
      prob_asc: { sort_by: "spam_probability" as const, sort_order: "asc" as const },
    };
    const { sort_by, sort_order } = sortMap[sortOption];

    try {
      const res = await mailguardApi.getHistory({
        page,
        page_size: 10,
        label: labelFilter,
        search: search.trim() || undefined,
        sort_by,
        sort_order,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setLoading(false);
    }
  }, [page, labelFilter, search, sortOption, showToast]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleViewDetail = async (id: number) => {
    try {
      const detail = await mailguardApi.getHistoryDetail(id);
      setSelectedDetail(detail);
    } catch (err) {
      showToast(extractApiError(err), "error");
    }
  };

  const handleDeleteOne = async (id: number) => {
    try {
      await mailguardApi.deleteHistoryItem(id);
      showToast(`Deleted record #${id}.`, "success");
      if (selectedDetail?.id === id) setSelectedDetail(null);
      fetchHistory();
    } catch (err) {
      showToast(extractApiError(err), "error");
    }
  };

  const handleClearAll = async () => {
    try {
      const res = await mailguardApi.clearHistory();
      showToast(res.message, "success");
      setConfirmClearOpen(false);
      setPage(1);
      fetchHistory();
    } catch (err) {
      showToast(extractApiError(err), "error");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Detection History</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, inspect, and export email predictions stored in SQLite.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={mailguardApi.getCsvExportUrl()}
            download
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            Export CSV
          </a>
          <button
            type="button"
            disabled={total === 0}
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 text-rose-600 dark:text-rose-300 border border-rose-500/25 text-xs font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Clear History
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="glass-panel p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by subject, sender, or body keywords..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-white/[0.04] p-1 border border-slate-200 dark:border-white/[0.08]">
            {(["all", "spam", "ham"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setPage(1);
                  setLabelFilter(tab);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  labelFilter === tab
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab === "all" ? "All" : tab === "spam" ? "Spam" : "Legitimate"}
              </button>
            ))}
          </div>

          <select
            value={sortOption}
            onChange={(e) => {
              setPage(1);
              setSortOption(e.target.value as typeof sortOption);
            }}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-white/[0.08] text-xs font-medium focus:outline-none"
          >
            <option value="date_desc">Sort: Newest First</option>
            <option value="date_asc">Sort: Oldest First</option>
            <option value="prob_desc">Sort: Highest Spam Prob</option>
            <option value="prob_asc">Sort: Lowest Spam Prob</option>
          </select>
        </div>
      </div>

      {/* History Table */}
      <div className="glass-panel overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-200/50 dark:bg-white/[0.04] animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-base font-semibold text-slate-900 dark:text-white">No prediction records found</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Try adjusting your search or filter, or analyze an email on the Detect page.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200/80 dark:border-white/[0.08] text-xs uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Subject & Sender</th>
                  <th className="px-5 py-3.5 font-medium">Prediction</th>
                  <th className="px-5 py-3.5 font-medium">Spam Prob</th>
                  <th className="px-5 py-3.5 font-medium">Confidence</th>
                  <th className="px-5 py-3.5 font-medium">Analyzed At</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-3.5 max-w-xs">
                      <div className="font-medium text-slate-900 dark:text-white truncate">
                        {item.subject || "(No Subject)"}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.sender || "No sender provided"}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          item.predicted_label === "spam"
                            ? "bg-rose-500/15 text-rose-500 border border-rose-500/25"
                            : "bg-emerald-500/15 text-emerald-500 border border-emerald-500/25"
                        }`}
                      >
                        {item.predicted_label === "spam" ? (
                          <ShieldAlert className="w-3 h-3" />
                        ) : (
                          <ShieldCheck className="w-3 h-3" />
                        )}
                        {item.predicted_label === "spam" ? "SPAM" : "HAM"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">{(item.spam_probability * 100).toFixed(2)}%</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-indigo-500 dark:text-indigo-300">
                      {(item.confidence * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleViewDetail(item.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOne(item.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete Record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > 0 && (
          <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Showing page {page} of {totalPages} ({total} total records)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span
                  className={`inline-block text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                    selectedDetail.predicted_label === "spam"
                      ? "bg-rose-500/20 text-rose-400"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {selectedDetail.predicted_label === "spam" ? "SPAM DETECTED" : "LEGITIMATE EMAIL"}
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {selectedDetail.subject || "(No Subject)"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  From: {selectedDetail.sender || "Not provided"} · {new Date(selectedDetail.created_at).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <div className="text-rose-400">Spam Prob</div>
                <div className="font-mono font-bold text-base text-slate-900 dark:text-white mt-0.5">
                  {(selectedDetail.spam_probability * 100).toFixed(2)}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <div className="text-emerald-400">Ham Prob</div>
                <div className="font-mono font-bold text-base text-slate-900 dark:text-white mt-0.5">
                  {(selectedDetail.ham_probability * 100).toFixed(2)}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                <div className="text-indigo-400">Confidence</div>
                <div className="font-mono font-bold text-base text-slate-900 dark:text-white mt-0.5">
                  {(selectedDetail.confidence * 100).toFixed(2)}%
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Explanation</div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{selectedDetail.explanation.summary}</p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Analyzed Email Body</div>
              <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/[0.08] max-h-56 overflow-y-auto">
                <HighlightedText
                  text={selectedDetail.email_body}
                  suspiciousTerms={selectedDetail.explanation.suspicious_terms}
                  legitimateTerms={selectedDetail.explanation.legitimate_terms}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => downloadPredictionPdf(selectedDetail)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Confirmation Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-500">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Clear All Detection History?</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              This will permanently delete all {total} saved email prediction record(s) from the SQLite database. This
              action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium"
              >
                Yes, Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
