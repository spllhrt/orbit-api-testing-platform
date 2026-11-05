"use client";

import Link from "next/link";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { AppMockup } from "./components/app-mockup";
import { DocumentationSection } from "./components/documentation-section";
import { OrbitAnimation } from "./components/orbit-animation";
import { TechnologyGrid } from "./components/technology-grid";

const features = [
  { number: "01", title: "HTTP request builder", status: "Coming soon", text: "Compose requests with methods, query parameters, headers, and a JSON body." },
  { number: "02", title: "Response inspector", status: "Coming soon", text: "Read response status, timing, headers, and formatted body in one place." },
  { number: "03", title: "Collections & organization", status: "Coming soon", text: "Keep related API requests together in a private workspace." },
  { number: "04", title: "Private workspace", status: "Available", text: "Create an account and sign in to a workspace tied to your user account." },
  { number: "05", title: "Request history", status: "Coming soon", text: "Return to earlier requests and compare the results over time." },
  { number: "06", title: "Automated API tests", status: "Coming soon", text: "Add assertions and run repeatable checks against your APIs." },
];

function OrbitMark({ small = false }: { small?: boolean }) {
  return <span className={`orbit-mark ${small ? "orbit-mark-small" : ""}`} aria-hidden="true"><i /><b /></span>;
}

export function LandingPage() {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  return <main className="landing-main" id="top">
    <section className="hero-section">
      <div className="hero-grid" />
      <div className="hero-content"><div className="hero-copy">
        <p className="eyebrow"><span className="status-dot" /> API WORKSPACE <span className="eyebrow-line" /> BUILT FOR CLARITY</p>
        <h1>Test APIs.<br />Understand responses.<br /><span>Stay in orbit.</span></h1>
        <p className="hero-description">A focused workspace for sending HTTP requests, inspecting responses, and organizing your API collections.</p>
        <div className="hero-actions"><Link className="button-primary" href={signedIn ? "/dashboard" : "/register"}>{signedIn ? "Open workspace" : "Get started"}<span aria-hidden="true">↗</span></Link><a className="button-secondary" href="#documentation">Explore the docs <span aria-hidden="true">↓</span></a></div>
      </div><OrbitAnimation />
      <AppMockup /></div>
    </section>
    <div className="hatch-divider" />
    <TechnologyGrid />
    <div className="hatch-divider" />
    <section className="content-section" id="features"><div className="section-heading"><p className="eyebrow">THE WORKSPACE</p><h2>Everything in its orbit.</h2><p>A calm place to build, inspect, and organize your API work. Here’s what’s ready and what’s on the way.</p></div><div className="feature-grid">{features.map((item) => <article className="feature-card" key={item.number}><div className="feature-art"><span>{item.number}</span><div className="feature-orbit" /><div className="feature-center"><OrbitMark small /></div><b className={item.status === "Available" ? "badge-available" : "badge-soon"}>{item.status}</b></div><div className="feature-copy"><h3>{item.title}</h3><p>{item.text}</p></div></article>)}</div></section>
    <DocumentationSection />
    <footer className="landing-footer"><a href="#top" className="footer-brand"><OrbitMark small /> ORBIT</a><p>A focused workspace for your API workflow.</p><div><a href="#features">Features</a><a href="#documentation">Documentation</a></div><span>© 2026 ORBIT</span></footer>
  </main>;
}
