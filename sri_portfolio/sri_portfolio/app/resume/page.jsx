import SiteHeader from "../components/personal/SiteHeader";
import { pageMetadata } from "../lib/page-metadata.mjs";
import resume from "./resume.json";
import "./resume.css";

export const metadata = pageMetadata({
  title: "Résumé — Sri Ujjwal Reddy",
  description:
    "Founding Engineer at Offseason. AI agents, harness engineering, research and selected projects. Download the one-page résumé.",
  path: "/resume",
});

const { experience, projects, leadership, award, skills, education } = resume;

export default function ResumePage() {
  return (
    <div className="resume-page">
      <SiteHeader current="resume" place="Résumé" />
      <main className="resume-paper">
        <header>
          <div className="resume-actions">
            <a
              className="resume-download"
              href="/sri_resume.pdf"
              download="Sri-Ujjwal-Reddy-Resume.pdf"
            >
              Download PDF <span aria-hidden="true">↓</span>
            </a>
            <a href="/sri_resume.pdf" target="_blank" rel="noreferrer">
              View one page <span aria-hidden="true">↗</span>
            </a>
          </div>
          <h1>{resume.name}</h1>
          <p className="resume-intro">
            Founding Engineer at Offseason. I build AI agents and the harnesses
            that help them use tools, pause for approval and check their work.
          </p>
          <div className="resume-contact">
            <span>{resume.location}</span>
            <a href={`mailto:${resume.email}`}>{resume.email}</a>
            <a href={resume.github}>GitHub ↗</a>
            <a href={resume.linkedin}>LinkedIn ↗</a>
          </div>
        </header>
        <section>
          <h2>Experience</h2>
          {experience.map((entry) => (
            <article key={entry.name}>
              <div className="resume-row">
                <h3>{entry.name}</h3>
                <span>{entry.period}</span>
              </div>
              <strong>{entry.role}</strong>
              <ul>
                {entry.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>
        <section>
          <h2>Selected projects</h2>
          {projects.map((project) => (
            <article key={project.name}>
              <div className="resume-row">
                <h3>
                  <a href={project.href}>
                    {project.name} {project.source ? "→" : "↗"}
                  </a>
                </h3>
                {project.source && (
                  <a
                    href={project.source}
                    aria-label={`${project.name} on GitHub`}
                  >
                    GitHub ↗
                  </a>
                )}
              </div>
              <strong>{project.focus}</strong>
              <p>{project.detail}</p>
            </article>
          ))}
        </section>
        <section>
          <h2>Leadership and awards</h2>
          <article>
            <div className="resume-row">
              <h3>{leadership.name}</h3>
              <span>{leadership.period}</span>
            </div>
            <strong>{leadership.role}</strong>
            <p>{leadership.detail}</p>
          </article>
          <article>
            <div className="resume-row">
              <h3>
                <a href={award.href}>{award.name} →</a>
              </h3>
              <a href={award.source}>Team project ↗</a>
            </div>
            <p>{award.result}</p>
          </article>
        </section>
        <section>
          <h2>Technical skills</h2>
          {skills.map(([label, tools]) => (
            <p key={label}>
              <strong>{label}</strong> {tools}
            </p>
          ))}
        </section>
        <section>
          <h2>Education</h2>
          <article>
            <div className="resume-row">
              <h3>{education.name}</h3>
              <span>{education.period}</span>
            </div>
            <p>{education.degree}</p>
          </article>
        </section>
        <footer>
          <a href="/rooms/work">All projects and hackathons →</a>
          <a href="/rooms/journey">Experience and education →</a>
        </footer>
      </main>
    </div>
  );
}
