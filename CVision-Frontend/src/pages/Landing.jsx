import Navbar from "../components/landing/Navbar";
import {
  Hero,
  HowItWorks,
  Outcomes,
  Promise,
  Templates,
  Faq,
  FinalCta,
  Footer,
} from "../components/landing/Sections";
import "../components/landing/landing.css";

export default function Landing() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        <HowItWorks />
        <Outcomes />
        <Promise />
        <Templates />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
