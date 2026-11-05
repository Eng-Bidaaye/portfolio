import { Route, Routes } from "react-router-dom";
import { NotFound } from "../pages/public/NotFound";
import { AdminLayout } from "./AdminLayout";
import {
  AccountPage,
  AnalyticsPage,
  AuditPage,
  DashboardPage,
  ForgotPasswordPage,
  InquiriesPage,
  LoginPage,
  MediaPage,
  ResetPasswordPage,
  SkillsAdmin,
  UsersPage,
} from "./AdminPages";
import { AuthProvider, RequireAuth } from "./auth";
import { CertificatesAdmin } from "./Certificates";
import {
  documentsCfg,
  educationCfg,
  eventsCfg,
  experienceCfg,
  navCfg,
  postsCfg,
  projectsCfg,
  servicesCfg,
  socialCfg,
  testimonialsCfg,
} from "./configs";
import { ResourcePage } from "./ResourcePage";
import { SettingsAdmin } from "./Settings";

export default function AdminApp() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="inquiries" element={<InquiriesPage />} />
          <Route path="projects" element={<ResourcePage key="projects" cfg={projectsCfg} />} />
          <Route path="experience" element={<ResourcePage key="experience" cfg={experienceCfg} />} />
          <Route path="certificates" element={<CertificatesAdmin />} />
          <Route path="education" element={<ResourcePage key="education" cfg={educationCfg} />} />
          <Route path="skills" element={<SkillsAdmin />} />
          <Route path="events" element={<ResourcePage key="events" cfg={eventsCfg} />} />
          <Route path="posts" element={<ResourcePage key="posts" cfg={postsCfg} />} />
          <Route path="services" element={<ResourcePage key="services" cfg={servicesCfg} />} />
          <Route path="testimonials" element={<ResourcePage key="testimonials" cfg={testimonialsCfg} />} />
          <Route path="settings" element={<SettingsAdmin />} />
          <Route path="documents" element={<ResourcePage key="documents" cfg={documentsCfg} />} />
          <Route path="media" element={<MediaPage />} />
          <Route path="navigation" element={<ResourcePage key="nav" cfg={navCfg} />} />
          <Route path="social" element={<ResourcePage key="social" cfg={socialCfg} />} />
          <Route
            path="users"
            element={
              <RequireAuth role="ADMIN">
                <UsersPage />
              </RequireAuth>
            }
          />
          <Route
            path="audit"
            element={
              <RequireAuth role="ADMIN">
                <AuditPage />
              </RequireAuth>
            }
          />
          <Route path="account" element={<AccountPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
