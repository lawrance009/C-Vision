import "./thumb.css";

/** An abstract preview of a CV layout. Each kind is visibly different. */
export default function TemplateThumb({ kind = "modern" }) {
  return (
    <div className={`thumb thumb-${kind}`} aria-hidden="true">
      <div className="thumb-head">
        <i className="tl tl-name" />
        <i className="tl tl-short" />
      </div>
      <div className="thumb-body">
        <div className="thumb-side">
          <i className="tl" />
          <i className="tl tl-short" />
          <i className="tl" />
        </div>
        <div className="thumb-main">
          <i className="tl tl-h" />
          <i className="tl" />
          <i className="tl" />
          <i className="tl tl-short" />
          <i className="tl tl-h" />
          <i className="tl" />
          <i className="tl tl-short" />
        </div>
      </div>
    </div>
  );
}
