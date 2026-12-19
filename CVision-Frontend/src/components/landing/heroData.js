/*
 * Data and matching for the hero demo. This runs in the browser with simple
 * term matching, so visitors can try it without an account. The real check
 * (signed in) is done by the AI on the server.
 * All people and companies here are fictional.
 */

const T = (label, ...terms) => ({ label, terms });

export const ROLES = [
  {
    key: "frontend",
    tab: "Frontend engineer",
    job: "Frontend Engineer",
    company: "Lumen Health, remote",
    reqs: [
      T("3+ years building with React", "react"),
      T("TypeScript in production", "typescript"),
      T("Designing REST APIs", "rest api"),
      T("Accessibility (WCAG 2.1)", "wcag", "accessibility"),
      T("Automated testing", "jest", "unit test"),
      T("Kubernetes in production", "kubernetes", "k8s"),
      T("GraphQL", "graphql"),
    ],
    cv: {
      name: "Jordan Ellis",
      title: "Frontend developer, Lagos",
      sections: [
        {
          h: "Experience",
          role: "Frontend Developer, Northwind Labs",
          date: "2021 to now",
          lines: [
            "Built a patient booking app in React, used daily by 40,000 people.",
            "Moved the codebase to TypeScript, cutting runtime errors by a third.",
            "Designed REST API contracts with the backend team.",
            "Led an accessibility audit, fixing 120 WCAG issues.",
          ],
        },
        {
          h: "Earlier",
          role: "Junior Web Developer, Harbor Studio",
          date: "2019 to 2021",
          lines: ["Shipped 14 client sites; wrote unit tests with Jest on each."],
        },
      ],
      skills: "React, TypeScript, Node.js, Jest, Figma",
    },
  },
  {
    key: "nurse",
    tab: "Registered nurse",
    job: "ICU Registered Nurse",
    company: "St. Brigid's Hospital",
    reqs: [
      T("Active RN license", "registered nurse", "rn license"),
      T("2+ years in critical care", "icu", "critical care"),
      T("IV therapy", "iv therapy", "iv lines"),
      T("BLS and ACLS certified", "acls"),
      T("Electronic health records", "epic", "ehr"),
      T("Patient and family education", "families", "patient education"),
    ],
    cv: {
      name: "Amara Okafor",
      title: "Registered nurse, Abuja",
      sections: [
        {
          h: "Experience",
          role: "Staff Nurse, ICU, Garki General",
          date: "2020 to now",
          lines: [
            "Registered nurse on a 16-bed ICU, caring for 2 to 3 critical care patients per shift.",
            "Placed and managed IV lines and IV therapy for post-surgical patients.",
            "Charted all care in Epic and trained 9 new nurses on it.",
            "Ran discharge sessions teaching families wound and medication care.",
          ],
        },
        {
          h: "Certifications",
          role: "BLS, ACLS, RN license (2019)",
          date: "",
          lines: [],
        },
      ],
      skills: "Critical care, IV therapy, Epic, ACLS, triage",
    },
  },
  {
    key: "data",
    tab: "Data analyst",
    job: "Data Analyst",
    company: "Northwind Labs",
    reqs: [
      T("Strong SQL", "sql"),
      T("Python for analysis", "python", "pandas"),
      T("Dashboards in Tableau or Power BI", "tableau", "power bi"),
      T("A/B testing and statistics", "a/b test", "statistic"),
      T("Data modeling with dbt", "dbt"),
      T("Reporting to stakeholders", "reporting", "stakeholder"),
    ],
    cv: {
      name: "Sam Rivera",
      title: "Marketing coordinator, Nairobi",
      sections: [
        {
          h: "Experience",
          role: "Marketing Coordinator, Kestrel Foods",
          date: "2022 to now",
          lines: [
            "Owned weekly campaign reporting for the sales and brand teams.",
            "Pulled sign-up numbers with basic SQL queries from the CRM.",
            "Built budget trackers and pivot tables in Excel.",
            "Set up Google Analytics goals for the new website.",
          ],
        },
      ],
      skills: "Excel, Google Analytics, Canva, basic SQL",
    },
  },
];

/** Skills we can spot in a pasted job description. */
export const DICTIONARY = [
  T("React", "react"),
  T("TypeScript", "typescript"),
  T("JavaScript", "javascript"),
  T("Node.js", "node.js", "nodejs"),
  T("Python", "python"),
  T("SQL", "sql"),
  T("Java", "java "),
  T("Go", "golang"),
  T("AWS", "aws"),
  T("Docker", "docker"),
  T("Kubernetes", "kubernetes", "k8s"),
  T("GraphQL", "graphql"),
  T("REST APIs", "rest api", "restful"),
  T("Automated testing", "jest", "unit test", "testing"),
  T("Accessibility", "accessibility", "wcag"),
  T("CSS", "css"),
  T("Figma", "figma"),
  T("Git", "git "),
  T("CI/CD", "ci/cd", "continuous integration"),
  T("Agile", "agile", "scrum"),
  T("Tableau or Power BI", "tableau", "power bi"),
  T("Excel", "excel"),
  T("Statistics", "statistic", "a/b test"),
  T("Machine learning", "machine learning"),
  T("dbt", "dbt"),
  T("Reporting", "reporting", "stakeholder"),
  T("Google Analytics", "google analytics"),
  T("Project management", "project management"),
  T("Leadership", "lead a team", "leadership", "mentor"),
  T("Critical care", "icu", "critical care"),
  T("IV therapy", "iv therapy"),
  T("Health records", "epic", "ehr", "emr"),
  T("ACLS", "acls"),
  T("Patient education", "patient education", "families"),
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Match at a word start; a trailing space in a term means "whole word" (so "java " skips "javascript").
const termRe = (t) => new RegExp("\\b" + esc(t.trim()) + (t.endsWith(" ") ? "\\b" : ""), "i");

/** Requirements found in a pasted job description (up to 7). */
export function extractReqs(text) {
  const padded = ` ${text.toLowerCase()} `;
  return DICTIONARY.filter((d) => d.terms.some((t) => padded.includes(t))).slice(0, 7);
}

/**
 * For each requirement, find the first CV line that proves it.
 * Returns [{ ...req, n, hit: { line, start, end } | null }].
 */
export function matchReqs(reqs, cvLines) {
  return reqs.map((r, i) => {
    for (const line of cvLines) {
      for (const t of r.terms) {
        const m = termRe(t).exec(line.text);
        if (m) return { ...r, n: i + 1, hit: { id: line.id, start: m.index, end: m.index + m[0].trim().length } };
      }
    }
    return { ...r, n: i + 1, hit: null };
  });
}

/** Flatten a sample CV into addressable lines. */
export function cvLines(cv) {
  const out = [];
  cv.sections.forEach((s, si) => {
    out.push({ id: `${si}-role`, text: s.role });
    s.lines.forEach((l, li) => out.push({ id: `${si}-${li}`, text: l }));
  });
  out.push({ id: "skills", text: cv.skills });
  return out;
}
