import Link from "next/link";

type DocumentationPage = "guides" | "api-reference";

const content: Record<DocumentationPage, { label: string; description: string }> = {
  guides: {
    label: "GUIDES",
    description: "We’re preparing practical guides to help you get started with Orbit and make the most of your API workspace.",
  },
  "api-reference": {
    label: "API REFERENCE",
    description: "The Orbit API reference is being prepared. It will document available endpoints and request formats when it is ready.",
  },
};

export function ComingSoon({ page }: { page: DocumentationPage }) {
  const pageContent = content[page];
  return <main className="docs-coming-page">
    <section className="docs-coming-card" aria-labelledby="coming-soon-title">
      <span className="docs-coming-mark" aria-hidden="true"><i /><b /></span>
      <p className="eyebrow">ORBIT / {pageContent.label}</p>
      <h1 id="coming-soon-title">Coming Soon</h1>
      <p className="docs-coming-description">{pageContent.description}</p>
      <Link className="button-primary" href="/">Back to Orbit <span aria-hidden="true">↗</span></Link>
    </section>
  </main>;
}
