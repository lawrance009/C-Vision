import { motion } from "framer-motion";

const insights = [
  {
    tag: "Structure Insight",
    text:
      "I realized my CV listed skills without showing impact. The feedback helped me rewrite sections with clearer outcomes.",
    author: "Final-Year Student",
  },
  {
    tag: "Screening Insight",
    text:
      "The system highlighted how keywords and section order affect automated screening, which changed how I format my CV.",
    author: "Graduate Job Seeker",
  },
  {
    tag: "Clarity Insight",
    text:
      "Breaking feedback into clear points made it easier to improve my CV without feeling overwhelmed.",
    author: "Junior Developer",
  },
  {
    tag: "Content Insight",
    text:
      "The analysis showed me where my experience descriptions were too vague and how to make them more specific.",
    author: "Intern Applicant",
  },
];

export default function Testimonials() {
  return (
    <section className="testimonials">
      <h2 className="testimonials-title">Live Insights from CVision</h2>

      <div className="insight-slider">
        <motion.div
          className="insight-track"
          animate={{ x: ["0%", "-50%"] }}
          transition={{
            repeat: Infinity,
            repeatType: "loop",
            duration: 40,
            ease: "linear",
          }}
        >
          {[...insights, ...insights].map((item, index) => (
            <InsightCard key={index} {...item} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function InsightCard({ tag, text, author }) {
  return (
    <div className="insight-card">
      <span className="insight-tag">{tag}</span>
      <p className="insight-text">{text}</p>
      <span className="insight-author">— {author}</span>
    </div>
  );
}
