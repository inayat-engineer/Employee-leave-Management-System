import { api } from './api';

export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export type LeaveType =
  | 'casual'
  | 'sick'
  | 'annual'
  | 'wedding'
  | 'family_emergency'
  | 'personal'
  | 'other';

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  casual: 'Casual Leave',
  sick: 'Sick Leave',
  annual: 'Annual Leave',
  wedding: 'Wedding Leave',
  family_emergency: 'Family Emergency',
  personal: 'Personal Leave',
  other: 'Other',
};

export const LEAVE_TYPE_COLORS: Record<LeaveType, string> = {
  casual: '#8b5cf6',
  sick: '#22d3ee',
  annual: '#f59e0b',
  wedding: '#ec4899',
  family_emergency: '#ef4444',
  personal: '#10b981',
  other: '#94a3b8',
};

export type LeaveRecord = {
  id: number;
  employee_id: number;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  reason: string;
  status: LeaveStatus;
  approver_id: number | null;
  days?: number | null;
  decision_note?: string | null;
  decided_at?: string | null;
  employee_name?: string | null;
  created_at: string;
};

export type LeaveCreatePayload = {
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  reason: string;
};

export async function applyLeave(payload: LeaveCreatePayload) {
  const response = await api.post<LeaveRecord>('/leaves/', payload);
  return response.data;
}

export async function fetchMyLeaves(params: { search?: string } = {}) {
  const response = await api.get<LeaveRecord[]>('/leaves/me', {
    params: {
      search: params.search || undefined,
    },
  });
  return response.data;
}

export async function fetchAllLeaves(params: { status?: LeaveStatus; search?: string } = {}) {
  const response = await api.get<LeaveRecord[]>('/leaves/', {
    params: {
      status: params.status || undefined,
      search: params.search || undefined,
    },
  });
  return response.data;
}

export async function approveLeave(leaveId: number, note?: string) {
  const response = await api.post<LeaveRecord>(`/leaves/${leaveId}/approve`, note ? { note } : undefined);
  return response.data;
}

export async function rejectLeave(leaveId: number, note?: string) {
  const response = await api.post<LeaveRecord>(`/leaves/${leaveId}/reject`, note ? { note } : undefined);
  return response.data;
}

export async function deleteLeave(leaveId: number) {
  await api.delete(`/leaves/${leaveId}`);
}
