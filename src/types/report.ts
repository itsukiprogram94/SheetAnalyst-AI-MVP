export type ReportMetric = {
  label: string;
  value: string | number;
  change?: string | number;
  tone?: 'positive' | 'negative' | 'neutral';
};

export type ReportAnomaly = {
  label: string;
  value: string | number;
  reason: string;
};

export type AnalysisReport = {
  id: string;
  user_id: string;
  project_id: string | null;
  title: string;
  dataset_name: string | null;
  row_count: number;
  column_count: number;
  summary: string;
  insights: string[];
  metrics: ReportMetric[];
  anomalies: ReportAnomaly[];
  recommended_actions: string[];
  posted_to_slack_at: string | null;
  posted_to_teams_at: string | null;
  created_at: string;
};

export type NewAnalysisReport = Omit<
  AnalysisReport,
  'id' | 'created_at' | 'posted_to_slack_at' | 'posted_to_teams_at'
> & {
  posted_to_slack_at?: string | null;
  posted_to_teams_at?: string | null;
};
