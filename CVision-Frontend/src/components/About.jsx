import { motion } from "framer-motion";
import aboutImage from "../assets/22.jpg"

export default function About() {
  return (
    <section id="about" className="about">
      <motion.div
        className="about-container"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-120px" }}
        variants={{
          hidden: {},
          visible: {
            transition: { staggerChildren: 0.15 },
          },
        }}
      >
        {/* TITLE */}
        <motion.h1
          className="about-title"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          About CVision
        </motion.h1>

        {/* INTRO */}
        <motion.p
          className="about-intro"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          CVision is an AI-assisted resume analysis and CV building platform
          designed to help individuals understand, improve, and structure their
          CVs according to modern hiring practices.
        </motion.p>

        <div className="about-layout">
          {/* TEXT SIDE */}
          <motion.div
            className="about-text"
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: 0.18 },
              },
            }}
          >
            <motion.div
              className="about-block"
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0 },
              }}
            >
              <h2>The Problem</h2>
              <p>
                Many qualified candidates are overlooked during recruitment
                processes due to unclear CV structure, weak presentation of
                skills, or misalignment with automated screening workflows.
              </p>
            </motion.div>

            <motion.div
              className="about-block"
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0 },
              }}
            >
              <h2>Our Approach</h2>
              <p>
                CVision applies artificial intelligence techniques to analyze CV
                content and structure, providing clear and actionable feedback
                while maintaining transparency and ethical design principles.
              </p>
            </motion.div>

            <motion.div
              className="about-block"
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0 },
              }}
            >
              <h2>Project Purpose</h2>
              <p>
                This project was developed as an academic and practical
                exploration of how AI can support career preparation tools
                without automating or replacing human hiring decisions.
              </p>
            </motion.div>
          </motion.div>

          {/* IMAGE */}
          <motion.div
            className="about-visual"
            variants={{
              hidden: { opacity: 0, scale: 0.96 },
              visible: { opacity: 1, scale: 1 },
            }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <img
              src={aboutImage}
              alt="Abstract representation of resume analysis and digital insight"
            />
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
