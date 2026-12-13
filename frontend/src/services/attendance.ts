import { api } from './api';

export type AttendanceStatus = 'present' | 'late' | 'half_day';

export type AttendanceRecord = {
  id: number;
  user_id: number;
  work_date: string;
  punch_in_at: string;
  punch_out_at: string | null;
  status: AttendanceStatus;
  worked_minutes: number | null;
  note: string | null;
  employee_name?: string | null;
  department?: string | null;
  punch_in_ip?: string | null;
};

export type TodayStatus = {
  server_time: string;
  work_date: string;
  timezone: string;
  work_start: string;
  late_after: string;
  is_weekend: boolean;
  holiday_name: string | null;
  on_leave: boolean;
  record: AttendanceRecord | null;
};

export type MyAttendanceStats = {
  month: string;
  present_days: number;
  late_days: number;
  half_days: number;
  total_minutes: number;
  average_minutes: number;
  working_days_so_far: number;
  attendance_rate: number;
};

export type AttendanceSummary = {
  work_date: string;
  active_employees: number;
  present: number;
  late: number;
  on_leave: number;
  absent: number;
  still_working: number;
  is_working_day: boolean;
  trend: Array<{ date: string; present: number; late: number }>;
};

// Backend timestamps are naive UTC; mark them as UTC before parsing.
export function parseUtc(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);
}

export function formatMinutes(total: number | null | undefined): string {
  if (total == null) return '—';
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'On time',
  late: 'Late',
  half_day: 'Half day',
};

export async function fetchToday() {
  return (await api.get<TodayStatus>('/attendance/today')).data;
}

export async function punchIn(note?: string) {
  return (await api.post<AttendanceRecord>('/attendance/punch-in', note ? { note } : {})).data;
}

export async function punchOut(note?: string) {
  return (await api.post<AttendanceRecord>('/attendance/punch-out', note ? { note } : {})).data;
}

export async function fetchMyAttendance(params: { start?: string; end?: string } = {}) {
  return (await api.get<AttendanceRecord[]>('/attendance/me', { params })).data;
}

export async function fetchMyAttendanceStats() {
  return (await api.get<MyAttendanceStats>('/attendance/me/stats')).data;
}

export async function fetchAttendanceSummary() {
  return (await api.get<AttendanceSummary>('/attendance/summary')).data;
}

export async function fetchTeamAttendance(params: { date?: string; status?: AttendanceStatus; skip?: number; limit?: number }) {
  return (await api.get<{ items: AttendanceRecord[]; total: number }>('/attendance/', { params })).data;
}
