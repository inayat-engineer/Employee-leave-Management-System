import { api } from './api';

export type AuditLog = {
  id: number;
  actor_id: number | null;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: number | null;
  detail: string | null;
  ip_address: string | null;
  created_at: string;
};

export async function fetchAuditLogs(params: { action?: string; skip?: number; limit?: number }) {
  return (await api.get<{ items: AuditLog[]; total: number }>('/audit-logs/', { params })).data;
}
