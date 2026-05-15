import { supabase } from './supabase';
import type { AnalysisReport, NewAnalysisReport } from '../types/report';

export async function listReports(limit = 20): Promise<AnalysisReport[]> {
  const { data, error } = await supabase
    .from('analysis_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as AnalysisReport[];
}

export async function createReport(report: NewAnalysisReport): Promise<AnalysisReport> {
  const { data, error } = await supabase
    .from('analysis_reports')
    .insert({
      user_id: report.user_id,
      project_id: report.project_id,
      title: report.title,
      dataset_name: report.dataset_name,
      row_count: report.row_count,
      column_count: report.column_count,
      summary: report.summary,
      insights: report.insights,
      metrics: report.metrics,
      anomalies: report.anomalies,
      recommended_actions: report.recommended_actions,
      posted_to_slack_at: report.posted_to_slack_at ?? null,
      posted_to_teams_at: report.posted_to_teams_at ?? null
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as AnalysisReport;
}

export async function markReportPosted(reportId: string, target: 'slack' | 'teams') {
  const column = target === 'slack' ? 'posted_to_slack_at' : 'posted_to_teams_at';
  const { error } = await supabase
    .from('analysis_reports')
    .update({ [column]: new Date().toISOString() })
    .eq('id', reportId);

  if (error) throw error;
}
