import { AiOutlineEdit, AiOutlineRead, AiOutlineSend } from "react-icons/ai";

const ICONS = { apply: AiOutlineSend, sharpen: AiOutlineEdit, learn: AiOutlineRead };
const TONES = { apply: "met", sharpen: "partial", learn: "missing" };

/** The icon for each of the three answers: apply, sharpen (optimize), learn. */
export default function VerdictIcon({ verdict = "apply", size = "md" }) {
  const Icon = ICONS[verdict] || AiOutlineSend;
  return (
    <span className="vicon" data-tone={TONES[verdict]} data-size={size} aria-hidden="true">
      <Icon />
    </span>
  );
}
