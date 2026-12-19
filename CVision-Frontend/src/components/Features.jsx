import { motion } from "framer-motion";

export default function Features() {
  return (
    <section id="features" className="features">
      <motion.div
        className="features-container"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={{
          hidden: {},
          visible: {
            transition: {
              staggerChildren: 0.15,
            },
          },
        }}
      >
        {/* SECTION TITLE */}
        <motion.h2
          className="features-title"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          What CVision Helps You Do
        </motion.h2>

        {/* FEATURES GRID */}
        <motion.div className="features-grid">
          {/* CARD 1 */}
          <motion.div
            className="feature-card"
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <span className="feature-tag">Analysis</span>
            <h3>AI-Based CV Analysis</h3>
            <p>
              Analyze your CV using artificial intelligence techniques to
              identify strengths, weaknesses, and missing elements based on
              common hiring practices and resume evaluation criteria.
            </p>
          </motion.div>

          {/* CARD 2 */}
          <motion.div
            className="feature-card"
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <span className="feature-tag">Screening</span>
            <h3>Automated Screening Awareness</h3>
            <p>
              Gain insights into how automated resume screening systems assess
              CVs, including keyword relevance, document structure, and
              formatting considerations used during early-stage filtering.
            </p>
          </motion.div>

          {/* CARD 3 */}
          <motion.div
            className="feature-card"
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <span className="feature-tag">Building</span>
            <h3>Guided CV Building</h3>
            <p>
              Create professional CVs step by step through a structured process
              supported by AI-driven suggestions and industry-aligned formatting
              standards.
            </p>
          </motion.div>

          {/* CARD 4 */}
          <motion.div
            className="feature-card"
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <span className="feature-tag">Feedback</span>
            <h3>Clear and Actionable Feedback</h3>
            <p>
              Receive understandable recommendations that explain what to
              improve and why, helping users make informed revisions rather than
              relying on vague scores or generic advice.
            </p>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}
