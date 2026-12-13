"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { claimMedia, releaseMedia } from "../../lib/media-focus.mjs";
import {
  createWebsiteMonitorSession,
  websiteMonitorConfig,
  websiteMonitorViewport,
  websiteSandbox,
} from "../../lib/project-website-monitor.mjs";
import styles from "./ProjectWebsiteMonitor.module.css";

function ActiveWebsiteMonitor({ config }) {
  const [open, setOpen] = useState(false);
  const owner = useId(),
    session = useRef(null),
    launch = useRef(null),
    closeButton = useRef(null);
  const phone = useThree((state) => state.size.width < 720);
  const viewport = websiteMonitorViewport(config.surface, phone);
  const restoreFocus = () =>
    requestAnimationFrame(() => launch.current?.focus());
  useEffect(() => {
    const current = createWebsiteMonitorSession({
      owner,
      events: window,
      visibility: document,
      claim: claimMedia,
      release: releaseMedia,
      onChange: setOpen,
      onEscape: restoreFocus,
    });
    session.current = current;
    return () => {
      current.dispose();
      session.current = null;
    };
  }, [owner]);
  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);
  const stop = (event) => event.stopPropagation();
  return (
    <group position={config.surface.center}>
      {open && (
        <Html
          transform
          distanceFactor={viewport.distanceFactor}
          occlude
          zIndexRange={[24, 20]}
          style={{ width: viewport.width, height: viewport.height }}
        >
          <iframe
            className={styles.frame}
            src={config.url}
            title={`${config.label} — live project website`}
            aria-description={config.note}
            width={viewport.width}
            height={viewport.height}
            sandbox={websiteSandbox}
            referrerPolicy="strict-origin-when-cross-origin"
            onPointerDown={stop}
            onWheel={stop}
          />
        </Html>
      )}
      {/* Screen-space controls keep a 44px touch target at every camera distance.
          They remain outside the cross-origin document, including if it refuses framing. */}
      <Html
        center
        position={[0, config.surface.size[1] / 2 + 0.22, 0.01]}
        occlude
        zIndexRange={[26, 25]}
      >
        <div
          className={styles.controls}
          role="group"
          aria-label={`${config.label} website controls`}
          onPointerDown={stop}
          onClick={stop}
          onWheel={stop}
          onKeyDown={stop}
        >
          {open ? (
            <button
              type="button"
              autoFocus
              ref={closeButton}
              onClick={() => {
                session.current?.close();
                restoreFocus();
              }}
            >
              Close live site
            </button>
          ) : (
            <button
              type="button"
              ref={launch}
              onClick={() => session.current?.activate()}
            >
              Open live site
            </button>
          )}
          <a
            href={config.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${config.label} in a new tab`}
            title={config.note}
          >
            Full size ↗
          </a>
        </div>
      </Html>
    </group>
  );
}

export default function ProjectWebsiteMonitor({ id, websiteActive = false }) {
  const config = websiteMonitorConfig(id);
  // Removing this child closes its session and unmounts the network frame.
  return websiteActive && config ? (
    <ActiveWebsiteMonitor key={id} config={config} />
  ) : null;
}
