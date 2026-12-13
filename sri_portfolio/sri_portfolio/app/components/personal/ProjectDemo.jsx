"use client";
import UiIcon from "./UiIcon";
import { projectDemos } from "../../json/project-demos.mjs";
import { projectSite } from "../../lib/project-sites.mjs";
import ProjectSiteLink from "./ProjectSiteLink";
import RemoteVideo from "./RemoteVideo";
export default function ProjectDemo({ id, name, siteLinked = false }) {
  const demo = projectDemos[id];
  const site = projectSite(id);
  if (site && !demo?.video)
    return (
      <section className="project-demo" aria-label={`${name} website`}>
        <span className="eyebrow">
          {siteLinked ? "WHAT TO TRY" : "PROJECT WEBSITE"}
        </span>
        <p>{site.hint}</p>
        {!siteLinked && <ProjectSiteLink project={id} />}
      </section>
    );
  if (!demo) return null;
  return (
    <section className="project-demo" aria-label={`Demonstration of ${name}`}>
      <span className="eyebrow">SEE IT IN ACTION · {demo.kind}</span>
      <p>{demo.note}</p>
      {demo.video ? (
        <RemoteVideo
          video={demo.video}
          title={`${name} original demo`}
          label={demo.label}
        />
      ) : (
        <a href={demo.url} target="_blank" rel="noreferrer">
          {demo.label} <span className="sr-only">for {name}</span> <UiIcon />
        </a>
      )}
    </section>
  );
}
