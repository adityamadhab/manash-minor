import { jsPDF } from "jspdf";
import type { ExplanationPayload } from "../types";

interface ReportInput {
  id: number;
  subject: string;
  sender: string | null;
  predicted_label: "spam" | "ham";
  spam_probability: number;
  ham_probability: number;
  confidence: number;
  explanation: ExplanationPayload;
  created_at: string;
}

export function downloadPredictionPdf(record: ReportInput): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  const maxWidth = 500;
  let y = 52;

  const addWrappedText = (text: string, fontSize = 10, color: [number, number, number] = [51, 65, 85]) => {
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, maxWidth);
    for (const line of lines) {
      if (y > 770) {
        doc.addPage();
        y = 52;
      }
      doc.text(line, margin, y);
      y += fontSize * 1.45;
    }
  };

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 86, "F");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("MailGuard AI — Email Analysis Report", margin, 42);
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(`Prediction ID #${record.id}  |  Generated: ${new Date(record.created_at).toLocaleString()}`, margin, 64);

  y = 114;

  // Classification Banner
  const isSpam = record.predicted_label === "spam";
  doc.setFillColor(isSpam ? 254 : 236, isSpam ? 226 : 253, isSpam ? 226 : 245);
  doc.roundedRect(margin, y, maxWidth, 42, 6, 6, "F");
  doc.setFontSize(13);
  doc.setTextColor(isSpam ? 185 : 4, isSpam ? 28 : 120, isSpam ? 28 : 87);
  doc.text(
    isSpam ? "VERDICT: SPAM DETECTED" : "VERDICT: LEGITIMATE EMAIL (HAM)",
    margin + 14,
    y + 26
  );
  y += 62;

  // Metadata
  addWrappedText(`Subject: ${record.subject || "(No Subject)"}`, 11, [15, 23, 42]);
  addWrappedText(`Sender: ${record.sender || "Not provided"}`, 10, [71, 85, 105]);
  y += 8;

  // Probabilities & Confidence
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Calibrated Probabilities & Decision Confidence", margin, y);
  y += 18;
  addWrappedText(`Spam Probability: ${(record.spam_probability * 100).toFixed(2)}%`);
  addWrappedText(`Legitimate (Ham) Probability: ${(record.ham_probability * 100).toFixed(2)}%`);
  addWrappedText(`Model Confidence Margin: ${(record.confidence * 100).toFixed(2)}%`);
  y += 8;

  // Explanation
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Explainable AI Summary", margin, y);
  y += 18;
  addWrappedText(record.explanation.summary);
  y += 8;

  if (record.explanation.suspicious_terms.length > 0) {
    const terms = record.explanation.suspicious_terms
      .map((t) => `${t.term} (+${t.contribution.toFixed(3)})`)
      .join(", ");
    addWrappedText(`Top Spam-Indicative Terms: ${terms}`, 10, [185, 28, 28]);
    y += 4;
  }

  if (record.explanation.legitimate_terms.length > 0) {
    const terms = record.explanation.legitimate_terms
      .map((t) => `${t.term} (${t.contribution.toFixed(3)})`)
      .join(", ");
    addWrappedText(`Top Legitimate-Indicative Terms: ${terms}`, 10, [4, 120, 87]);
    y += 4;
  }

  if (record.explanation.patterns_detected.length > 0) {
    addWrappedText(`Observed Structural Patterns: ${record.explanation.patterns_detected.join(" | ")}`);
    y += 6;
  }

  y += 8;
  addWrappedText(`Disclaimer: ${record.explanation.disclaimer}`, 9, [100, 116, 139]);

  doc.save(`mailguard-report-${record.id}.pdf`);
}
