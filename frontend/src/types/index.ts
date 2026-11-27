export interface FeatureTerm {
  term: string;
  contribution: number;
  tfidf: number;
  direction: "spam" | "ham" | string;
}

export interface StructuralSignals {
  url_count: number;
  has_html: boolean;
  exclamation_count: number;
  uppercase_ratio: number;
  currency_mentions: number;
  char_count: number;
  word_count: number;
}

export interface ExplanationPayload {
  summary: string;
  disclaimer: string;
  suspicious_terms: FeatureTerm[];
  legitimate_terms: FeatureTerm[];
  patterns_detected: string[];
  structural_signals: StructuralSignals;
}

export interface PredictRequest {
  subject: string;
  body: string;
  sender?: string;
}

export interface PredictResponse {
  id: number;
  subject: string;
  sender: string | null;
  predicted_label: "spam" | "ham";
  spam_probability: number;
  ham_probability: number;
  confidence: number;
  confidence_definition: string;
  explanation: ExplanationPayload;
  created_at: string;
}

export interface HistoryItem {
  id: number;
  subject: string;
  sender: string | null;
  predicted_label: "spam" | "ham";
  spam_probability: number;
  ham_probability: number;
  confidence: number;
  created_at: string;
}

export interface HistoryDetail extends HistoryItem {
  email_body: string;
  explanation: ExplanationPayload;
}

export interface HistoryListResponse {
  items: HistoryItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DashboardStatsResponse {
  total_analyzed: number;
  spam_detected: number;
  ham_detected: number;
  spam_percentage: number;
  ham_percentage: number;
  average_spam_probability: number;
  distribution: Array<{ name: string; value: number; percentage: number }>;
  activity_timeline: Array<{ date: string; spam: number; ham: number; total: number }>;
  recent_predictions: HistoryItem[];
  active_model: {
    model_name: string;
    algorithm: string;
    calibration?: string;
    training_date: string;
    dataset_name: string;
    dataset_size: number;
    accuracy: number;
    f1_score: number;
    roc_auc: number;
  } | null;
}

export interface DatasetStats {
  dataset_name: string;
  dataset_source: string;
  raw_records: number;
  missing_dropped: number;
  duplicates_dropped: number;
  final_records: number;
  spam_count: number;
  ham_count: number;
  spam_ratio: number;
}

export interface ModelInfoResponse {
  model_name: string;
  algorithm: string;
  calibration: string;
  best_params: Record<string, unknown>;
  training_date: string;
  split_ratio: string;
  train_size: number;
  test_size: number;
  tfidf_config: {
    ngram_range: number[];
    max_features: number;
    vocabulary_size: number;
    min_df: number;
    max_df: number;
    sublinear_tf: boolean;
  };
  preprocessing_steps: string[];
  dataset: DatasetStats;
  selected_metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1_score: number;
    roc_auc: number;
  };
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface ModelMetricEntry {
  key: string;
  algorithm: string;
  best_params: Record<string, unknown>;
  calibration: string;
  cv_f1_mean: number;
  cv_roc_auc_mean: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  confusion_matrix: number[][];
  classification_report: Record<string, Record<string, number> | number>;
  roc_curve: CurvePoint[];
  pr_curve: CurvePoint[];
  training_time_sec: number;
  prediction_time_total_ms: number;
  prediction_time_per_email_ms: number;
}

export interface ModelMetricsResponse {
  metadata: {
    model_name: string;
    selected_key: string;
    algorithm: string;
    calibration: string;
    best_params: Record<string, unknown>;
    training_date: string;
    random_state: number;
    train_size: number;
    test_size: number;
    split_ratio: string;
    tfidf_config: ModelInfoResponse["tfidf_config"];
    preprocessing_steps: string[];
    dataset: DatasetStats;
  };
  selected_model: ModelMetricEntry;
  models_comparison: ModelMetricEntry[];
}

export interface HealthResponse {
  status: "ok" | "degraded" | string;
  database: string;
  model_loaded: boolean;
  model_name: string | null;
  message: string;
}
