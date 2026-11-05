type Technology = "react" | "next" | "node" | "postgres";

function TechnologyLogo({ technology }: { technology: Technology }) {
  if (technology === "react") return <svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.7"><ellipse cx="24" cy="24" rx="21" ry="8" /><ellipse cx="24" cy="24" rx="21" ry="8" transform="rotate(60 24 24)" /><ellipse cx="24" cy="24" rx="21" ry="8" transform="rotate(120 24 24)" /></g><circle cx="24" cy="24" r="3.5" fill="currentColor" /></svg>;
  if (technology === "next") return <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M16 33V15l17 20V15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (technology === "node") return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="m24 3 18 10v21L24 45 6 34V13L24 3Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><text x="24" y="28" textAnchor="middle" fill="currentColor" fontSize="10" fontFamily="Arial,sans-serif" fontWeight="700">JS</text></svg>;
  return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M13 31c-5 0-7-3-7-7 0-5 4-8 9-8 1-6 6-10 13-10 7 0 12 4 13 10 4 2 6 5 6 9 0 5-4 8-9 8h-5v6h-7v-8h-5v8h-7v-8h-1Z" transform="translate(0 2) scale(.9)" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="32" cy="19" r="1.5" fill="currentColor" /></svg>;
}

const technologies: { id: Technology; name: string; label: string }[] = [
  { id: "react", name: "React", label: "React atom logo" },
  { id: "next", name: "Next.js", label: "Next.js logo" },
  { id: "node", name: "Node.js", label: "Node.js hexagon logo" },
  { id: "postgres", name: "PostgreSQL", label: "PostgreSQL elephant logo" },
];

function TechnologyCard({ technology }: { technology: (typeof technologies)[number] }) {
  return <div className={`technology-card technology-${technology.id}`}>
    <TechnologyLogo technology={technology.id} />
    <span>{technology.name}</span>
    <span className="sr-only">{technology.label}</span>
  </div>;
}

export function TechnologyGrid() {
  return <section className="technology-section" aria-labelledby="built-with-heading">
    <div className="technology-inner">
      <h2 id="built-with-heading">BUILT WITH</h2>
      <div className="technology-grid">{technologies.map((technology) => <TechnologyCard key={technology.id} technology={technology} />)}</div>
    </div>
  </section>;
}
