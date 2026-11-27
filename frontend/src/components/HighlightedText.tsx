import React from "react";
import type { FeatureTerm } from "../types";

interface HighlightedTextProps {
  text: string;
  suspiciousTerms: FeatureTerm[];
  legitimateTerms: FeatureTerm[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const HighlightedText: React.FC<HighlightedTextProps> = ({
  text,
  suspiciousTerms,
  legitimateTerms,
}) => {
  const spamWords = new Set(
    suspiciousTerms
      .map((t) => t.term.toLowerCase())
      .filter((t) => !t.endsWith("token") && t.length >= 2)
  );
  const hamWords = new Set(
    legitimateTerms
      .map((t) => t.term.toLowerCase())
      .filter((t) => !t.endsWith("token") && t.length >= 2)
  );

  const allTerms = Array.from(new Set([...spamWords, ...hamWords])).sort((a, b) => b.length - a.length);

  if (allTerms.length === 0 || !text) {
    return <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">{text}</p>;
  }

  const pattern = new RegExp(`(\\b(?:${allTerms.map(escapeRegex).join("|")})\\b)`, "gi");
  const segments = text.split(pattern);

  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300 break-words">
      {segments.map((segment, index) => {
        const lower = segment.toLowerCase();
        if (spamWords.has(lower)) {
          return (
            <mark
              key={index}
              title="Spam-indicative TF-IDF feature"
              className="px-1 py-0.5 rounded bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-medium"
            >
              {segment}
            </mark>
          );
        }
        if (hamWords.has(lower)) {
          return (
            <mark
              key={index}
              title="Legitimate-indicative TF-IDF feature"
              className="px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-medium"
            >
              {segment}
            </mark>
          );
        }
        return <React.Fragment key={index}>{segment}</React.Fragment>;
      })}
    </p>
  );
};
