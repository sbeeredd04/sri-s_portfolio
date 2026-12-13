import { projectSite } from "../../lib/project-sites.mjs";
import UiIcon from "./UiIcon";

export default function ProjectSiteLink({ project, className }) {
  const site = projectSite(project);
  if (!site) return null;
  return (
    <a
      className={className}
      href={site.href}
      target="_blank"
      rel="noopener noreferrer"
      data-sound="open"
      aria-label={`Open ${site.name} at ${site.domain} in a new tab`}
    >
      {site.domain} <UiIcon size={14} />
    </a>
  );
}
