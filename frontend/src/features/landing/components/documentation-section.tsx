import Link from "next/link";

export function DocumentationSection() {
  return <section className="docs-section" id="documentation">
    <div className="docs-heading"><p className="eyebrow">DOCUMENTATION</p><h2>Find your bearings.</h2><p>Short guides for getting around Orbit. Some topics are previews while the workspace is being built.</p></div>
    <div className="docs-panels">
      <article><span>01 / GETTING STARTED</span><h3>Guides</h3><p>Practical walkthroughs for creating and using your Orbit workspace.</p><Link href="/docs/guides">Explore guides <span>↗</span></Link></article>
      <article><span>02 / PLATFORM API</span><h3>API Reference</h3><p>Endpoint and request format documentation for the Orbit API.</p><Link href="/docs/api-reference">Open API reference <span>↗</span></Link></article>
    </div>
  </section>;
}
