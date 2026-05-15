import { supabase } from './supabase';
import type { Project } from '../types/profile';

export async function listProjects(): Promise<Project[]> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createProject(input: {
  userId: string;
  name: string;
  description?: string;
  sourceType?: Project['source_type'];
}): Promise<Project> {
  const { data, error } = await supabase
    .from('projects')
    .insert({
      user_id: input.userId,
      name: input.name,
      description: input.description ?? null,
      source_type: input.sourceType ?? 'csv'
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function markProjectAnalyzed(projectId: string) {
  const { error } = await supabase
    .from('projects')
    .update({ last_analyzed_at: new Date().toISOString() })
    .eq('id', projectId);

  if (error) throw error;
}
