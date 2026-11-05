export type ID = string;

export type Profile = {
  fullName: string;
  brandName: string;
  brandIdentity?: string | null;
  headline: string;
  tagline?: string | null;
  secondaryStatement?: string | null;
  shortBio?: string | null;
  location?: string | null;
  emails: { label: string; email: string }[];
  phone?: string | null;
  photoUrl?: string | null;
  altPhotoUrl?: string | null;
  logoUrl?: string | null;
};

export type SectionKey =
  | "pillars"
  | "about"
  | "projects"
  | "experience"
  | "skills"
  | "education"
  | "certificates"
  | "events"
  | "blog"
  | "services"
  | "testimonials"
  | "cta";

export type Homepage = {
  greeting: string;
  rotatingTitles: { text: string; emphasis: boolean }[];
  description?: string | null;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  showCvButton: boolean;
  heroVisual: "neural" | "nodes" | "grid";
  sections: { key: SectionKey; enabled: boolean; title?: string | null }[];
};

export type Pillar = {
  title: string;
  tagline?: string | null;
  description?: string | null;
  icon?: string | null;
  focus: string[];
  primary: boolean;
};

export type About = {
  biography: string;
  careerJourney: string;
  technicalInterests: string[];
  currentLearning: { title: string; status?: string | null; note?: string | null }[];
  objectives: string[];
  values: { title: string; description?: string | null }[];
  ambitions: string;
};

export type Availability = { status: "available" | "limited" | "unavailable"; message?: string | null; openTo: string[] };
export type Seo = {
  siteUrl?: string | null;
  defaultTitle: string;
  titleTemplate: string;
  description: string;
  keywords: string[];
  ogImage?: string | null;
  twitterHandle?: string | null;
};
export type Footer = { text?: string | null; copyright?: string | null; showSocial: boolean };

export type NavItem = { id: ID; label: string; href: string; location: "header" | "footer"; sortOrder: number; isVisible: boolean };
export type SocialLink = {
  id: ID;
  platform: string;
  label: string;
  url: string;
  icon?: string | null;
  sortOrder: number;
  isPublished: boolean;
};

export type SiteData = {
  profile: Profile | null;
  homepage: Homepage | null;
  pillars: { items: Pillar[] } | null;
  availability: Availability | null;
  seo: Seo | null;
  footer: Footer | null;
  nav: { header: NavItem[]; footer: NavItem[] };
  social: SocialLink[];
  cv: { title: string; version?: string | null; updatedAt: string } | null;
};

export type Experience = {
  id: ID;
  position: string;
  organization: string;
  employmentType?: string | null;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent: boolean;
  summary?: string | null;
  responsibilities: string[];
  achievements: string[];
  skills: string[];
  relatedProjects: string[];
  logoUrl?: string | null;
  sortOrder: number;
  isPublished: boolean;
};

export type Project = {
  id: ID;
  slug: string;
  title: string;
  category: string;
  status: "completed" | "in-development" | "ongoing";
  coverImage?: string | null;
  summary: string;
  problem?: string | null;
  solution?: string | null;
  contribution?: string | null;
  technologies: string[];
  features: string[];
  outcomes?: string | null;
  projectDate?: string | null;
  gallery: string[];
  githubUrl?: string | null;
  liveUrl?: string | null;
  isConfidential: boolean;
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
  views: number;
};

export type Skill = {
  id: ID;
  name: string;
  label?: string | null;
  description?: string | null;
  categoryId: ID;
  sortOrder: number;
  isPublished: boolean;
};
export type SkillCategory = { id: ID; name: string; description?: string | null; icon?: string | null; sortOrder: number; skills: Skill[] };

export type Education = {
  id: ID;
  qualification: string;
  institution: string;
  field?: string | null;
  specialization?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent: boolean;
  description?: string | null;
  courses: string[];
  documents: string[];
  sortOrder: number;
  isPublished: boolean;
};

