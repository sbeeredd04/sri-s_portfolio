import PersonalSignature from "../../components/personal/PersonalSignature";
import { pageMetadata } from "../../lib/page-metadata.mjs";
import { itemIds } from "../../lib/tide-items.mjs";
import { foundryReturn, foundryReturnLabel } from "../../lib/night-line.mjs";
import { notFound } from "next/navigation";
import {
  portfolioProject,
  portfolioProjects,
} from "../../lib/portfolio-projects";
import "../../styles/portfolio.css";
import UiIcon from "../../components/personal/UiIcon";
import ProjectSiteLink from "../../components/personal/ProjectSiteLink";
import { projectSite, separateDemo } from "../../lib/project-sites.mjs";
import { projectFollowups } from "../../lib/work-history.mjs";
import s from "./ProjectPage.module.css";
import FactoryRun from "./FactoryRun";
import FactorySkills from "./FactorySkills";
import { factorySkills } from "./factory-skills.mjs";
import f from "./FactoryCase.module.css";

export function generateStaticParams() {
  return portfolioProjects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const project = portfolioProject((await params).slug);
  return project
    ? pageMetadata({
        path: project.href,
        image: {
          url: project.href + "/share",
          width: 1200,
          height: 630,
          alt: project.name + " · Sri Ujjwal Reddy",
        },
        title: `${project.name} — Sri Ujjwal Reddy`,
        description: project.description,
      })
    : {};
}

export default async function ProjectPage({ params, searchParams }) {
  const project = portfolioProject((await params).slug);
  if (!project) notFound();
  const site = projectSite(project);
  const demo = separateDemo(project);
  const paramsQuery = await searchParams;
  const { q } = paramsQuery;
  const directory = foundryReturn(paramsQuery);
  const followup = projectFollowups[project.slug];
  const query = typeof q === "string" && q ? `q=${encodeURIComponent(q)}` : "";
  const catalogHref = `/${query ? `?${query}` : ""}#catalog-${project.slug}`;
  const { slug } = project;
  const factory = slug === "software-factory";
  const chapters = project.story?.map(({ title, body }) => (
    <section key={title}>
      <h2>{title}</h2>
      <p>{body}</p>
    </section>
  ));
  const exhibit =
    slug === "gitcue"
      ? "/explore?place=foundry&camera=desk&stop=workshop"
      : itemIds("foundry").includes(slug)
        ? "/explore?place=foundry&camera=desk&item=" + slug
        : itemIds("after-hours", "stage").includes(slug)
          ? "/explore?place=after-hours&camera=desk&stop=stage&item=" + slug
          : null;
  const studioHref = query
    ? `${project.simulationHref}&${query}`
    : project.simulationHref;

  return (
    <main className="portfolio portfolio-project">
      <header className="portfolio-header">
        <a
          className="portfolio-signature"
          href="/"
          aria-label="Sri Ujjwal Reddy, portfolio home"
        >
          <PersonalSignature />
        </a>
        <nav aria-label="Portfolio">
          <a href={directory || catalogHref}>
            <UiIcon name="arrowLeft" />{" "}
            {directory ? foundryReturnLabel(paramsQuery) : "All work"}
          </a>
          <a href="/resume">Résumé</a>
        </nav>
      </header>
      <article
        className={factory ? `portfolio-intro ${f.factory}` : "portfolio-intro"}
      >
        <header>
          <p className="portfolio-kicker">
            {project.category}
            {project.year && ` · ${project.year}`}
          </p>
          <h1>{project.name}</h1>
          <p>{project.description}</p>
          {!!project.stack?.length && (
            <ul className={s.stack} aria-label="Tools used">
              {project.stack.map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          )}
          {site && (
            <aside className={s.live} aria-label="Project website">
              <ProjectSiteLink project={project} className={s.site} />
              <p>{site.hint}</p>
            </aside>
          )}
          <ul className={s.sources}>
            {factory && (
              <li>
                <a className={f.jump} href="#factory-skills">
                  Explore {factorySkills.length} skills{" "}
                  <UiIcon name="arrowRight" />
                </a>
              </li>
            )}
            {demo && (
              <li>
                <a href={demo.url} target="_blank" rel="noopener noreferrer">
                  {demo.label} <UiIcon />
                </a>
              </li>
            )}
            {project.url && (
              <li>
                <a href={project.url} target="_blank" rel="noopener noreferrer">
                  {project.linkLabel || "Source on GitHub"} <UiIcon />
                </a>
              </li>
            )}
            {project.sourceUrl && project.sourceUrl !== project.url && (
              <li>
                <a
                  href={project.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {project.sourceLabel || "Project source"} <UiIcon />
                </a>
              </li>
            )}
            {exhibit && (
              <li>
                <a id="enter-project-studio" href={exhibit}>
                  {slug === "gitcue"
                    ? "Try the GitCue review in 3D"
                    : "Visit in 3D"}{" "}
                  <UiIcon />
                </a>
              </li>
            )}
            {factory && (
              <li>
                <a href="/fieldnotes/proof-of-a-fix">
                  Test a search fix <UiIcon />
                </a>
              </li>
            )}
            <li>
              <a href={`/rooms/work#project-${project.slug}`}>
                Read in the work index
              </a>
            </li>
          </ul>
        </header>
        {factory ? (
          <>
            <FactoryRun />
            <div className={f.story}>{chapters}</div>
            <FactorySkills />
          </>
        ) : (
          chapters
        )}
        {followup && (
          <ul className="portfolio-actions">
            <li>
              <a className="portfolio-button" href={followup[1]}>
                {followup[0]} <UiIcon />
              </a>
            </li>
            <li>
              <a href="/rooms/work#foundry-timeline">Project timeline</a>
            </li>
          </ul>
        )}
        {!factory && (
          <p>
            <a href={studioHref}>
              Archive · Earlier 3D demo <UiIcon />
            </a>
          </p>
        )}
      </article>
    </main>
  );
}
