import Image from "next/image";
import Link from "next/link";

const capabilities = [
  {
    number: "01",
    title: "Disease surveillance",
    description:
      "Support structured surveillance workflows and the organization of public-health information.",
    status: "Foundation",
  },
  {
    number: "02",
    title: "Outbreak intelligence",
    description:
      "Build a clearer picture of emerging health threats through organized surveillance information.",
    status: "In development",
  },
  {
    number: "03",
    title: "Response coordination",
    description:
      "Support institutions in organizing responsibilities, information and response workflows.",
    status: "Foundation",
  },
];

export default function Home() {
  return (
    <main className="public-home">
      <header className="public-header">
        <Link href="/" className="public-brand" aria-label="Epiqora Africa home">
          <Image src="/epiqora-logo.png" alt="Epiqora Africa — Outbreak Intelligence" width={1536} height={1024} priority className="public-brand-image" />
        </Link>

        <nav className="public-nav" aria-label="Main navigation">
          <a href="#about">About</a>
          <a href="#platform">Platform</a>
          <a href="#vision">Our vision</a>
        </nav>

        <Link href="/login" className="public-nav-cta">
          Institutional sign in <span aria-hidden="true">→</span>
        </Link>
      </header>

      <section className="public-hero">
        <div className="public-hero-copy">
          <div className="public-eyebrow">
            <span /> HEALTH INTELLIGENCE FOR AFRICA
          </div>

          <h1>
            Anticipate outbreaks.
            <span> Protect communities.</span>
          </h1>

          <p className="public-hero-description">
            Building a smarter approach to disease surveillance, outbreak
            intelligence and public-health preparedness across Africa.
          </p>

          <div className="public-hero-actions">
            <a href="#platform" className="public-primary-button">
              Explore the platform <span aria-hidden="true">→</span>
            </a>
            <Link href="/login" className="public-secondary-button">
              Institutional sign in
            </Link>
          </div>

          <div className="public-hero-footnote">
            <span className="public-status-dot" />
            Kenya-first approach. Africa-wide ambition.
          </div>
        </div>

        <div className="public-hero-visual" aria-label="Illustration of connected public-health intelligence">
          <div className="public-orbit public-orbit-one" />
          <div className="public-orbit public-orbit-two" />

          <div className="public-visual-center">
            <span className="public-visual-cross">+</span>
            <strong>EPQ</strong>
            <small>HEALTH INTELLIGENCE</small>
          </div>

          <div className="public-data-card public-data-top">
            <span className="public-data-icon">⌁</span>
            <div>
              <strong>Surveillance</strong>
              <small>Organized health information</small>
            </div>
          </div>

          <div className="public-data-card public-data-bottom">
            <span className="public-data-icon">◎</span>
            <div>
              <strong>Early warning</strong>
              <small>Developing intelligence capabilities</small>
            </div>
          </div>

          <div className="public-visual-caption">
            CONNECTED INFORMATION. INFORMED ACTION.
          </div>
        </div>
      </section>

      <section className="public-principles" aria-label="Platform principles">
        <div>
          <span>01</span>
          <strong>Surveillance</strong>
          <small>Organized information</small>
        </div>
        <div>
          <span>02</span>
          <strong>Intelligence</strong>
          <small>Better understanding</small>
        </div>
        <div>
          <span>03</span>
          <strong>Preparedness</strong>
          <small>Informed coordination</small>
        </div>
      </section>

      <section className="public-about" id="about">
        <div className="public-section-intro">
          <div className="public-eyebrow">WHY EPIQORA</div>
          <h2>
            Better information.
            <span> Stronger preparedness.</span>
          </h2>
        </div>

        <div className="public-about-copy">
          <p>
            Public-health preparedness depends on timely information,
            coordinated institutions and the ability to understand changing
            disease patterns.
          </p>
          <p>
            Epiqora Africa is being developed to bring surveillance information,
            health intelligence and response coordination into a connected
            platform for public-health institutions.
          </p>
        </div>
      </section>

      <section className="public-platform" id="platform">
        <div className="public-section-heading">
          <div>
            <div className="public-eyebrow">THE PLATFORM</div>
            <h2>Built around public-health intelligence.</h2>
          </div>
          <p>
            A growing platform designed to support how institutions organize,
            understand and respond to disease-related information.
          </p>
        </div>

        <div className="public-capability-grid">
          {capabilities.map((capability) => (
            <article className="public-capability-card" key={capability.number}>
              <div className="public-capability-top">
                <span>{capability.number}</span>
                <span className="public-capability-symbol">↗</span>
              </div>
              <h3>{capability.title}</h3>
              <p>{capability.description}</p>
              <div className="public-capability-status">
                {capability.status}
              </div>
            </article>
          ))}
        </div>

        <div className="public-future-note">
          <span className="public-future-icon">✳</span>
          <div>
            <strong>Looking ahead: predictive intelligence</strong>
            <p>
              AI-assisted outbreak prediction and advanced early-warning
              capabilities are part of Epiqora&apos;s development vision. They are
              not presented as operational features at this stage.
            </p>
          </div>
          <span className="public-planned-label">PLANNED</span>
        </div>
      </section>

      <section className="public-workflow" aria-labelledby="workflow-title">
        <div className="public-workflow-heading">
          <div>
            <div className="public-eyebrow">FROM SIGNAL TO ACTION</div>
            <h2 id="workflow-title">A clearer path through complex health information.</h2>
          </div>
          <p>Public-health decisions need more than scattered reports. Epiqora is being shaped around a connected, institution-led workflow.</p>
        </div>
        <div className="public-workflow-steps">
          <article><span className="public-workflow-number">01</span><div className="public-workflow-icon">⌁</div><h3>Bring information together</h3><p>Organize surveillance information in a consistent institutional workspace.</p><small>INFORMATION</small></article>
          <article><span className="public-workflow-number">02</span><div className="public-workflow-icon">◉</div><h3>Understand emerging signals</h3><p>Build the foundations for clearer analysis and responsible early warning.</p><small>INTELLIGENCE</small></article>
          <article><span className="public-workflow-number">03</span><div className="public-workflow-icon">↗</div><h3>Coordinate informed action</h3><p>Support teams as they organize response responsibilities and next steps.</p><small>COORDINATION</small></article>
        </div>
        <div className="public-workflow-footnote"><span>Designed for institutional oversight</span><span>Human review remains central to consequential decisions</span></div>
      </section>
      <section className="public-vision" id="vision">
        <div className="public-vision-content">
          <div className="public-eyebrow">OUR DIRECTION</div>
          <h2>
            Starting in Kenya.
            <span> Thinking across Africa.</span>
          </h2>
          <p>
            Epiqora&apos;s development begins with the needs and realities of
            Kenya&apos;s public-health environment, with a long-term ambition to
            support stronger disease intelligence and preparedness across
            African communities.
          </p>
          <Link href="/login" className="public-vision-link">
            Access the institutional workspace <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="public-vision-mark" aria-hidden="true">
          <span>EPQ</span>
          <small>KENYA → AFRICA</small>
        </div>
      </section>

      <footer className="public-footer">
        <Link href="/" className="public-brand public-footer-brand">
          <Image src="/epiqora-logo.png" alt="Epiqora Africa — Outbreak Intelligence" width={1536} height={1024} priority className="public-brand-image" />
        </Link>

        <p>Early warning. Informed action.</p>

        <div>
          <span>© 2026 Epiqora Africa</span>
          <Link href="/login">Institutional sign in</Link>
        </div>
      </footer>
    </main>
  );
}
