import PersonalSignature from "./PersonalSignature";
import Image from "next/image";
import {
  portfolioCollections,
  portfolioProject,
} from "../../lib/portfolio-projects";
import PortfolioSimulationPreview from "./PortfolioSimulationPreview";
import PortfolioCatalog from "./PortfolioCatalog";
import AetherSample from "./AetherSample";
import HarnessIndex from "./HarnessIndex";
import { factorySkills } from "../../projects/[slug]/factory-skills.mjs";
import { skillAreas } from "../../lib/skill-evidence.mjs";
import s from "./HarnessIndex.module.css";
import HarnessStoryLink from "./HarnessStoryLink";
import UiIcon from "./UiIcon";
import "../../styles/portfolio.css";

const harnessProjects = skillAreas
  .find((area) => area.id === "harness")
  .projects.map(({ slug, name, href, harness, url }) => ({
    slug,
    name,
    href,
    harness,
    url,
  }));

const notes = [
  {
    room: "about",
    title: "A little about me",
    description: "The people, communities, and interests behind my work.",
    art: "about-sketchbook",
  },
  {
    room: "writing",
    title: "The writing room",
    description: "Notes on AI systems, engineering, and life between projects.",
    art: "writing-notebook",
  },
  {
    room: "socials",
    title: "Around the internet",
    description: "Find my code, posts, and the places I keep in touch.",
    art: "conversation-board",
  },
  {
    room: "contact",
    title: "Say hello",
    description:
      "Have an idea or something you’re working through? I’d love to hear it.",
    art: "postmarked-letter",
  },
];

export default function Portfolio({
  initialQuery,
  initialPreview,
  catalogOnly = false,
}) {
  return (
    <main
      id={catalogOnly ? "work" : undefined}
      className={`portfolio portfolio-home ${catalogOnly ? s.archive : ""}`}
    >
      {!catalogOnly && (
        <header className="portfolio-header">
          <a
            className="portfolio-signature"
            href="#night-line"
            aria-label="Back to the island"
          >
            <PersonalSignature />
          </a>
          <nav aria-label="Portfolio">
            <a href="#work">Work</a>
            <a href="/rooms/writing">Writing</a>
            <a href="/resume">Résumé</a>
            <a href="/rooms/contact">Contact</a>
          </nav>
        </header>
      )}
      {catalogOnly ? (
        <section
          id="factory"
          className={s.factory}
          aria-label="Harness engineering"
        >
          <header>
            <span>Harness engineering</span>
            <span>{harnessProjects.length} projects</span>
          </header>
          <HarnessIndex
            projects={harnessProjects}
            pluginCount={factorySkills.length}
          />
          <nav aria-label="Portfolio">
            <a href="#projects">
              All projects <UiIcon name="chevronDown" />
            </a>
            <a href="/rooms/skills">
              Skills <UiIcon />
            </a>
            <a href="/rooms/journey">
              Experience <UiIcon />
            </a>
            <a href="/story">
              My story <UiIcon />
            </a>
            <a href="/resume">
              Résumé <UiIcon />
            </a>
            <a href="#home">
              Back to the bay <UiIcon name="chevronUp" />
            </a>
          </nav>
        </section>
      ) : (
        <section className="portfolio-intro portfolio-hero">
          <div className="portfolio-hero-copy">
            <p className="portfolio-kicker">
              Sri Ujjwal Reddy · Founding Engineer at Offseason
            </p>
            <h1>
              I specialize in <span>harness engineering.</span>
            </h1>
            <p>
              I build the software that gives AI agents context and tools, and
              gives people a way to check their work. <HarnessStoryLink />
            </p>
            <AetherSample demoHref={portfolioProject("aether").demo.url} />
          </div>
          <PortfolioSimulationPreview initialPreview={initialPreview} />
        </section>
      )}
      <PortfolioCatalog
        collections={portfolioCollections}
        embedded={catalogOnly}
        initialQuery={initialQuery}
      >
        <section
          className="portfolio-notes"
          aria-labelledby="portfolio-notes-heading"
        >
          <h2 id="portfolio-notes-heading">Away from the workbench</h2>
          <ul>
            {notes.map(({ room, title, description, art }) => (
              <li key={room} data-note={room}>
                <a href={`/rooms/${room}`}>
                  <div className="portfolio-note-preview">
                    <Image
                      src={`/portfolio/${art}.webp`}
                      alt=""
                      fill
                      sizes="(max-width: 639px) 90vw, (max-width: 1099px) 45vw, 275px"
                    />
                  </div>
                  <div className="portfolio-note-copy">
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <UiIcon className="portfolio-note-arrow" name="arrow" />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </PortfolioCatalog>
      {catalogOnly && (
        <div className={s.play}>
          <div>
            <h2>How I got here</h2>
            <p>
              In Aether I wanted to try two ideas in one conversation without
              losing the original thread. Pick a plan and see how the answers
              branch.
            </p>
            <HarnessStoryLink />
          </div>
          <AetherSample demoHref={portfolioProject("aether").demo.url} />
        </div>
      )}
      <footer className="portfolio-footer">
        <a href="/story">
          Read the whole story <UiIcon name="arrow" />
        </a>
      </footer>
    </main>
  );
}
