export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  company_name: string | null;
  default_report_locale: string;
  created_at: string;
  updated_at: string;
};

export type Project = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  source_type: 'csv' | 'excel' | 'google_sheets' | 'manual';
  last_analyzed_at: string | null;
  created_at: string;
  updated_at: string;
};