export type VerificationStatus = "VERIFIED" | "LINK_AVAILABLE" | "PENDING" | "EXPIRED" | "NO_LINK";
export type Certificate = {
  id: ID;
  title: string;
  issuer: string;
  provider?: string | null;
  providerDomain?: string | null;
  courseName?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
  verificationUrl?: string | null;
  certificateImage?: string | null;
  certificatePdf?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  verificationStatus: VerificationStatus;
  verifiedAt?: string | null;
  description?: string | null;
  categoryId?: string | null;
  category?: { id?: string; name: string; slug: string } | null;
  skills: string[];
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
};

export type EventItem = {
  id: ID;
  slug: string;
  title: string;
  category: string;
  date?: string | null;
  endDate?: string | null;
  location?: string | null;
  organizer?: string | null;
  role?: string | null;
  description?: string | null;
  images: string[];
  presentations: string[];
  certificates: string[];
  documents: string[];
  relatedProjects: string[];
  status: "upcoming" | "completed";
  isPublished: boolean;
};

export type Post = {
  id: ID;
  slug: string;
  title: string;
  excerpt?: string | null;
  content?: string;
  coverImage?: string | null;
  category: string;
  tags: string[];
  status: "draft" | "published" | "scheduled";
  publishedAt?: string | null;
  readingMinutes: number;
  seoTitle?: string | null;
  seoDescription?: string | null;
  views: number;
  updatedAt?: string;
};

export type Service = {
  id: ID;
  slug: string;
  title: string;
  icon?: string | null;
  description: string;
  problem?: string | null;
  deliverables: string[];
  technologies: string[];
  benefits: string[];
  availability: "offered" | "developing";
  sortOrder: number;
  isPublished: boolean;
};

export type Testimonial = {
  id: ID;
  name: string;
  role?: string | null;
  organization?: string | null;
  quote: string;
  avatarUrl?: string | null;
  sortOrder: number;
  isPublished: boolean;
};

export type Inquiry = {
  id: ID;
  type: "contact" | "hire";
  name: string;
  email: string;
  organization?: string | null;
  category?: string | null;
  projectTitle?: string | null;
  budget?: string | null;
  timeline?: string | null;
  subject?: string | null;
  message: string;
  attachment?: string | null;
  status: "new" | "read" | "replied" | "archived";
  createdAt: string;
};

export type Media = {
  id: ID;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  width?: number | null;
  height?: number | null;
  url: string;
  folder: string;
  altText?: string | null;
  createdAt: string;
};

export type HomeData = {
  projects: Project[];
  experience: Experience[];
  skillCategories: SkillCategory[];
  education: Education[];
  certificates: Certificate[];
  events: EventItem[];
  posts: Post[];
  services: Service[];
  testimonials: Testimonial[];
};

export type AuthUser = { id: ID; email: string; name: string; role: "ADMIN" | "EDITOR" };

export const PROJECT_CATEGORIES = [
  "AI Engineering",
  "Artificial Intelligence",
  "Full-Stack Development",
  "Software Development",
  "Data Engineering",
  "Data Analytics",
  "Business Intelligence",
  "Digital Health",
  "Health Information Systems",
  "IT Infrastructure",
  "Networking",
  "Automation",
  "Creative Technology",
];
export const EVENT_CATEGORIES = [
  "Conference",
  "Professional Meeting",
  "Technical Workshop",
  "Training Session",
  "Seminar",
  "Speaking Engagement",
  "Training of Trainers",
  "Community Activity",
];
export const BLOG_CATEGORIES = [
  "AI Engineering",
  "Artificial Intelligence",
  "Software Development",
  "Data Engineering",
  "Data Analytics",
  "Digital Health",
  "Health Informatics",
  "Health Information Systems",
  "Automation",
  "Technology",
  "Professional Development",
  "Learning Journey",
];
export const INQUIRY_CATEGORIES = [
  "Full-time employment",
  "Remote employment",
  "Freelance project",
  "Consulting",
  "Digital health collaboration",
  "AI / software development project",
  "Training or speaking invitation",
  "Partnership",
  "Other",
];
