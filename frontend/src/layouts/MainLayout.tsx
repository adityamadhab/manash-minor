import React from "react";
import { Navbar } from "../components/Navbar";
import type { ThemeMode } from "../hooks/useTheme";

interface MainLayoutProps {
  children: React.ReactNode;
  theme: ThemeMode;
  toggleTheme: () => void;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children, theme, toggleTheme }) => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      <Navbar theme={theme} toggleTheme={toggleTheme} />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200/80 dark:border-white/[0.06] py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p>
            <span className="font-semibold text-slate-700 dark:text-slate-200">MailGuard AI</span> — Intelligent Email
            Spam Detection Powered by Machine Learning
          </p>
          <p>Trained on SpamAssassin Public Corpus · FastAPI + Scikit-learn + React</p>
        </div>
      </footer>
    </div>
  );
};
