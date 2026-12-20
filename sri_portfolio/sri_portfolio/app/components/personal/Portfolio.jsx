import PortfolioNav from "./PortfolioNav";
import PersonalSignature from "./PersonalSignature";
import Image from "next/image";
import {
  portfolioCollections,
  portfolioProject,
} from "../../lib/portfolio-projects";
import PortfolioSimulationPreview from "./PortfolioSimulationPreview";
import PortfolioCatalog from "./PortfolioCatalog";
import AetherSample from "./AetherSample";
import SelectedWork from "./SelectedWork";
import s from "./SelectedWork.module.css";
import HarnessStoryLink from "./HarnessStoryLink";
import UiIcon from "./UiIcon";
import ExploreLink from "./ExploreLink";
import "../../styles/portfolio.css";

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
    title: "Social posts",
    description:
      "On Agent Wars, coding tools and the decisions I leave to people.",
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
        <>
          <PortfolioNav />
          <SelectedWork />
          <div className={s.play}>
            <div className={s.saturday}>
              <h2>
                One Saturday, <em>two plans.</em>
              </h2>
              <p>
                In Aether I can take a conversation in two directions without
                losing the original question. Pick a plan to trace it here.
              </p>
              <svg
                viewBox="0 0 460 160"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path
                  d="M19 85C132 85 80 39 190 39H263 M19 85C145 85 143 125 202 125H250"
                  opacity=".46"
                  strokeDasharray="2 6"
                />
                <circle cx="13" cy="85" r="5" fill="currentColor" />
                <g className={s.pier}>
                  <path
                    pathLength="1"
                    className={s.trace}
                    d="M19 85C132 85 80 39 190 39H263"
                  />
                  <path d="M266 63H431M279 62V43L284 38H322M342 38H381L387 44V63M279 45H323M341 45H387M323 62V28L321 26V21H344V26L342 28V63M321 21L332 6L344 21M332 6V2M327 18L333 11L338 18M322 41H342M328 62V51Q332 43 337 51V62M331 10V17M272 68H337M306 73H390M374 68H416M316 78H356" />
                  <circle cx="332.5" cy="32" r="5" />
                  <path d="M332 29V32L335 33M290 63V53Q294 47 298 53V63M304 63V53Q309 47 313 53V63M351 63V53Q355 47 359 53V63M367 63V53Q371 47 375 53V63M400 54H438L431 61H406Z M406 54V47H433V54M413 46V42H422V46M438 33Q432 27 426 34Q420 28 412 33M370 14Q374 11 379 15Q384 10 390 13" />
                </g>
                <g className={s.museum}>
                  <path
                    pathLength="1"
                    className={s.trace}
                    d="M19 85C145 85 143 125 202 125H250"
                  />
                  <path d="M246 150H377M258 145H364M267 141H354M267 111V106L310 89L354 106V111Z M281 105L310 94L339 105ZM276 112V140M282 112V140M292 112V140M298 112V140M322 112V140M328 112V140M338 112V140M344 112V140M305 140V124Q310 116 315 124V140M381 119H420L417 135Q400 152 385 135ZM419 124Q438 117 428 131Q424 135 417 135M378 144H429M391 115Q387 111 392 107Q397 103 391 99M402 113Q407 109 402 105M236 105L242 97M249 100L255 92M262 94L268 86M365 102L371 94M377 95L383 87M388 91L394 83" />
                </g>
              </svg>
            </div>
            <AetherSample demoHref={portfolioProject("aether").demo.url} />
          </div>
        </>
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
        {catalogOnly ? (
          <nav aria-label="More about Sri" className={s.more}>
            {notes.map(({ room, title }) => (
              <a href={"/rooms/" + room} key={room}>
                {title} <UiIcon size={16} />
              </a>
            ))}
          </nav>
        ) : (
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
        )}
      </PortfolioCatalog>
      <footer className="portfolio-footer">
        <a href="/story">
          My story <UiIcon name="arrow" />
        </a>
        {catalogOnly && (
          <ExploreLink>
            Explore in 3D <UiIcon name="globe" />
          </ExploreLink>
        )}
      </footer>
    </main>
  );
}
