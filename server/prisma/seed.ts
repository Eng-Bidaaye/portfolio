/**
 * BIDAAYE seed — idempotent.
 *  - Settings are only created when missing (admin edits are never overwritten).
 *  - Content tables are only filled when empty.
 *  - Only facts supplied by the owner are published. Anything uncertain is seeded as an
 *    UNPUBLISHED draft whose text says what needs to be confirmed ("EDIT ME").
 *  - No certificates, clients, testimonials or results are invented.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { config } from "../src/config.js";
import { prisma } from "../src/db.js";
import { DEFAULT_PROVIDERS } from "../src/lib/certificates.js";
import { hashPassword, PASSWORD_RULE } from "../src/lib/security.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const HEADLINE = "AI Engineer | Digital Health & Health Information Systems | Data & Automation";

async function setting(key: string, value: object) {
  const exists = await prisma.siteSetting.findUnique({ where: { key } });
  if (!exists) await prisma.siteSetting.create({ data: { key, value } });
}

async function whenEmpty(model: { count: () => Promise<number> }, fn: () => Promise<unknown>) {
  if ((await model.count()) === 0) await fn();
}

async function seedAsset(file: string, folder: string, alt: string): Promise<string | null> {
  const src = path.join(here, "seed-assets", file);
  try {
    await fs.access(src);
  } catch {
    return null;
  }
  const existing = await prisma.media.findFirst({ where: { originalName: file, folder } });
  if (existing) return existing.url;
  const dir = path.join(config.publicUploadDir, folder);
  await fs.mkdir(dir, { recursive: true });
  const dest = path.join(dir, file);
  await fs.copyFile(src, dest);
  const meta = file.endsWith(".svg") ? { width: undefined, height: undefined } : await sharp(dest).metadata();
  const stat = await fs.stat(dest);
  const url = `/uploads/${folder}/${file}`;
  await prisma.media.create({
    data: {
      filename: file,
      originalName: file,
      mimeType: file.endsWith(".png") ? "image/png" : "image/jpeg",
      size: stat.size,
      width: meta.width,
      height: meta.height,
      url,
      folder,
      altText: alt,
    },
  });
  return url;
}

async function main() {
  // ── Brand assets ──
  const photoUrl = await seedAsset("profile-photo.jpg", "profile", "Aweis Ahmed Sabrie (Bidaaye)");
  const ogImage = await seedAsset("og-image.jpg", "seo", "BIDAAYE — Aweis Ahmed Sabrie");

  // ── Settings ──
  await setting("profile", {
    fullName: "Aweis Ahmed Sabrie",
    brandName: "BIDAAYE",
    brandIdentity: "Eng. Bidaaye",
    headline: HEADLINE,
    tagline: "Building Intelligent Solutions Through Technology.",
    secondaryStatement: "Think. Build. Innovate.",
    shortBio:
      "Technology professional working across digital health, health information systems, IT infrastructure, software implementation, technical support and data management — now building toward AI Engineering.",
    location: "Mogadishu, Somalia",
    emails: [
      { label: "Brand & enquiries", email: "bidaaye.damk@gmail.com" },
      { label: "Academic / professional", email: "aweis.sabria@just.edu.so" },
    ],
    phone: null,
    photoUrl,
    altPhotoUrl: null,
    logoUrl: null,
  });

  await setting("homepage", {
    greeting: "Hi, I'm Aweis Ahmed Sabrie.",
    rotatingTitles: [
      { text: "AI Engineer", emphasis: true },
      { text: "Digital Health & Health Information Systems Specialist", emphasis: false },
      { text: "Data & Automation Specialist", emphasis: false },
      { text: "Full-Stack Developer", emphasis: false },
      { text: "Health Informatics Professional", emphasis: false },
      { text: "Software Developer", emphasis: false },
      { text: "Technology Innovator", emphasis: false },
    ],
    description: "Building intelligent solutions through AI, digital health, software engineering, data, and automation.",
    primaryCta: { label: "Explore My Work", href: "/projects" },
    secondaryCta: { label: "Let's Connect", href: "/contact" },
    showCvButton: true,
    heroVisual: "neural",
    sections: [
      { key: "pillars", enabled: true, title: "Three connected pillars" },
      { key: "about", enabled: true, title: "About me" },
      { key: "projects", enabled: true, title: "Featured projects" },
      { key: "experience", enabled: true, title: "Experience highlights" },
      { key: "skills", enabled: true, title: "Skills & technologies" },
      { key: "education", enabled: true, title: "Education" },
      { key: "certificates", enabled: true, title: "Certifications" },
      { key: "events", enabled: true, title: "Events & activities" },
      { key: "blog", enabled: true, title: "Latest insights" },
      { key: "services", enabled: true, title: "How I can help" },
      { key: "testimonials", enabled: true, title: "What people say" },
      { key: "cta", enabled: true, title: "Let's build something useful" },
    ],
  });

  await setting("pillars", {
    items: [
      {
        title: "AI Engineering",
        tagline: "My primary career direction",
        description:
          "Building toward AI-powered applications, intelligent automation and AI-assisted software — grounded in Python and solid engineering.",
        icon: "BrainCircuit",
        primary: true,
        focus: [
          "Python",
          "Machine Learning foundations",
          "AI integration",
          "Intelligent automation",
          "AI-assisted development",
          "Intelligent systems",
        ],
      },
      {
        title: "Digital Health & Health Information Systems",
        tagline: "My professional domain",
        description:
          "Supporting RAAD EHR, HMIS reporting and DHIS2 integration across health facilities in Banadir — implementation, training and system support.",
        icon: "HeartPulse",
        primary: false,
        focus: ["RAAD EHR", "HMIS", "DHIS2", "EHR implementation", "User training", "Health data management"],
      },
      {
        title: "Data & Automation",
        tagline: "My technical and analytical toolkit",
        description: "Turning data into decisions with SQL, Excel and Power BI dashboards, and automating repetitive work with Python.",
        icon: "Workflow",
        primary: false,
        focus: ["SQL", "Power BI", "Microsoft Excel", "Data visualization", "Workflow automation", "Reporting systems"],
      },
    ],
  });

  await setting("about", {
    biography:
      "My name is **Aweis Ahmed Sabrie**, also known as **Bidaaye**.\n\nI am a technology professional working across digital health, health information systems, IT infrastructure, software implementation, technical support and data management.\n\nI work as a **Regional Data Officer** within the Benadir Regional Administration, Directorate of Health & Human Services. My work includes supporting the RAAD Electronic Health Records system, assisting healthcare facilities, providing technical and user support, coordinating with technical teams, supporting HMIS reporting, monitoring system usage, documenting technical issues and contributing to digital health implementation.",
    careerJourney:
      "I hold a Bachelor's background in Computer Information Technology and I am pursuing postgraduate studies in Information Technology, specialising in IT Project Management.\n\nMy earlier work includes data analytics, digital marketing, business strategy, IT support and hospital network supervision — carrying out network assessments and checking network implementation.\n\nToday my focus is digital health: RAAD EHR support, DHIS2 integration and training health staff. Alongside this, I am deliberately building my skills in AI Engineering, Python, software development, data engineering and automation.",
    technicalInterests: [
      "Artificial Intelligence",
      "AI-powered applications",
      "Python",
      "Health informatics",
      "Data engineering",
      "Workflow automation",
      "Full-stack development",
      "IT infrastructure",
    ],
    currentLearning: [
      { title: "Python Foundations", status: "In progress", note: "Phase 1 of my self-defined AI Engineer Track." },
      { title: "SQL & PostgreSQL", status: "Planned", note: "Phase 2." },
      { title: "APIs with FastAPI", status: "Planned", note: "Phase 3." },
      { title: "React & Node.js", status: "Planned", note: "Phase 4." },
      { title: "Docker & Linux", status: "Planned", note: "Phase 5." },
      { title: "Deploy a full AI-powered application", status: "Planned", note: "Phase 6." },
    ],
    objectives: [
      "Become a highly capable AI Engineer with strong software engineering foundations.",
      "Apply AI, data and automation to real problems in digital health.",
      "Build scalable, maintainable solutions that help organisations work better.",
    ],
    values: [
      { title: "Practical impact", description: "Technology should solve a real problem for real people." },
      { title: "Continuous learning", description: "I learn in public and build in phases." },
      { title: "Trust & data protection", description: "Health data and government systems deserve the highest care." },
      { title: "Clear communication", description: "Good documentation and training make systems succeed." },
    ],
    ambitions:
      "My long-term ambition is to become a highly capable AI Engineer with strong expertise in software engineering, digital health innovation, data and intelligent systems — using technology to improve organisations, solve practical problems and create scalable solutions.",
  });

  await setting("availability", {
    status: "available",
    message: "Open to AI, digital health and data opportunities — remote or in Mogadishu.",
    openTo: ["Full-time roles", "Remote roles", "Freelance projects", "Consulting", "Digital health collaboration", "Training & speaking"],
  });

  await setting("seo", {
    siteUrl: "https://bidaaye.com",
    defaultTitle: "Aweis Ahmed Sabrie (Bidaaye) — AI Engineer | Digital Health | Data & Automation",
    titleTemplate: "%s | BIDAAYE",
    description:
      "Aweis Ahmed Sabrie (Bidaaye): AI Engineer focused on digital health & health information systems, data and automation. RAAD EHR, HMIS, DHIS2, Python, SQL and Power BI.",
    keywords: [
      "Aweis Ahmed Sabrie",
      "Bidaaye",
      "AI Engineer",
      "Digital Health",
      "Health Informatics",
      "Health Information Systems",
      "Data Analytics",
      "Data Engineering",
      "Automation",
      "Software Developer",
      "Technology Solutions",
      "Somalia",
    ],
    ogImage,
    twitterHandle: null,
  });

  await setting("footer", {
    text: "Building Intelligent Solutions Through Technology.",
    copyright: "BIDAAYE — Aweis Ahmed Sabrie. All rights reserved.",
    showSocial: true,
  });

  // ── Navigation ──
  await whenEmpty(prisma.navItem, () =>
    prisma.navItem.createMany({
      data: [
        ["Home", "/"],
        ["About", "/about"],
        ["Experience", "/experience"],
        ["Projects", "/projects"],
        ["Skills", "/skills"],
        ["Certifications", "/certifications"],
        ["Education", "/education"],
        ["Events", "/events"],
        ["Blog", "/blog"],
        ["Services", "/services"],
        ["Contact", "/contact"],
      ]
        .map(([label, href], i) => ({ label, href, location: "header", sortOrder: i }))
        .concat(
          [
            ["Work With Me", "/hire"],
            ["Download CV", "/api/public/cv"],
            ["Privacy-friendly analytics", "/about#privacy"],
          ].map(([label, href], i) => ({ label, href, location: "footer", sortOrder: i })),
        ),
    }),
  );

  // ── Social links ──
  await whenEmpty(prisma.socialLink, () =>
    prisma.socialLink.createMany({
      data: [
        { platform: "github", label: "GitHub", url: "https://github.com/Eng-Bidaaye", sortOrder: 0, isPublished: true },
        { platform: "email", label: "Email", url: "mailto:bidaaye.damk@gmail.com", sortOrder: 1, isPublished: true },
        { platform: "website", label: "bidaaye.com", url: "https://bidaaye.com", sortOrder: 2, isPublished: true },
        // EDIT ME: add your real LinkedIn URL in Admin → Social links, then publish.
        { platform: "linkedin", label: "LinkedIn", url: "https://www.linkedin.com/", sortOrder: 3, isPublished: false },
      ],
    }),
  );

  // ── Experience ──
  await whenEmpty(prisma.experience, () =>
    prisma.experience.createMany({
      data: [
        {
          position: "Regional Data Officer",
          organization: "Benadir Regional Administration — Directorate of Health & Human Services",
          employmentType: "Full-time",
          location: "Mogadishu, Somalia",
          isCurrent: true,
          summary:
            "Supporting digital health implementation across BRA health facilities — RAAD EHR, HMIS reporting and DHIS2 integration.",
          responsibilities: [
            "Support the RAAD Electronic Health Records system across health facilities, including Banadir Hospital",
            "Provide technical and user support to healthcare facility staff",
            "Train users and coordinate RAAD EHR training, Training of Trainers and cascade training for District HMIS Officers",
            "Support HMIS reporting and DHIS2 integration",
            "Monitor health information system usage",
            "Troubleshoot technical issues and coordinate with technical teams",
            "Document technical issues, configurations and clinical form specifications",
            "Contribute to digital health transformation in Banadir",
          ],
          achievements: [],
          skills: ["RAAD EHR", "OpenMRS / Bahmni", "DHIS2", "HMIS", "User training", "Technical support", "Documentation"],
          relatedProjects: ["raad-ehr-implementation-support", "hmis-dhis2-reporting-integration"],
          sortOrder: 0,
          isPublished: true,
        },
        {
          position: "Network Supervisor",
          organization: "EDIT ME — organisation name",
          employmentType: null,
          location: "Mogadishu, Somalia",
          isCurrent: false,
          summary: "EDIT ME: confirm organisation and dates before publishing.",
          responsibilities: ["Carried out network assessments", "Checked network implementation"],
          achievements: [],
          skills: ["Networking", "Network assessment", "IT infrastructure"],
          relatedProjects: ["hospital-network-supervision"],
          sortOrder: 1,
          isPublished: false,
        },
      ],
    }),
  );

  // ── Projects ──
  await whenEmpty(prisma.project, () =>
    prisma.project.createMany({
      data: [
        {
          slug: "raad-ehr-implementation-support",
          title: "RAAD EHR Implementation & Support",
          category: "Digital Health",
          status: "ongoing",
          summary:
            "Supporting the rollout and daily use of RAAD EHR (built on OpenMRS/Bahmni) across Banadir Hospital and other health facilities.",
          problem:
            "Health facilities moving from paper to electronic records need reliable user support, training and clear clinical form configuration to adopt the system successfully.",
          solution:
            "Hands-on facility support, user training and Training of Trainers, issue documentation, and conversion of clinical paper forms into OpenMRS O3 Form Builder configuration specifications.",
          contribution:
            "User and technical support, training coordination, clinical form specification documents, issue tracking and coordination with the technical team.",
          technologies: ["RAAD EHR", "OpenMRS", "Bahmni", "OpenMRS O3 Form Builder"],
          features: [
            "Facility user support",
            "Training of Trainers and cascade training",
            "Clinical form specifications",
            "Issue documentation and escalation",
          ],
          outcomes: null,
          isConfidential: true,
          isFeatured: true,
          isPublished: true,
          sortOrder: 0,
        },
        {
          slug: "hmis-dhis2-reporting-integration",
          title: "HMIS Reporting & DHIS2 Integration",
          category: "Health Information Systems",
          status: "ongoing",
          summary: "Supporting HMIS reporting and the integration of RAAD EHR data with DHIS2.",
          problem: "Facility data must reach national reporting systems accurately and on time.",
          solution: "Support for HMIS reporting workflows and DHIS2 integration, with monitoring of system usage.",
          contribution: "Reporting support, data checks and coordination with HMIS officers and the technical team.",
          technologies: ["DHIS2", "HMIS", "RAAD EHR"],
          features: ["HMIS reporting support", "System usage monitoring", "Data quality follow-up"],
          isConfidential: true,
          isFeatured: true,
          isPublished: true,
          sortOrder: 1,
        },
        {
          slug: "qr-warehouse-management-system",
          title: "QR-Based Digital Warehouse Management System",
          category: "Digital Health",
          status: "in-development",
          summary: "A QR-based warehouse and shelf management system for DHHS Supply Chain Management that works both offline and online.",
          problem: "Supply-chain stock and shelf tracking needs to stay accurate even when connectivity is unreliable.",
          solution: "QR-coded shelves and items with an offline-capable workflow that syncs when online.",
          contribution:
            "Operations and coordination between the client (Supply Chain) and the developers, alongside the technical lead; preparing the deployment and maintenance proposal.",
          technologies: ["QR codes", "Offline-first web application"],
          features: ["QR shelf and item tracking", "Offline and online operation"],
          isConfidential: true,
          isFeatured: true,
          isPublished: true,
          sortOrder: 2,
        },
        {
          slug: "bidaaye-portfolio-platform",
          title: "BIDAAYE Portfolio & CMS Platform",
          category: "Full-Stack Development",
          status: "completed",
          summary:
            "This website: a full-stack personal brand platform with a secure admin CMS, smart certificate management and privacy-friendly analytics.",
          problem: "A static portfolio goes out of date and cannot showcase certificates, projects and articles without code changes.",
          solution:
            "A React + TypeScript front end on an Express + Prisma + PostgreSQL API, where every section is managed from a secure admin dashboard.",
          contribution: "Product direction, content and brand identity.",
          technologies: ["React", "TypeScript", "Vite", "Tailwind CSS", "Node.js", "Express", "Prisma", "PostgreSQL", "Docker", "Nginx"],
          features: [
            "Admin CMS for all content",
            "Certificate URL provider detection",
            "Role-based access",
            "SEO & social previews",
            "Privacy-friendly analytics",
          ],
          githubUrl: null,
          liveUrl: "https://bidaaye.com",
          isFeatured: true,
          isPublished: true,
          sortOrder: 3,
        },
        {
          slug: "hospital-network-supervision",
          title: "Hospital Network Supervision",
          category: "Networking",
          status: "completed",
          summary: "EDIT ME: network assessments and implementation checks — add hospital(s), scope and dates.",
          technologies: ["Networking"],
          features: ["Network assessment", "Implementation checks"],
          isConfidential: true,
          isPublished: false,
          sortOrder: 4,
        },
        {
          slug: "bra-ict-support-management-system",
          title: "ICT Support Management System",
          category: "Data Analytics",
          status: "in-development",
          summary: "EDIT ME: Excel-based ICT support management system for BRA digital health operations — add scope before publishing.",
          technologies: ["Microsoft Excel"],
          features: [],
          isConfidential: true,
          isPublished: false,
          sortOrder: 5,
        },
        {
          slug: "python-programming-projects",
          title: "Python Programming Projects",
          category: "AI Engineering",
          status: "in-development",
          summary:
            "Exercises and mini-projects from Phase 1 (Python Foundations) of my AI Engineer Track — OOP, automation and databases. EDIT ME: add repository link.",
          technologies: ["Python"],
          features: [],
          isPublished: false,
          sortOrder: 6,
        },
        {
          slug: "python-network-monitoring",
          title: "Python Network Monitoring Tool",
          category: "Automation",
          status: "in-development",
          summary: "EDIT ME: describe the network monitoring scripts and add a repository link.",
          technologies: ["Python", "Networking"],
          features: [],
          isPublished: false,
          sortOrder: 7,
        },
      ],
    }),
  );

  // ── Skills ──
  if ((await prisma.skillCategory.count()) === 0) {
    const cats: [string, string, string, [string, string?][]][] = [
      [
        "AI & Artificial Intelligence",
        "BrainCircuit",
        "My primary career direction.",
        [
          ["Python"],
          ["AI Engineering", "Learning"],
          ["Machine Learning foundations", "Learning"],
          ["AI integration", "Learning"],
          ["AI-assisted development"],
          ["Intelligent systems", "Learning"],
          ["Automation"],
        ],
      ],
      [
        "Software Development",
        "Code2",
        "Building web applications and APIs.",
        [
          ["Python"],
          ["JavaScript"],
          ["TypeScript"],
          ["React"],
          ["Vite"],
          ["Node.js"],
          ["Express.js"],
          ["MongoDB"],
          ["PostgreSQL"],
          ["Prisma"],
          ["REST APIs"],
        ],
      ],
      [
        "Data & Analytics",
        "BarChart3",
        "Turning data into decisions.",
        [
          ["SQL"],
          ["Microsoft Excel"],
          ["Power BI"],
          ["Data visualization"],
          ["Data management"],
          ["Data reporting"],
          ["Business Intelligence"],
        ],
      ],
      [
        "Digital Health",
        "HeartPulse",
        "My professional domain.",
        [
          ["RAAD EHR", "Professional"],
          ["HMIS", "Professional"],
          ["DHIS2", "Professional"],
          ["Electronic Health Records", "Professional"],
          ["Health Informatics"],
          ["EHR implementation", "Professional"],
          ["Healthcare data management"],
          ["Digital health transformation"],
        ],
      ],
      [
        "IT Infrastructure",
        "Server",
        "Keeping systems running.",
        [
          ["Linux"],
          ["Windows administration"],
          ["Networking", "Professional"],
          ["Docker"],
          ["Server deployment"],
          ["System administration"],
          ["IT troubleshooting", "Professional"],
        ],
      ],
      [
        "Creative & Digital Communication",
        "Palette",
        "Telling the story visually.",
        [
          ["Adobe Photoshop"],
          ["Adobe Illustrator"],
          ["Adobe After Effects"],
          ["Digital marketing"],
          ["Digital content creation"],
          ["Visual communication"],
        ],
      ],
    ];
    for (const [i, [name, icon, description, skills]] of cats.entries()) {
      await prisma.skillCategory.create({
        data: {
          name,
          icon,
          description,
          sortOrder: i,
          skills: { create: skills.map(([n, label], j) => ({ name: n, label: label ?? null, sortOrder: j })) },
        },
      });
    }
  }

  // ── Education ──
  await whenEmpty(prisma.education, () =>
    prisma.education.createMany({
      data: [
        {
          qualification: "Master of Information Technology",
          institution: "INTI International University & Colleges",
          field: "Information Technology",
          specialization: "IT Project Management",
          isCurrent: true,
          description:
            "Postgraduate studies in Information Technology with a specialisation in IT Project Management. Thesis focus: evaluating the impact of RAAD EHR on healthcare service delivery in Somalia.",
          courses: ["MST6202E Innovation and Knowledge Management"],
          sortOrder: 0,
          isPublished: true,
        },
        {
          qualification: "Bachelor of Computer Information Technology",
          institution: "EDIT ME — institution name",
          field: "Computer Information Technology",
          isCurrent: false,
          description: "EDIT ME: confirm institution and dates before publishing.",
          courses: [],
          sortOrder: 1,
          isPublished: false,
        },
      ],
    }),
  );

  // ── Certificate categories & provider registry ──
  await whenEmpty(prisma.certificateCategory, () =>
    prisma.certificateCategory.createMany({
      data: [
        ["AI & Artificial Intelligence", "ai"],
        ["Python & Programming", "python-programming"],
        ["Data Analytics", "data-analytics"],
        ["Data Engineering", "data-engineering"],
        ["Digital Health", "digital-health"],
        ["Health Informatics", "health-informatics"],
        ["Software Development", "software-development"],
        ["IT & Networking", "it-networking"],
        ["Professional Development", "professional-development"],
        ["Other", "other"],
      ].map(([name, slug], i) => ({ name, slug, sortOrder: i })),
    }),
  );
  for (const p of DEFAULT_PROVIDERS) {
    await prisma.certificateProvider.upsert({ where: { name: p.name }, create: p, update: {} });
  }

  // ── Events ──
  await whenEmpty(prisma.event, () =>
    prisma.event.createMany({
      data: [
        {
          slug: "raad-ehr-training-of-trainers-banadir-hospital",
          title: "RAAD EHR Training of Trainers (ToT)",
          category: "Training of Trainers",
          location: "Banadir Hospital, Mogadishu",
          organizer: "Benadir Regional Administration — Directorate of Health & Human Services",
          role: "Participant",
          description:
            "Training of Trainers for the RAAD Electronic Health Records system, preparing trainers to cascade RAAD EHR training to facility and HMIS staff.",
          status: "completed",
          isPublished: true,
        },
        {
          slug: "raad-ehr-district-hmis-officer-training-phase-one",
          title: "RAAD EHR Training for District HMIS Officers — Phase One",
          category: "Training Session",
          location: "Hodan, Gubta and Howl Wadaag districts, Banadir",
          organizer: "Benadir Regional Administration — Directorate of Health & Human Services",
          role: "Training coordinator",
          description:
            "Coordinating RAAD EHR training, ToT and cascade-training support for District HMIS Officers and selected HMIS staff. Phase One covers Gubta, Hodan and Howl Wadaag; a later phase will cover Waberi, Hamarweyne and Shangani. (EDIT ME: add dates, then publish.)",
          relatedProjects: ["raad-ehr-implementation-support"],
          status: "upcoming",
          isPublished: false,
        },
      ],
    }),
  );

  // ── Services ──
  await whenEmpty(prisma.service, () =>
    prisma.service.createMany({
      data: [
        [
          "AI & Automation Solutions",
          "Bot",
          "developing",
          "Practical AI features and Python automation that remove repetitive manual work.",
          "Teams lose hours to repetitive data entry, reporting and copy-paste tasks.",
          ["Automation scripts", "AI-assisted workflows", "Documentation"],
          ["Python", "AI APIs"],
          ["Time saved", "Fewer manual errors"],
        ],
        [
          "Full-Stack Web Development",
          "Code2",
          "developing",
          "Modern web applications with React, Node.js and PostgreSQL.",
          "Organisations need simple, maintainable tools instead of spreadsheets passed around by email.",
          ["Web application", "Admin dashboard", "Deployment guide"],
          ["React", "TypeScript", "Node.js", "PostgreSQL", "Prisma"],
          ["Maintainable code", "Mobile-friendly"],
        ],
        [
          "Data Analytics & Dashboard Development",
          "BarChart3",
          "offered",
          "Clean reports and dashboards that turn raw data into decisions.",
          "Data exists but is hard to read, slow to compile and inconsistent.",
          ["Power BI / Excel dashboards", "Data cleaning", "Reporting templates"],
          ["Power BI", "Excel", "SQL"],
          ["Faster reporting", "Clear KPIs"],
        ],
        [
          "Digital Health Consulting",
          "HeartPulse",
          "offered",
          "Practical advice on adopting EHR and health information systems in real facilities.",
          "Digital health projects stall when workflow, training and data needs are underestimated.",
          ["Readiness assessment", "Implementation plan", "Training plan"],
          ["RAAD EHR", "OpenMRS", "DHIS2"],
          ["Smoother adoption", "Better data quality"],
        ],
        [
          "Health Information Systems Implementation",
          "Hospital",
          "offered",
          "Support for rolling out HMIS and EHR systems, from configuration to go-live.",
          "New systems fail without careful configuration, testing and user onboarding.",
          ["Configuration specs", "Go-live support", "User guides"],
          ["DHIS2", "HMIS", "OpenMRS O3"],
          ["Reliable reporting", "Confident users"],
        ],
        [
          "EHR Software Support",
          "LifeBuoy",
          "offered",
          "Day-to-day user and technical support for EHR systems.",
          "Clinicians need fast help so the system never slows down patient care.",
          ["User support", "Issue triage & documentation", "Escalation to developers"],
          ["RAAD EHR", "Bahmni"],
          ["Less downtime", "Higher adoption"],
        ],
        [
          "Software Training & Technical Support",
          "GraduationCap",
          "offered",
          "User training, Training of Trainers and clear support materials.",
          "Staff can't use systems they were never properly trained on.",
          ["Training sessions", "ToT programmes", "Quick-reference guides"],
          ["RAAD EHR", "DHIS2", "Microsoft Office"],
          ["Capable users", "Sustainable cascade training"],
        ],
        [
          "IT Infrastructure & Networking",
          "Network",
          "offered",
          "Network assessments, implementation checks and IT troubleshooting.",
          "Unreliable networks break the systems that depend on them.",
          ["Network assessment report", "Implementation checklist", "Troubleshooting"],
          ["Networking", "Windows", "Linux"],
          ["Stable connectivity", "Fewer outages"],
        ],
        [
          "Technical Documentation",
          "FileText",
          "offered",
          "Clear specifications, SOPs and user manuals.",
          "Undocumented systems depend on one person and are hard to hand over.",
          ["Specifications", "SOPs", "User manuals"],
          ["Word", "Markdown"],
          ["Easier handover", "Consistent processes"],
        ],
        [
          "Digital Content & Creative Design",
          "Palette",
          "offered",
          "Brand visuals and digital content that communicate clearly.",
          "Good work goes unnoticed without clear, professional communication.",
          ["Social graphics", "Brand assets", "Short motion pieces"],
          ["Photoshop", "Illustrator", "After Effects"],
          ["Professional brand", "Clear message"],
        ],
      ].map(([title, icon, availability, description, problem, deliverables, technologies, benefits], i) => ({
        slug: String(title)
          .toLowerCase()
          .replace(/&/g, "and")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, ""),
        title: String(title),
        icon: String(icon),
        availability: String(availability),
        description: String(description),
        problem: String(problem),
        deliverables: deliverables as string[],
        technologies: technologies as string[],
        benefits: benefits as string[],
        sortOrder: i,
      })),
    }),
  );

  // ── Welcome article (draft) ──
  await whenEmpty(prisma.blogPost, () =>
    prisma.blogPost.create({
      data: {
        slug: "starting-my-ai-engineer-track",
        title: "Starting My AI Engineer Track",
        excerpt: "Why I'm moving from digital health operations toward AI Engineering — and the six phases I'm following.",
        content:
          "## Why AI Engineering\n\nEDIT ME — write your own story here before publishing.\n\n## The six phases\n\n1. Python Foundations\n2. SQL & PostgreSQL\n3. APIs with FastAPI\n4. React & Node.js\n5. Docker & Linux\n6. Deploy a full AI-powered application\n",
        category: "Learning Journey",
        tags: ["AI Engineering", "Python", "Learning"],
        status: "draft",
        readingMinutes: 1,
      },
    }),
  );

  // ── First admin (optional, from env) ──
  if ((await prisma.user.count()) === 0 && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    if (!PASSWORD_RULE.test(process.env.ADMIN_PASSWORD)) {
      console.warn("ADMIN_PASSWORD does not meet the password policy; skipping admin creation. Use `npm run admin:create`.");
    } else {
      await prisma.user.create({
        data: {
          email: process.env.ADMIN_EMAIL.toLowerCase(),
          name: process.env.ADMIN_NAME ?? "Administrator",
          role: "ADMIN",
          passwordHash: await hashPassword(process.env.ADMIN_PASSWORD),
        },
      });
      console.log(`Admin created: ${process.env.ADMIN_EMAIL}`);
    }
  }
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
