import "../../styles/rooms/shell.css";
import PersonalSignature from "./PersonalSignature";
import { RoomWebsite } from "./WebsiteMenu";

export default function SiteHeader({
  place,
  current,
  worldHref = "/explore",
  children,
}) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a className="site-mark" href="/" aria-label="Sri — portfolio">
          <PersonalSignature />
        </a>
        {place && (
          <span className="site-place room-tone" data-room={current}>
            <span aria-hidden="true">/</span>
            <strong
              style={
                current ? { viewTransitionName: "room-" + current } : undefined
              }
            >
              {place}
            </strong>
          </span>
        )}
        <nav className="site-nav" aria-label="Site">
          <a
            href="/rooms"
            aria-current={current === "directory" ? "page" : undefined}
          >
            All places
          </a>
          <a
            href="/resume"
            aria-current={current === "resume" ? "page" : undefined}
          >
            Résumé
          </a>
          <a href={worldHref}>Explore</a>
          <RoomWebsite current={current} />
        </nav>
        {children && <div className="site-tools">{children}</div>}
      </div>
    </header>
  );
}
