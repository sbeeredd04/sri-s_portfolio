"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { aetherBranches, aetherQuestion } from "../../lib/aether-branches.mjs";
import { replaceWorldHistory } from "../../lib/world-return.mjs";
import UiIcon from "./UiIcon";

export default function AetherSample({ demoHref }) {
  const search = useSearchParams();
  const branch = aetherBranches.find((item) => item.id === search.get("branch"));
  const studio = useRef(null);
  useEffect(() => {
    function restore() {
      if (location.hash === "#aether-sample-studio") studio.current?.focus({ preventScroll: true });
    }
    restore();
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  function select(id) {
    const url = new URL(location.href);
    url.searchParams.set("branch", id);
    replaceWorldHistory(history, url);
  }
  const visit = new URLSearchParams({ project: "aether", from: "sample", branch: branch?.id || "" });
  if (search.get("q")) visit.set("q", search.get("q"));
  function remember(event) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const origin = new URL(location.href);
    origin.hash = "aether-sample-studio";
    replaceWorldHistory(history, origin);
  }
  return (
    <section className="portfolio-aether-sample" aria-labelledby="aether-sample-title">
      <h2 id="aether-sample-title">Try a branch in Aether</h2>
      <p className="portfolio-sample-root">“{aetherQuestion}”</p>
      <div className="portfolio-sample-branches" role="group" aria-label="Choose a conversation branch">
        {aetherBranches.map((item) => (
          <button type="button" key={item.id} aria-pressed={branch === item}
            onClick={() => select(item.id)}>{item.label}</button>
        ))}
      </div>
      <p className="portfolio-sample-answer" aria-live="polite" aria-atomic="true">
        {branch && <span key={branch.id}>{branch.answer}</span>}
      </p>
      {branch && (
        <div className="portfolio-sample-links">
          <a href={demoHref}>Open the Aether workspace <UiIcon name="arrow" size={14} /></a>
          <a ref={studio} id="aether-sample-studio" href={`/simulation?${visit}`} onClick={remember}>
            Visit this branch in 3D <UiIcon name="arrowRight" size={14} />
          </a>
        </div>
      )}
    </section>
  );
}
