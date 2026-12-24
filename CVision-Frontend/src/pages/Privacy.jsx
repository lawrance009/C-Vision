import { Link } from "react-router-dom";
import Logo from "../components/brand/Logo";
import ThemeToggle from "../components/brand/ThemeToggle";
import { useAuth } from "../context/AuthContext";
import "./account.css";

// Set VITE_CONTACT_EMAIL before launch, so people have someone to ask.
const CONTACT = import.meta.env.VITE_CONTACT_EMAIL;

/** Plain-language privacy page. Every line describes what the code does: change them together. */
export default function Privacy() {
  const { isAuthenticated } = useAuth();
  const account = isAuthenticated ? <Link to="/account">Account</Link> : "Account";

  return (
    <div className="legal">
      <header className="container legal-top">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="container legal-body">
        <h1>Privacy</h1>
        <p className="legal-lead">
          A CV is personal. Here is what CVision stores, who else sees it, and how to remove it.
        </p>
        <p className="legal-date">Last updated 24 December 2026</p>

        <h2>What we store</h2>
        <ul>
          <li>Your name and email address. If you use Google, also your Google account ID. There are no passwords.</li>
          <li>The text of each CV you upload and its file name. We don&apos;t keep the original file.</li>
          <li>The job descriptions you paste, your results and your learning plans.</li>
          <li>The CVs you build or tailor.</li>
        </ul>
        <p>
          We don&apos;t sell your data, show ads or use tracking cookies. Your browser stores your login and display
          settings so you stay signed in.
        </p>

        <h2>Who else handles it</h2>
        <ul>
          <li>
            <strong>OpenAI</strong> reads your CV text and the job description when you run a check or tailor a CV, and
            the job description when you ask for a learning plan. OpenAI says it doesn&apos;t train on this data by
            default and usually keeps it for up to 30 days to catch abuse.{" "}
            <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noreferrer">
              OpenAI&apos;s data policy
            </a>
          </li>
          <li>
            <strong>Our hosting, database and email providers</strong> run the site, store the data above and deliver
            your sign-in codes.
          </li>
          <li>
            <strong>Google</strong> serves the fonts on this site, so it sees your IP address. It also confirms who you
            are if you choose Google sign-in.
          </li>
        </ul>
        <p>
          If something breaks, we may get an error report saying what failed and where in the code. It never includes
          your CV, your email or what you typed.
        </p>

        <h2>How long we keep it</h2>
        <ul>
          <li>Your account, CVs and results: until you delete them.</li>
          <li>Sign-in codes: 5 minutes.</li>
          <li>
            Counters that stop abuse, which use your email, account ID or IP address: up to a day after you last
            triggered one.
          </li>
        </ul>

        <h2>Deleting your data</h2>
        <p>
          You can delete a CV you built from your Overview. To remove everything, open {account} and choose{" "}
          <strong>Delete everything</strong>. It is deleted from our database straight away. If our database provider
          holds backups, copies there disappear as those backups expire.
        </p>

        {CONTACT && (
          <>
            <h2>Questions</h2>
            <p>
              Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
            </p>
          </>
        )}

        <p className="legal-back">
          <Link to={isAuthenticated ? "/dashboard" : "/"}>{isAuthenticated ? "Back to Overview" : "Back to the home page"}</Link>
        </p>
      </main>
    </div>
  );
}
