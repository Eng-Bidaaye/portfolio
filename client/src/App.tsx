import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { PublicLayout } from "./components/Layout";
import { Spinner } from "./components/ui";
import { CertificationsPage } from "./pages/public/Certifications";
import { AboutPage, EducationPage, ExperiencePage, ServicesPage, SkillsPage } from "./pages/public/Content";
import { BlogPage, BlogPostPage, EventDetailPage, EventsPage } from "./pages/public/Events";
import { ContactPage, HirePage } from "./pages/public/Forms";
import Home from "./pages/public/Home";
import { NotFound } from "./pages/public/NotFound";
import { ProjectDetailPage, ProjectsPage } from "./pages/public/Projects";

// The admin dashboard is a separate bundle — public visitors never download it.
const AdminApp = lazy(() => import("./admin/AdminApp"));

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense
            fallback={
              <div className="grid min-h-dvh place-items-center">
                <Spinner label="Loading dashboard" />
              </div>
            }
          >
            <AdminApp />
          </Suspense>
        }
      />
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="experience" element={<ExperiencePage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:slug" element={<ProjectDetailPage />} />
        <Route path="skills" element={<SkillsPage />} />
        <Route path="certifications" element={<CertificationsPage />} />
        <Route path="education" element={<EducationPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="events/:slug" element={<EventDetailPage />} />
        <Route path="blog" element={<BlogPage />} />
        <Route path="blog/:slug" element={<BlogPostPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="hire" element={<HirePage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
