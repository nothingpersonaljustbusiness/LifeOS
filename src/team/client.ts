import { createClient } from '@supabase/supabase-js';
const env = (import.meta as unknown as { env: Record<string, string> }).env;
export const configured = !!(
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
);
export const db = configured
  ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
  : null;
export interface Profile {
  id: string;
  name: string;
  role: string;
}
export interface Project {
  id: string;
  title: string;
  description: string;
}
export interface Task {
  id: string;
  project_id: string;
  title: string;
  description: string;
  owner_id: string | null;
  collaborators: string[];
  due: string | null;
  start_date: string | null;
  status: string;
  version: number;
  created_at?: string;
  started_at?: string | null;
  direction?: string;
}
export const stages: Record<string, string> = {
  todo: 'Нужно сделать',
  doing: 'В работе',
  review: 'На проверке',
  done: 'Готово',
};
