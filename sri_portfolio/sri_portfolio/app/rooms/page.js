import Motif from "../components/personal/RoomMotif";
import { readingSections } from "../lib/world-story.mjs";
import { pageMetadata } from "../lib/page-metadata.mjs";
import SiteHeader from "../components/personal/SiteHeader";
import { allProjects, history, toolkit } from "../json/personal";
import { discoveries } from "../lib/discoveries.mjs";
export const metadata = pageMetadata({
  title: "All places — Sri Ujjwal Reddy",
  description:
    "Open the work, music, stories and conversations in Sri’s world, each in its own place.",
  path: "/rooms",
});
const groups = [
  { name: "Work & experience", ids: ["work", "journey", "skills"] },
  { name: "Away from the desk", ids: ["about", "music", "notes"] },
  {
    name: "Writing & contact",
    ids: ["writing", "socials", "contact", "discoveries"],
  },
];
const order = groups.flatMap((group) => group.ids);
// A short, factual label per door, counted from the same data the rooms use.
const status = {
  work: `${allProjects.length} entries`,
  journey: `${history.length} places`,
  skills: `${toolkit.length} skill groups`,
  music: "Music & TV",
  discoveries: `${discoveries.length} to find`,
};
export default function RoomDirectory() {
  return (
    <div className="room-directory">
      <SiteHeader place="All places" current="directory" />
      <main>
        <div className="directory-intro">
          <span className="eyebrow">SRI UJJWAL REDDY / AN INDEX</span>
          <h1>
            All my work,
            <br />
            <em>and a little more.</em>
          </h1>
          <p>
            I build AI systems in San Francisco. Start with the projects, or
            browse the music, photographs and notes I collect along the way.
          </p>
        </div>
        {groups.map((g, gi) => (
          <section key={g.name} aria-labelledby={`chapter-${gi}`}>
            <div className="directory-chapter">
              <span>0{gi + 1}</span>
              <h2 id={`chapter-${gi}`}>{g.name}</h2>
            </div>
            <ol>
              {g.ids.map((id) => {
                const r = readingSections.find((s) => s.id === id);
                const n = order.indexOf(id) + 1;
                return (
                  <li key={id} data-room={id} className="room-tone">
                    <a href={`/rooms/${id}`}>
                      <span className="door-plate" aria-hidden="true">
                        <span>{String(n).padStart(2, "0")}</span>
                        <Motif id={id} />
                      </span>
                      <span className="door-text">
                        <strong style={{ viewTransitionName: "room-" + id }}>
                          {r.name}
                        </strong>
                        <span className="door-caption">{r.caption}</span>
                      </span>
                      {status[id] && (
                        <span className="door-status">{status[id]}</span>
                      )}
                      <span className="door-arrow" aria-hidden="true">
                        →
                      </span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </main>
      <footer>
        <a href="/story">Read everything on one page →</a>
        <span>Sri Ujjwal Reddy · San Francisco</span>
      </footer>
    </div>
  );
}
