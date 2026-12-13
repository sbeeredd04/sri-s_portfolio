import PersonalSignature from "../../components/personal/PersonalSignature";
import { foundryReturn } from "../../lib/night-line.mjs";
import { notFound } from "next/navigation";
import {
  portfolioProject,
  portfolioProjects,
} from "../../lib/portfolio-projects";
import "../../styles/portfolio.css";
import UiIcon from "../../components/personal/UiIcon";
import { projectFollowups } from "../../lib/work-history.mjs";

export function generateStaticParams() {
  return portfolioProjects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const project = portfolioProject((await params).slug);
  return project
    ? {
        title: `${project.name} — Sri Ujjwal Reddy`,
        description: project.description,
      }
    : {};
}

export default async function ProjectPage({ params, searchParams }) {
  const project = portfolioProject((await params).slug);
  if (!project) notFound();
  const paramsQuery = await searchParams;
  const { q } = paramsQuery;
  const directory = foundryReturn(paramsQuery);
  const followup = projectFollowups[project.slug];
  const query = typeof q === "string" && q ? `q=${encodeURIComponent(q)}` : "";
  const catalogHref = `/${query ? `?${query}` : ""}#catalog-${project.slug}`;
  const studioHref = query
    ? `${project.simulationHref}&${query}`
    : project.simulationHref;

  return (
    <main className="portfolio portfolio-project">
      <header className="portfolio-header">
        <a className="portfolio-signature" href="/" aria-label="Sri Ujjwal Reddy, portfolio home"><PersonalSignature /></a>
        <nav aria-label="Portfolio">
          <a href={directory || catalogHref}><UiIcon name="arrowLeft" /> {directory ? "Back to Foundry" : "All work"}</a>
          <a href="/resume">Résumé</a>
        </nav>
      </header>
      <article className="portfolio-intro">
        <p className="portfolio-kicker">{project.category}</p>
        <h1>{project.name}</h1>
        <p>{project.description}</p>
        <ul className="portfolio-actions">
          <li>
            <a className="portfolio-button" id="enter-project-studio" href={studioHref}>
              Enter simulation <UiIcon name="arrow" />
            </a>
          </li>
          {project.demo && (
            <li>
              <a href={project.demo.url}>{project.demo.label}</a>
            </li>
          )}
          {project.url && (
            <li>
              <a href={project.url}>Project source</a>
            </li>
          )}
          <li>
            <a href={`/rooms/work#project-${project.slug}`}>
              Read in the work index
            </a>
          </li>
        </ul>
        {project.story?.map(({ title, body }) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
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
      </article>
    </main>
  );
}
