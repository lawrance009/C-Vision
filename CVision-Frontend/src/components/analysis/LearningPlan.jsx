import { useState } from "react";
import {
  AiOutlineClockCircle,
  AiOutlineCode,
  AiOutlinePlayCircle,
  AiOutlineRead,
  AiOutlineSafetyCertificate,
  AiOutlineSync,
  AiOutlineTrophy,
} from "react-icons/ai";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import "./analysis.css";

const STEP = {
  docs: { Icon: AiOutlineRead, label: "Read" },
  course: { Icon: AiOutlinePlayCircle, label: "Course" },
  project: { Icon: AiOutlineCode, label: "Build" },
  practice: { Icon: AiOutlineSync, label: "Practise" },
  certification: { Icon: AiOutlineSafetyCertificate, label: "Certify" },
};

/** For each missing must-have: what it is, why this job needs it, how to learn and prove it. */
export default function LearningPlan({ analysisId, gaps, initial }) {
  const { token } = useAuth();
  const [plan, setPlan] = useState(initial || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!gaps?.length) return null;

  const make = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api(`/api/analysis/${analysisId}/learning-plan`, { method: "POST", token, timeout: 120000 });
      setPlan(data.plan);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="lp" aria-labelledby="lp-title">
      <div className="lp-head">
        <div>
          <h3 className="lp-title" id="lp-title">
            Your learning plan
          </h3>
          <p className="lp-lead">
            {gaps.length === 1
              ? `${gaps[0]} is the must-have your CV doesn't show yet.`
              : `${gaps.length} must-haves your CV doesn't show yet: ${gaps.join(", ")}.`}{" "}
            Learn {gaps.length === 1 ? "it" : "them"}, add the proof to your CV, then re-check.
          </p>
        </div>
        {!plan && (
          <button type="button" className="btn btn-primary" onClick={make} disabled={loading}>
            {loading ? <span className="spinner" aria-label="Making your plan" /> : "Make my learning plan"}
          </button>
        )}
      </div>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      {plan && (
        <ol className="lp-list">
          {plan.map((item) => (
            <li key={item.skill} className="lp-item">
              <div className="lp-item-head">
                <h4 className="lp-skill">{item.skill}</h4>
                <span className="lp-hours">
                  <AiOutlineClockCircle aria-hidden="true" /> About {item.hours} hours
                </span>
              </div>
              <p className="lp-what">{item.what}</p>
              <p className="lp-why">
                <strong>Why this job needs it.</strong> {item.why}
              </p>
              <ul className="lp-steps">
                {item.steps.map((s, i) => {
                  const st = STEP[s.type] || STEP.practice;
                  return (
                    <li key={i}>
                      <st.Icon className="lp-step-icon" aria-hidden="true" />
                      <span>
                        <span className="lp-step-type">{st.label}.</span> {s.text}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="lp-proof">
                <AiOutlineTrophy aria-hidden="true" />
                <span>
                  <strong>Prove it on your CV.</strong> {item.proof}
                </span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
