/** The four CV layouts CVision can render. The PDF renderer should match these (Sprint 5). */
export const LAYOUTS = [
  { key: "modern", name: "Modern", use: "Tech and product roles", tags: ["ATS-safe"] },
  { key: "classic", name: "Classic", use: "Law, finance, public sector", tags: ["ATS-safe", "Simple"] },
  { key: "sidebar", name: "Sidebar", use: "Lots to show on one page", tags: ["Two-column"] },
  { key: "swiss", name: "Swiss", use: "Design and creative work", tags: ["Simple"] },
];

export const LAYOUT_FILTERS = ["All", "ATS-safe", "Two-column", "Simple"];

/** Map a template's category or name from the database to one of the layouts. */
export function layoutFor(category = "") {
  const c = category.toLowerCase();
  if (c.includes("classic") || c.includes("executive")) return "classic";
  if (c.includes("creative") || c.includes("minimal") || c.includes("swiss")) return "swiss";
  if (c.includes("compact") || c.includes("two") || c.includes("sidebar")) return "sidebar";
  return "modern";
}

/** A fictional person, used to show what each layout looks like when filled in. */
export const SAMPLE_CV = {
  personal_info: {
    full_name: "Jordan Ellis",
    email: "jordan.ellis@example.com",
    phone: "+234 801 555 0142",
    address: "Lagos, Nigeria",
    linkedin: "linkedin.com/in/jordanellis",
    website: "jordanellis.dev",
  },
  summary:
    "Frontend developer with four years of shipping React and TypeScript products used by tens of thousands of people. Cares about accessible, fast interfaces and clear handoffs with design and backend teams.",
  experience: [
    {
      job_title: "Frontend Developer",
      company: "Northwind Labs",
      location: "Lagos",
      start_date: "2021",
      end_date: "Present",
      description:
        "Built a patient booking app in React, used daily by 40,000 people.\nMoved the codebase to TypeScript, cutting runtime errors by a third.\nDesigned REST API contracts with the backend team.\nLed an accessibility audit and fixed 120 WCAG issues.",
    },
    {
      job_title: "Junior Web Developer",
      company: "Harbor Studio",
      location: "Remote",
      start_date: "2019",
      end_date: "2021",
      description:
        "Shipped 14 marketing sites for small businesses, most of them still live.\nWrote unit tests with Jest and set up CI on every project.\nTurned designers' Figma files into reusable component libraries.",
    },
    {
      job_title: "IT Support Intern",
      company: "First Coast Bank",
      location: "Lagos",
      start_date: "2018",
      end_date: "2019",
      description:
        "Answered 30+ staff tickets a week across 3 branches.\nWrote a small internal tool that cut password-reset requests in half.",
    },
  ],
  education: [
    { degree: "BSc Computer Science", institution: "University of Lagos", location: "", graduation_date: "2019", gpa: "4.2 / 5.0" },
  ],
  skills: ["React", "TypeScript", "JavaScript", "Node.js", "Jest", "Accessibility", "Figma", "Git"],
  certifications: [{ name: "Web Accessibility Specialist", issuer: "IAAP", date: "2023" }],
  projects: [
    {
      name: "Open clinic finder",
      description: "Map of free clinics in Lagos, built with volunteers.",
      technologies: ["React", "Leaflet"],
      link: "",
    },
    {
      name: "Type-safe forms kit",
      description: "Open-source form helpers for React and TypeScript, 600 stars on GitHub.",
      technologies: ["TypeScript", "Zod"],
      link: "",
    },
  ],
  languages: [
    { language: "English", proficiency: "Native" },
    { language: "Yoruba", proficiency: "Fluent" },
  ],
};
