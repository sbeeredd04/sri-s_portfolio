import { portfolioProject } from "../../lib/portfolio-projects";
import { factorySkills } from "../../projects/[slug]/factory-skills.mjs";
import { projectSite } from "../../lib/project-sites.mjs";
import UiIcon from "./UiIcon";
import s from "./SelectedWork.module.css";

const selection = [
  {
    slug: "software-factory",
    field: "Harness engineering",
    cover: "test-bench",
    summary:
      "I built a verifier that runs an agent’s test twice. Can it catch the bug before the fix and pass after it?",
    action: `Explore ${factorySkills.length} skills`,
    target: "/projects/software-factory#factory-skills",
  },
  {
    slug: "aether",
    field: "AI interfaces",
    cover: "aether-light",
    summary:
      "I wanted to follow two ideas from the same message. In Aether I can split a chat and keep both threads in view.",
    action: "Open Aether",
    target: new URL("/", projectSite("aether").href).href,
  },
  {
    slug: "mesa",
    field: "Spatial design",
    cover: "mesa-exhibit",
    summary:
      "I helped turn a room of books into a 3D museum kiosk. Visitors pick a book to step into a piece of Arizona history.",
    action: "See the walkthrough",
    target: "/rooms/work?idea=mesa#foundry-desk",
  },
];

export default function SelectedWork() {
  return (
    <section className={s.selection} id="factory" aria-labelledby="work-title">
      <header className={s.heading}>
        <h2 id="work-title">
          Selected <em>work</em>
        </h2>
        <nav aria-label="Portfolio">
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
          <a href="#projects">
            All projects <UiIcon name="chevronDown" />
          </a>
        </nav>
      </header>
      <div className={s.gallery}>
        {selection.map(({ slug, cover, field, summary, action, target }) => {
          const project = portfolioProject(slug);
          return (
            <article key={slug} className={s.piece}>
              <a className={s.study} href={project.href} data-sound="open">
                <div className={s.plate}>
                  <img
                    loading="lazy"
                    decoding="async"
                    alt=""
                    width="600"
                    height="450"
                    src={`/portfolio/${cover}.svg`}
                  />
                </div>
                <div className={s.caption}>
                  <span>{field}</span>
                  <span>{project.year}</span>
                </div>
                <h3>
                  {project.name} <UiIcon size={21} />
                </h3>
              </a>
              <p>{summary}</p>
              <a
                className={s.action}
                href={target}
                data-sound="open"
                {...(target.startsWith("https:")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
              >
                {action}{" "}
                <UiIcon
                  size={15}
                  name={target.startsWith("https:") ? "arrow" : "arrowRight"}
                />
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
}
