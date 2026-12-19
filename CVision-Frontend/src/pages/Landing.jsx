import Navbar from "../components/Navbar"
import Hero from "../components/Hero"
import Features from "../components/Features";
import Statistics from "../components/Statistics";
import Testimonials from "../components/Testimonials";
import About from "../components/About";
import Contact from "../components/Contact";
import Footer from "../components/Footer";

export default function Landing() {
  return (
    <>
      <Navbar />
      <Hero />
      <Features />
      <Statistics />
      <Testimonials />
      <About />
      <Contact />
      <Footer />
    </>
  );
}
