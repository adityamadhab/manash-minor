import axios from "axios";
import type {
  DashboardStatsResponse,
  HealthResponse,
  HistoryDetail,
  HistoryListResponse,
  ModelInfoResponse,
  ModelMetricsResponse,
  PredictRequest,
  PredictResponse,
} from "../types";

const baseURL = import.meta.env.VITE_API_BASE_URL || "";

export const apiClient = axios.create({
  baseURL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

export function extractApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
    }
    if (err.message) return err.message;
  }
  return err instanceof Error ? err.message : "An unexpected network error occurred.";
}

export const mailguardApi = {
  getHealth: async (): Promise<HealthResponse> => {
    const { data } = await apiClient.get<HealthResponse>("/api/health");
    return data;
  },

  predictEmail: async (payload: PredictRequest): Promise<PredictResponse> => {
    const { data } = await apiClient.post<PredictResponse>("/api/predict", payload);
    return data;
  },

  getHistory: async (params: {
    page?: number;
    page_size?: number;
    label?: "all" | "spam" | "ham";
    search?: string;
    sort_by?: "created_at" | "spam_probability";
    sort_order?: "asc" | "desc";
  }): Promise<HistoryListResponse> => {
    const { data } = await apiClient.get<HistoryListResponse>("/api/history", { params });
    return data;
  },

  getHistoryDetail: async (id: number): Promise<HistoryDetail> => {
    const { data } = await apiClient.get<HistoryDetail>(`/api/history/${id}`);
    return data;
  },

  deleteHistoryItem: async (id: number): Promise<{ deleted: boolean; message: string }> => {
    const { data } = await apiClient.delete(`/api/history/${id}`);
    return data;
  },

  clearHistory: async (): Promise<{ deleted: boolean; message: string; deleted_count: number }> => {
    const { data } = await apiClient.delete("/api/history");
    return data;
  },

  getCsvExportUrl: (): string => `${baseURL}/api/history/export/csv`,

  getDashboardStats: async (): Promise<DashboardStatsResponse> => {
    const { data } = await apiClient.get<DashboardStatsResponse>("/api/dashboard/stats");
    return data;
  },

  getModelInfo: async (): Promise<ModelInfoResponse> => {
    const { data } = await apiClient.get<ModelInfoResponse>("/api/model/info");
    return data;
  },

  getModelMetrics: async (): Promise<ModelMetricsResponse> => {
    const { data } = await apiClient.get<ModelMetricsResponse>("/api/model/metrics");
    return data;
  },
};
