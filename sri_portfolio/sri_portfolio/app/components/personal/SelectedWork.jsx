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
      "My verifier checks that a new test catches the original bug. If the test passes on both versions, the fix still needs proof.",
    action: `Explore ${factorySkills.length} skills`,
    target: "/projects/software-factory#factory-skills",
  },
  {
    slug: "aether",
    field: "AI interfaces",
    cover: "aether-light",
    summary:
      "I built a canvas where I can branch a conversation from any message and compare the answers side by side.",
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
    <section
      className={s.selection}
      id="factory"
      tabIndex={-1}
      aria-labelledby="work-title"
    >
      <header className={s.heading}>
        <h2 id="work-title">
          Selected <em>work</em>
        </h2>
        <a className={s.visit} href="/explore?place=foundry">
          <svg
            viewBox="0 0 246 68"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="63" cy="25" r="15" fill="#df7946" stroke="none" />
            <path
              d="M1 51h243m-230 4h48m11 0h128m9 0h21M43 60h35m22 0h91m-66 4h37"
              opacity=".48"
            />
            <g stroke="#963e27">
              <path d="M5 42h102M9 42Q20 35 31 15M31 15Q61 61 91 11q8 17 22 25" />
              <path strokeWidth="2.6" d="M31 13v37m60-41v40" />
              <path
                strokeWidth="1"
                d="M15 37v5m5-10v10m5-17v17m12-19v19m6-13v13m6-9v9m6-7v7m6-6v6m6-7v7m6-10v10m6-15v15m6-22v22m12-19v19m6-12v12"
              />
            </g>
            <path
              fill="var(--paper)"
              d="M106 51V29l29-16v13l30-17v14l30-16v44z"
            />
            <path d="M111 50V32l19-10v28m10 0V29l20-11v32m10 0V26l20-10v34m-74-20v20m6-23v23m24-24v24m7-27v27m24-28v28m6-30v30M111 37h19m10-3h20m10-3h20" />
            <path
              strokeWidth="2"
              d="M217 50q-4-17 3-29m-4 12-9-6m9 14 10-11m-25 20 7-4 6 1 7-3 11 6"
            />
            <path
              fill="currentColor"
              d="M202 26q8-8 18-6 8-5 18 0-12 4-23 3-4 5-13 3Zm17 6q5-6 16-4-5 4-16 4Z"
            />
            <path d="M11 10q3-2 6 2 2-5 6-4m49 3q2-2 5 1 0-4 5-4" />
          </svg>
          Visit the Foundry <UiIcon name="arrowRight" />
        </a>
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
