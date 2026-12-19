import { motion } from "framer-motion";
import { useState } from "react";

export default function Contact() {
  const [topic, setTopic] = useState("");

  return (
    <section className="contact" id="contact">
      <motion.div
        className="contact-container"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-120px" }}
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.15 } },
        }}
      >
        {/* TITLE */}
        <motion.h2
          className="contact-title"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          Start a Conversation
        </motion.h2>

        {/* INTRO */}
        <motion.p
          className="contact-intro"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          Tell us what you’d like to talk about. We’ll take it from there.
        </motion.p>

        {/* CONVERSATION CARD */}
        <motion.div
          className="contact-card"
          variants={{
            hidden: { opacity: 0, y: 30 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        >
          <div className="conversation-line">
            <span>I’d like to discuss</span>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            >
              <option value="">select a topic</option>
              <option value="feedback">product feedback</option>
              <option value="collaboration">collaboration</option>
              <option value="research">research discussion</option>
              <option value="general">something else</option>
            </select>
          </div>

          <div className="conversation-line">
            <span>My name is</span>
            <input type="text" placeholder="your name" />
          </div>

          <div className="conversation-line">
            <span>You can reach me at</span>
            <input type="email" placeholder="your email" />
          </div>

          {topic && (
            <motion.div
              className="conversation-line"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <span>Here’s what I’d like to say</span>
              <textarea placeholder="your message"></textarea>
            </motion.div>
          )}

          <button className="contact-send">Send Message</button>
        </motion.div>
      </motion.div>
    </section>
  );
}
