import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ActivatePage } from '@/pages/auth/ActivatePage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailChangePage } from '@/pages/auth/VerifyEmailChangePage';
import { RootRedirect } from './RootRedirect';
import { NotFoundPage } from '@/pages/placeholders/NotFoundPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { AppShell } from '@/components/layout/AppShell';
import { EmployeesPage } from '@/pages/employees/EmployeesPage';
import { ApplyLeavePage } from '@/pages/leaves/ApplyLeavePage';
import { LeaveRequestsPage } from '@/pages/leaves/LeaveRequestsPage';
import { LeaveHistoryPage } from '@/pages/leaves/LeaveHistoryPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { HolidaysPage } from '@/pages/holidays/HolidaysPage';
import { ProtectedRoute } from './ProtectedRoute';
import { AttendancePage } from '@/pages/attendance/AttendancePage';
import { TeamAttendancePage } from '@/pages/attendance/TeamAttendancePage';
import { AuditLogPage } from '@/pages/audit/AuditLogPage';

export function AppRouter() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="activate/:token" element={<ActivatePage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="verify-email-change/:token" element={<VerifyEmailChangePage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<DashboardPage />} />
          <Route
            path="employees"
            element={
              <ProtectedRoute requireHr>
                <EmployeesPage />
              </ProtectedRoute>
            }
          />
          <Route path="attendance" element={<AttendancePage />} />
          <Route
            path="team-attendance"
            element={
              <ProtectedRoute requireHr>
                <TeamAttendancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="audit-log"
            element={
              <ProtectedRoute requireHr>
                <AuditLogPage />
              </ProtectedRoute>
            }
          />
          <Route path="apply-leave" element={<ApplyLeavePage />} />
          <Route
            path="leave-requests"
            element={
              <ProtectedRoute requireHr>
                <LeaveRequestsPage />
              </ProtectedRoute>
            }
          />
          <Route path="leave-history" element={<LeaveHistoryPage />} />
          <Route path="holidays" element={<HolidaysPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}