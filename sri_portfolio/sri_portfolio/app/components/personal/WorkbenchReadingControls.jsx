"use client";
import { portfolioCollections } from "../../lib/portfolio-projects";

const groups=portfolioCollections.map(({label,items})=>({
  label,items:items.filter(project=>project.studio==="workbench"),
})).filter(group=>group.items.length);

export default function WorkbenchReadingControls({project,leaves,page,onSelect,onTurn,onRead,onBack}) {
  return <section className="folio-tools" aria-label="Workbench notebooks">
    <label>
      <span>Project notebook</span>
      <select id="workbench-project-picker" value={project?.slug || ""} onChange={event=>onSelect(event.target.value)}>
        <option value="">Browse the shelf</option>
        {groups.map(group=><optgroup key={group.label} label={group.label}>
          {group.items.map(item=><option key={item.slug} value={item.slug}>{item.name}</option>)}
        </optgroup>)}
      </select>
    </label>
    {project && <div className="folio-page-controls">
      {leaves.length>1 && <button onClick={onTurn}>Turn page <span aria-hidden="true">↗</span></button>}
      <a href={`/rooms/work#project-${project.slug}`} onClick={event=>{
        if (event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          event.preventDefault();onRead();
        }
      }}>Read project</a>
      {(project.demo?.url || project.url) && <a href={project.demo?.url || project.url} target="_blank" rel="noopener noreferrer" title={project.demo?.label || project.linkLabel}>
        {project.demo?.label || (project.url?.endsWith(".pdf") ? "Open PDF" : project.url?.includes("apps.apple.com") ? "App Store" : "Source")} <span aria-hidden="true">↗</span>
      </a>}
    </div>}
    <span className="sr-only" role="status">{project ? `${project.name}. ${project.status || project.category}. Page ${page+1} of ${leaves.length}. ${leaves[page].title}. ${leaves[page].body}` : "Choose a project notebook."}</span>
    {!project && <button onClick={onBack}>Back to the Foundry</button>}
  </section>;
}
