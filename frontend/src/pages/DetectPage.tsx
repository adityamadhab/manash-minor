import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Eraser,
  FileText,
  HelpCircle,
  Loader2,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { HighlightedText } from "../components/HighlightedText";
import { useToast } from "../hooks/useToast";
import { extractApiError, mailguardApi } from "../services/api";
import type { PredictResponse } from "../types";
import { downloadPredictionPdf } from "../utils/exportPdf";
import { SAMPLE_HAM_EMAIL, SAMPLE_SPAM_EMAIL } from "../utils/sampleEmails";

export const DetectPage: React.FC = () => {
  const [subject, setSubject] = useState("");
  const [sender, setSender] = useState("");
  const [body, setBody] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [analyzedBodySnapshot, setAnalyzedBodySnapshot] = useState("");
  const { showToast } = useToast();

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) {
      showToast("Please enter email body content before analyzing.", "error");
      return;
    }

    setAnalyzing(true);
    setResult(null);

    try {
      const data = await mailguardApi.predictEmail({
        subject: subject.trim(),
        sender: sender.trim() || undefined,
        body: body.trim(),
      });
      setResult(data);
      setAnalyzedBodySnapshot(body.trim());
      showToast(
        data.predicted_label === "spam"
          ? "Analysis complete: Spam indicators detected."
          : "Analysis complete: Email classified as legitimate.",
        data.predicted_label === "spam" ? "info" : "success"
      );
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleClear = () => {
    setSubject("");
    setSender("");
    setBody("");
    setResult(null);
    setAnalyzedBodySnapshot("");
  };

  const loadSampleSpam = () => {
    setSubject(SAMPLE_SPAM_EMAIL.subject);
    setSender(SAMPLE_SPAM_EMAIL.sender);
    setBody(SAMPLE_SPAM_EMAIL.body);
    setResult(null);
  };

  const loadSampleHam = () => {
    setSubject(SAMPLE_HAM_EMAIL.subject);
    setSender(SAMPLE_HAM_EMAIL.sender);
    setBody(SAMPLE_HAM_EMAIL.body);
    setResult(null);
  };

  const isSpam = result?.predicted_label === "spam";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Email Threat Inspector</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Paste any email below to evaluate spam probability, confidence margin, and TF-IDF feature explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadSampleSpam}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/25 text-xs font-medium transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Sample Spam Email
          </button>
          <button
            type="button"
            onClick={loadSampleHam}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 text-xs font-medium transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Sample Legitimate Email
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Email Input Form */}
        <form onSubmit={handleAnalyze} className="glass-panel p-6 lg:col-span-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-indigo-400" />
              Email Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={500}
              placeholder="e.g. URGENT: Claim your reward or Re: Project sprint notes"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-indigo-400" />
              Sender Email (Optional)
            </label>
            <input
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              maxLength={320}
              placeholder="e.g. sender@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-indigo-400" />
                Email Body <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] font-mono text-slate-400">{body.length.toLocaleString()} chars</span>
            </div>
            <textarea
              rows={12}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Paste the complete email message content here. Submitted HTML is safely sanitized without executing scripts or opening links..."
              className="w-full px-3.5 py-3 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-y"
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={analyzing}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-60 text-white font-medium text-sm shadow-lg shadow-indigo-600/25 transition-all"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running NLP & ML Pipeline...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Analyze Email
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] text-sm font-medium transition-colors"
            >
              <Eraser className="w-4 h-4" />
              Clear
            </button>
          </div>
        </form>

        {/* Analysis Result Panel */}
        <div className="lg:col-span-6 space-y-5">
          <AnimatePresence mode="wait">
            {analyzing && (
              <motion.div
                key="loading"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="glass-panel p-10 flex flex-col items-center justify-center text-center space-y-4"
              >
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center">
                  <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Analyzing Email Content</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Sanitizing HTML · Lemmatizing tokens · Scoring 20,000 TF-IDF features · Explaining contributors
                  </p>
                </div>
              </motion.div>
            )}

            {!analyzing && !result && (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass-panel p-10 flex flex-col items-center justify-center text-center space-y-3 min-h-[340px]"
              >
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center text-slate-400">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Ready for Classification</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                  Submit an email or load a sample template on the left to inspect calibrated spam/ham probabilities and
                  Explainable AI token weights.
                </p>
              </motion.div>
            )}

            {!analyzing && result && (
              <motion.div
                key={`result-${result.id}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="space-y-5"
              >
                {/* Verdict Card */}
                <div
                  className={`glass-panel p-6 border-2 ${
                    isSpam
                      ? "border-rose-500/40 bg-gradient-to-br from-rose-500/10 via-orange-500/5 to-transparent"
                      : "border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                          isSpam ? "bg-rose-500/20 text-rose-400" : "bg-emerald-500/20 text-emerald-400"
                        }`}
                      >
                        {isSpam ? <ShieldAlert className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
                      </div>
                      <div>
                        <span
                          className={`inline-block text-[11px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full ${
                            isSpam
                              ? "bg-rose-500/20 text-rose-500 dark:text-rose-300"
                              : "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                          }`}
                        >
                          {isSpam ? "SPAM DETECTED" : "LEGITIMATE EMAIL"}
                        </span>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                          {result.subject || "(No Subject)"}
                        </h2>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{new Date(result.created_at).toLocaleString()}</span>
                          <span>·</span>
                          <span className="font-mono">ID #{result.id}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => downloadPredictionPdf(result)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white/70 dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] text-xs font-medium transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF
                    </button>
                  </div>

                  {/* Calibrated Probabilities & Confidence */}
                  <div className="mt-6 space-y-3.5">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-rose-500 dark:text-rose-300">Calibrated Spam Probability</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {(result.spam_probability * 100).toFixed(2)}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${result.spam_probability * 100}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full rounded-full bg-gradient-to-r from-orange-500 to-rose-500"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-emerald-600 dark:text-emerald-300">
                          Calibrated Legitimate (Ham) Probability
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {(result.ham_probability * 100).toFixed(2)}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${result.ham_probability * 100}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between rounded-xl bg-slate-100/80 dark:bg-black/25 px-4 py-3 border border-slate-200/70 dark:border-white/[0.06]">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <span>Model Confidence Score (Decision Margin)</span>
                        <span title={result.confidence_definition} className="cursor-help text-indigo-400">
                          <HelpCircle className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-indigo-500 dark:text-indigo-300">
                        {(result.confidence * 100).toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Explainable AI Card */}
                <div className="glass-panel p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Explainable AI — Model Feature Attribution
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {result.explanation.summary}
                  </p>

                  {result.explanation.suspicious_terms.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-rose-500 dark:text-rose-300 mb-2">
                        Spam-Indicative TF-IDF Features
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {result.explanation.suspicious_terms.map((t) => (
                          <span
                            key={t.term}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs font-mono text-rose-600 dark:text-rose-300"
                          >
                            {t.term}
                            <span className="opacity-75">+{t.contribution.toFixed(3)}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.explanation.legitimate_terms.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-emerald-600 dark:text-emerald-300 mb-2">
                        Legitimate-Indicative TF-IDF Features
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {result.explanation.legitimate_terms.map((t) => (
                          <span
                            key={t.term}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs font-mono text-emerald-600 dark:text-emerald-300"
                          >
                            {t.term}
                            <span className="opacity-75">{t.contribution.toFixed(3)}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.explanation.patterns_detected.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Structural Signals Observed
                      </div>
                      <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        {result.explanation.patterns_detected.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                      Highlighted Email Text Preview (Safe Plain-Text Rendering)
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-100/70 dark:bg-black/25 border border-slate-200/70 dark:border-white/[0.06] max-h-48 overflow-y-auto">
                      <HighlightedText
                        text={analyzedBodySnapshot}
                        suspiciousTerms={result.explanation.suspicious_terms}
                        legitimateTerms={result.explanation.legitimate_terms}
                      />
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{result.explanation.disclaimer}</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
