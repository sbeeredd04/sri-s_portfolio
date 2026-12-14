import UiIcon from "./UiIcon";
import ContactComposer from "./ContactComposer";
import { history } from "../../json/personal";
import { portfolioRepositories } from "../../lib/portfolio-projects";

import { xProfile, xPosts } from "../../lib/social-posts.mjs";
import { externalFieldnotes } from "../../lib/fieldnotes.mjs";

const role = history[0];

const postcards = [
  {
    id: "linkedin",
    href: "https://linkedin.com/in/sriujjwal",
    network: "LinkedIn",
    handle: "in/sriujjwal",
    stamp: "/official/linkedin-white.webp",
    line: "Work, people, and the conversations around what I build.",
    detail: `${role.role} · ${role.name}`,
    external: true,
  },
  {
    id: "github",
    href: "https://github.com/sbeeredd04",
    network: "GitHub",
    handle: "@sbeeredd04",
    stamp: "/official/github-white.svg",
    line: "The code behind the projects. Experiments in progress, too.",
    detail: `${portfolioRepositories.length} projects here link to their code · ${portfolioRepositories
      .slice(0, 3)
      .map((p) => p.name)
      .join(", ")}`,
    external: true,
  },
  {
    id: "email",
    href: "mailto:srisubspace@gmail.com",
    network: "Email",
    handle: "srisubspace@gmail.com",
    line: "Ideas, collaborations, or a good conversation.",
    detail: "San Francisco, California",
  },
];

function BayStamp() {
  return (
    <svg className="bay-stamp" viewBox="0 0 110 105" aria-hidden="true">
      <g fill="none" stroke="currentColor">
        <path d="M6 6H104V99H6Z" strokeWidth="2" />
        <path d="M10 10H100V95H10Z" />
        <circle cx="67" cy="38" r="18" fill="currentColor" />
        <path d="M12 59l14-9 12 6 12-4 11 5 14-3 6-4 18 6" opacity=".6" />
        <path
          d="M12 66h86M12 69h86M32 24v52m6-52v52M83 41v29m4-29v29"
          strokeWidth="2.7"
        />
        <path
          d="M32 28h6m-6 8h6m-6 9h6m-6 9h6m-6 8h6M83 47h4m-4 8h4m-4 7h4M12 56Q26 48 32 29h6Q62 74 83 47H87q5 8 11 10"
          strokeWidth="2"
        />
        <path d="M17 53v12m5-16v16m5-25v25m17-26v26m5-20v20m6-14v14m6-10v10m6-8v8m6-10v10m5-13v13m15-12v12" />
        <path d="M12 74h14m15 0h33m6 0h18M20 78h40m7 0h14m-69 4h25m3 0h56M23 86h44m13 0h15m-83 4h86" />
        <path
          d="M17 23q5-2 7 2q2-5 7-4m9-4q4 0 5 3q2-4 6-4"
          strokeWidth="1.6"
        />
      </g>
    </svg>
  );
}

function Post({ post, type }) {
  const platform = post.platform ?? "LinkedIn";
  return (
    <a
      className="pinned-post"
      aria-label={
        post.title +
        " on " +
        platform +
        ", " +
        post.dateLabel +
        " (opens in a new tab)"
      }
      data-type={type}
      href={post.href}
      target="_blank"
      rel="noopener noreferrer"
    >
      <small>
        {platform} / <time dateTime={post.date}>{post.dateLabel}</time>
      </small>
      {type === "lead" ? <BayStamp /> : <UiIcon size={18} />}
      <strong>{post.title}</strong>
      <span>{post.summary}</span>
      {type === "lead" && (
        <b>
          Read on X <UiIcon size={15} />
        </b>
      )}
    </a>
  );
}

function Pinboard() {
  const [featured, ...notes] = xPosts;
  return (
    <div className="pinboard">
      <header className="post-heading">
        <h2>
          Social <em>posts</em>
        </h2>
        <a href={xProfile} target="_blank" rel="noopener noreferrer">
          @srisubspace on X <UiIcon />
        </a>
      </header>
      <section
        className="post-sheets"
        aria-label="Selected posts from X and LinkedIn"
      >
        <Post post={featured} type="lead" />
        <div className="short-posts">
          {notes.map((post) => (
            <Post key={post.id} post={post} type="note" />
          ))}
        </div>
        {externalFieldnotes.map((post) => (
          <Post key={post.id} post={post} type="article" />
        ))}
      </section>
      <ul className="postcards">
        {postcards.map((card) => (
          <li key={card.id} data-card={card.id}>
            <a
              href={card.href}
              {...(card.external
                ? { target: "_blank", rel: "noreferrer" }
                : {})}
            >
              <span className="postcard-pin" aria-hidden="true" />
              <span className="postcard-stamp" aria-hidden="true">
                {card.stamp ? (
                  <img src={card.stamp} width="26" height="26" alt="" />
                ) : (
                  "@"
                )}
              </span>
              <span className="postcard-network">{card.network}</span>
              <strong className="postcard-handle">
                {card.handle.indexOf("@") > 0 ? (
                  <>
                    {card.handle.split("@")[0]}@<wbr />
                    {card.handle.split("@")[1]}
                  </>
                ) : (
                  card.handle
                )}
              </strong>
              <span className="postcard-line">{card.line}</span>
              <span className="postcard-detail">{card.detail}</span>
              <span className="postcard-go" aria-hidden="true">
                <UiIcon name={card.external ? "arrow" : "arrowRight"} />
              </span>
              {card.external && (
                <span className="sr-only"> (opens in a new tab)</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Correspondence() {
  return (
    <div className="correspondence">
      <p className="eyebrow">SOMETHING GOOD COULD START HERE</p>
      <h2>Pull up a chair.</h2>
      <p className="app-lead">
        An idea, a project, a detail you can’t stop thinking about. I like
        talking to people who want to make something.
      </p>
      <div className="letter-desk">
        <ContactComposer />
        <aside className="letter-margin" aria-label="A useful first hello">
          <h3>A useful first hello</h3>
          <p>
            Tell me what you’re thinking about, who it’s for, and what you’d
            like to explore together. It doesn’t have to be perfectly formed.
          </p>
        </aside>
      </div>
      <p className="letter-elsewhere">
        Rather write elsewhere?{" "}
        <a href="mailto:srisubspace@gmail.com">srisubspace@gmail.com</a> ·{" "}
        <a
          href="https://linkedin.com/in/sriujjwal"
          target="_blank"
          rel="noreferrer"
        >
          LinkedIn <UiIcon />
        </a>
      </p>
    </div>
  );
}

export default function Connections({ collaboration = false }) {
  return collaboration ? <Correspondence /> : <Pinboard />;
}
