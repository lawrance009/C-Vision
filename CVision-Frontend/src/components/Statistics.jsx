import { motion, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";

/* ================================
   DATA (Scalable & Academic-Safe)
   ================================ */

const statsData = [
  {
    label: "DATASET SIZE",
    value: 500,
    suffix: "+",
    description: "CVs analyzed during system testing and evaluation",
  },
  {
    label: "ANALYSIS DEPTH",
    value: 30,
    suffix: "+",
    description: "CV structure and content factors evaluated per document",
  },
  {
    label: "SCREENING LOGIC",
    value: 15,
    suffix: "+",
    description: "Automated screening considerations reflected in analysis",
  },
  {
    label: "IMPROVEMENT OUTPUT",
    value: 1000,
    suffix: "+",
    description: "Actionable feedback points generated for CV improvement",
  },
];

/* ================================
   COUNT-UP HOOK (Design-Safe)
   ================================ */

function useCountUp(target, duration = 1400) {
  const [count, setCount] = useState(0);
  const startTime = useRef(null);

  useEffect(() => {
    let animationFrame;

    const animate = (timestamp) => {
      if (!startTime.current) startTime.current = timestamp;
      const progress = Math.min((timestamp - startTime.current) / duration, 1);
      setCount(Math.floor(progress * target));

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [target, duration]);

  return count;
}

/* ================================
   STAT CARD
   ================================ */

function StatCard({ label, value, suffix, description, index }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const count = useCountUp(isInView ? value : 0);

  return (
    <motion.div
      ref={ref}
      className="stat-card"
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 },
      }}
      transition={{ duration: 0.6, ease: "easeOut", delay: index * 0.05 }}
    >
      <span className="stat-label">{label}</span>
      <h3>
        {count}
        {suffix}
      </h3>
      <p>{description}</p>
    </motion.div>
  );
}

/* ================================
   STATISTICS SECTION
   ================================ */

export default function Statistics() {
  return (
    <section className="stats">
      <motion.div
        className="stats-container"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        variants={{
          hidden: {},
          visible: {
            transition: { staggerChildren: 0.12 },
          },
        }}
      >
        <motion.h2
          className="stats-title"
          variants={{
            hidden: { opacity: 0, y: 16 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          CVision in Numbers
        </motion.h2>

        <div className="stats-grid">
          {statsData.map((stat, index) => (
            <StatCard key={stat.label} {...stat} index={index} />
          ))}
        </div>
      </motion.div>
    </section>
  );
}
