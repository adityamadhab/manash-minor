import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./hooks/useToast";
import { useTheme } from "./hooks/useTheme";
import { MainLayout } from "./layouts/MainLayout";
import { AboutPage } from "./pages/AboutPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DetectPage } from "./pages/DetectPage";
import { HistoryPage } from "./pages/HistoryPage";
import { LandingPage } from "./pages/LandingPage";
import { PerformancePage } from "./pages/PerformancePage";

export function App() {
  const { theme, toggleTheme } = useTheme();

  return (
    <ToastProvider>
      <BrowserRouter>
        <MainLayout theme={theme} toggleTheme={toggleTheme}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/detect" element={<DetectPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/performance" element={<PerformancePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </MainLayout>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
