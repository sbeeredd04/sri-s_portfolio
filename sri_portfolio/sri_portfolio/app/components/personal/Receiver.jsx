"use client";

import { useEffect, useRef, useState } from "react";
import {
  channels,
  compareSearch,
  channelIndex,
  dialPosition,
} from "../../lib/receiver.mjs";
import { worldTime } from "../../lib/world-time.mjs";
import { glyphBeat } from "../../lib/interaction-sound.mjs";
import "../../styles/morph-heading.css";
import { factorySkills } from "../../projects/[slug]/factory-skills.mjs";
import { RoomWebsite } from "./WebsiteMenu";
import PersonalSignature from "./PersonalSignature";
import { SocialLinks } from "./TideShelf";
import ChapterTrack from "./ChapterTrack";
import SignalBay from "./SignalBay";
import ArrivalSignal from "./ArrivalSignal";
import ExploreLink from "./ExploreLink";
import UiIcon from "./UiIcon";
import useReceiverSound from "./useReceiverSound";
import s from "./Receiver.module.css";

const icons = [
  "M2 19h20M6 19V5m12 14V5M2 15Q4 12 6 7Q12 20 18 7Q20 12 22 15M10 13v6m4-6v6",
  "M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18",
  "M2 10v4M6 6v12m4-15v18m4-13v8m4-11v14m4-9v4",
  "M5 3h13a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V4ZM8 3v18m4-13h5m-5 4h3",
];

function Workbench() {
  const [spaces, setSpaces] = useState(false);
  const result = compareSearch(spaces);
  return (
    <div className={s.test}>
      <div>
        Search for <strong>“{result.query.replaceAll(" ", "␣")}”</strong>
      </div>
      <div className={s.outputs} aria-live="polite">
        <span>
          Original{" "}
          <b data-fail={result.caught}>{result.caught ? "✕ Fail" : "✓ Pass"}</b>
        </span>
        <span>
          Patched <b>✓ Pass</b>
        </span>
      </div>
      <div className={s.result} role="status">
        {result.caught
          ? "The test catches the original bug."
          : "Both pass. The test misses the bug."}
      </div>
      <button
        type="button"
        data-sound={spaces ? "press" : "confirm"}
        onClick={() => setSpaces(!spaces)}
      >
        {spaces ? "Remove spaces" : "Add spaces"}
        <UiIcon name="arrowRight" size={16} />
      </button>
    </div>
  );
}
function Record({ active }) {
  return (
    <div className={s.music}>
      <div className={s.disc} aria-hidden="true">
        <i />
      </div>
      <div className={s.track}>
        <ChapterTrack active={active} />
      </div>
    </div>
  );
}
function Notes() {
  const [checked, setChecked] = useState(false);
  return (
    <div className={s.notes}>
      <code>
        .spanArt {"{"} animation: trace 1.45s… {"}"}
      </code>
      <div aria-live="polite">
        {checked ? (
          <>
            <del>One infinite animation</del>
            <ins>
              No element used this rule. I removed it and its keyframes. The
              tests still passed.
            </ins>
          </>
        ) : (
          <span>Which part of the page still uses this animation?</span>
        )}
      </div>
      <button
        type="button"
        data-sound={checked ? "press" : "confirm"}
        onClick={() => setChecked(!checked)}
      >
        {checked ? "Show original" : "Run /unslop"}{" "}
        <UiIcon size={16} name={checked ? "replay" : "arrowRight"} />
      </button>
    </div>
  );
}
function Dial({ index }) {
  const drag = useRef(null);
  const turned = useRef(false);
  function turn(next, instant = false) {
    const id = channels[next].id;
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: instant ? "instant" : "auto" });
    if (location.hash !== "#" + id)
      history.replaceState(history.state, "", "#" + id);
  }
  function movement(e) {
    if (!drag.current || drag.current.pointer !== e.pointerId) return;
    const { x, y, start, unit } = drag.current;
    const travel = e.clientX - x - (e.clientY - y);
    if (!turned.current) {
      if (Math.abs(travel) <= 5) return;
      turned.current = true;
      e.currentTarget.dataset.turning = "";
    }
    const target = channelIndex(start + travel / unit);
    if (target !== drag.current.last) {
      drag.current.last = target;
      document
        .getElementById(channels[target].id)
        ?.scrollIntoView({ behavior: "instant" });
    }
  }
  function end(e) {
    if (drag.current?.pointer !== e.pointerId) return;
    if (e.type === "pointerup" && turned.current) turn(drag.current.last, true);
    delete e.currentTarget.dataset.turning;
    drag.current = null;
  }
  return (
    <button
      type="button"
      className={s.rotary}
      data-dial=""
      data-quiet=""
      aria-label={
        "Turn dial, next chapter. Current chapter: " + channels[index].name
      }
      title="Drag or tap to change chapter"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        turned.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          start: index,
          last: index,
          pointer: e.pointerId,
          unit: Math.max(28, e.currentTarget.offsetWidth * 0.5),
        };
      }}
      onPointerMove={movement}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onClick={(e) => {
        // Capture ends before click. A drag already tuned to its final preset.
        if (!e.detail || !turned.current)
          turn((index + 1) % channels.length, !e.detail);
        turned.current = false;
      }}
      onKeyDown={(e) => {
        const dir = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[
          e.key
        ];
        if (!dir) return;
        e.preventDefault();
        const origin = document
          .getElementById(channels[0].id)
          .getBoundingClientRect();
        turn(
          channelIndex(channelIndex(-origin.top / origin.height) + dir),
          true,
        );
      }}
    >
      <i className={s.knob} />
    </button>
  );
}
function Device({ index, clock, active, audio, tuning }) {
  const [time, setTime] = useState(clock);
  useEffect(() => {
    if (!active || index !== 0) return;
    const tick = () => setTime(worldTime(new Date()).label);
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, [index, active]);
  const channel = channels[index];
  const retry = audio.status === "error";
  const action = retry
    ? "Sound unavailable. Try again."
    : audio.enabled
      ? "Mute interaction sounds"
      : "Turn on interaction sounds";
  return (
    <div
      className={s.hardware}
      role="group"
      aria-label="Interactive portfolio radio"
    >
      <div className={s.case}>
        <div className={s.brand}>
          <i />
          <strong aria-hidden="true">SR–01</strong>
          <button
            type="button"
            className={s.sound}
            data-audio-control=""
            title={action}
            aria-label={action}
            aria-pressed={audio.enabled}
            onClick={audio.toggle}
          >
            <UiIcon name={audio.enabled ? "sound" : "muted"} size={16} />
            {retry ? "Retry sound" : audio.enabled ? "Sound on" : "Sound off"}
          </button>
          <span className={s.grille} />
          <b />
        </div>
        <div className={s.rim}>
          <div className={s.glass}>
            <div className={s.screenTop}>
              <span key={channel.screen} className={s.caption}>
                <span className="sr-only">{channel.screen}</span>
                {[...channel.screen].map((letter, i) =>
                  letter === " " ? (
                    " "
                  ) : (
                    <span
                      key={i}
                      className="biome-heading-glyph"
                      aria-hidden="true"
                    >
                      <span className="biome-glyph-measure">{letter}</span>
                      <span
                        className="biome-glyph-ink"
                        style={{ "--i": i }}
                        onAnimationEnd={
                          audio.enabled &&
                          active &&
                          glyphBeat(i, channel.screen.length)
                            ? () => audio.cue("type")
                            : undefined
                        }
                      >
                        {letter}
                      </span>
                    </span>
                  ),
                )}
              </span>
              <span>{index === 0 ? time : "0" + (index + 1) + " / 04"}</span>
            </div>
            <div className={s.signal} key={channel.id}>
              {index === 0 ? (
                <SignalBay active={active} />
              ) : index === 1 ? (
                <Workbench />
              ) : index === 2 ? (
                <Record active={active} />
              ) : (
                <Notes />
              )}
            </div>
            {tuning && (
              <div className={s.tuning}>
                <ArrivalSignal>Loading the radio</ArrivalSignal>
              </div>
            )}
            <ExploreLink className={s.portal} href={channel.destination}>
              <UiIcon name="globe" size={17} />
              {channel.invitation}
              <UiIcon size={17} />
            </ExploreLink>
          </div>
        </div>
        <div className={s.controls}>
          <nav aria-label="Chapters" className={s.keys}>
            {channels.map(({ id, name }, i) => (
              <a
                key={id}
                href={"#" + id}
                aria-current={i === index ? "location" : undefined}
                draggable={false}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={icons[i]} />
                </svg>
                {name}
              </a>
            ))}
          </nav>
          <Dial index={index} />
        </div>
      </div>
    </div>
  );
}
function Leaf({ i, active }) {
  // Keep the other chapters readable by assistive technology. Only the
  // visible actions belong in the tab order while the radio is running.
  const tabIndex = active ? undefined : -1;
  if (!i)
    return (
      <>
        <h1>
          Sri Ujjwal
          <br />
          Reddy<span>.</span>
        </h1>
        <p>
          I’m a Founding Engineer at <strong>Offseason</strong>. I build the
          harnesses that let AI agents use tools, check their work and ask for
          help.
        </p>
        <div className={s.actions}>
          <a tabIndex={tabIndex} href="#factory">
            Selected work <UiIcon name="arrowRight" size={19} />
          </a>
          <a tabIndex={tabIndex} href="/resume">
            Résumé <UiIcon size={16} />
          </a>
        </div>
      </>
    );
  if (i === 1)
    return (
      <>
        <small>Foundry / Harness engineering</small>
        <h2>
          Software <br />
          Factory
        </h2>
        <p>
          I built a verifier for coding agents. It runs a new test on the
          original code and the patch. <strong>What if both pass?</strong>
        </p>
        <p>Add spaces to the search term to see why it matters.</p>
        <div className={s.actions}>
          <a tabIndex={tabIndex} href="/projects/software-factory">
            Case study <UiIcon size={18} />
          </a>
          <a
            tabIndex={tabIndex}
            href="/projects/software-factory#factory-skills"
          >
            {factorySkills.length} skills <UiIcon size={16} />
          </a>
        </div>
      </>
    );
  if (i === 2)
    return (
      <>
        <small>After hours / Music</small>
        <h2>
          Side <em>B</em>
        </h2>
        <p>
          I built Song Rec, then Amano, because I wanted a DJ who knew my
          listening habits. Now I use Spotify DJ every day.
        </p>
        <p>
          Press play to hear <strong>v4</strong>, a track I made.
        </p>
        <div className={s.actions}>
          <a tabIndex={tabIndex} href="/rooms/music">
            My music room <UiIcon size={18} />
          </a>
        </div>
      </>
    );
  return (
    <>
      <small>Fieldnotes / Software</small>
      <h2>
        What I<br />
        <em>cut.</em>
      </h2>
      <p>
        I rewrote the intro to this site. The old animation was still in my CSS.
        I wrote <strong>/unslop</strong> to find the pieces I’d left behind.
      </p>
      <div className={s.actions}>
        <a tabIndex={tabIndex} href="/fieldnotes/proof-of-a-fix">
          Proof of a fix <UiIcon size={18} />
        </a>
        <a tabIndex={tabIndex} href="/rooms/writing">
          All writing <UiIcon size={16} />
        </a>
      </div>
    </>
  );
}
export default function Receiver({ clock }) {
  const root = useRef(null);
  const audio = useReceiverSound();
  const { cue } = audio;
  const [index, setIndex] = useState(null);
  const current = index ?? 0;
  const [active, setActive] = useState(true);
  useEffect(() => {
    const node = root.current;
    const unit = node.querySelector("article");
    let raf = 0,
      lastHeight = 0,
      lastPosition = 0;
    const sync = () => {
      raf = 0;
      const area = node.getBoundingClientRect();
      const h = unit.getBoundingClientRect().height;
      if (!h) return;
      let pos = -area.top / h;
      // Keep a visitor between the same two presets when the phone turns.
      if (
        lastHeight &&
        h !== lastHeight &&
        lastPosition >= 0 &&
        lastPosition < channels.length &&
        !document.querySelector("dialog[open]")
      ) {
        window.scrollBy({
          top: lastPosition * h + area.top,
          behavior: "instant",
        });
        pos = lastPosition;
      }
      if (lastHeight && channelIndex(pos) !== channelIndex(lastPosition))
        cue("tune");
      lastPosition = pos;
      lastHeight = h;
      setActive(pos < channels.length - 0.45 && !document.hidden);
      const n = channelIndex(pos);
      setIndex(n);
      node.style.setProperty("--dial", dialPosition(pos));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };
    sync();
    document.addEventListener("visibilitychange", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(node);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("pageshow", schedule);
    return () => {
      document.removeEventListener("visibilitychange", schedule);
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("pageshow", schedule);
    };
  }, [cue]);
  return (
    <section
      ref={root}
      className={s.story}
      data-channel={channels[current].id}
      aria-label="A portfolio in four chapters"
      onClickCapture={
        audio.enabled
          ? (event) => {
              const control = event.target.closest("a, button, summary");
              if (
                !control ||
                control.closest(
                  "[data-audio-control], [data-quiet], :disabled, [aria-disabled=true]",
                )
              )
                return;
              cue(control.dataset.sound === "confirm" ? "confirm" : "press");
            }
          : undefined
      }
    >
      <div className={s.stage}>
        <header className={s.header}>
          <a
            className={s.sign}
            href="#home"
            aria-label="Sri Ujjwal Reddy, Home"
          >
            <PersonalSignature draw />
          </a>
          <nav aria-label="Portfolio views">
            <a href="/story" className={s.about}>
              My story
            </a>
            <a href="#projects" className={s.projects}>
              Projects
            </a>
            <RoomWebsite
              current={["about", "work", "music", "writing"][current]}
            />
            <ExploreLink className={s.explore}>
              <UiIcon name="globe" size={19} /> Explore in 3D
            </ExploreLink>
          </nav>
        </header>
        <div className={s.right}>
          <Device
            clock={clock}
            active={active}
            index={current}
            audio={audio}
            tuning={index === null}
          />
        </div>
        <footer className={s.base}>
          <a
            className={s.hint}
            href={"#" + (channels[current + 1]?.id || "factory")}
          >
            <UiIcon name="arrowRight" size={18} />
            {current === 3 ? "Continue to work" : "Scroll or turn the dial"}
          </a>
          <div className={s.counter} aria-hidden="true">
            0{current + 1}
            <i />
            04
          </div>
          <SocialLinks />
        </footer>
      </div>
      <div className={s.leaves}>
        {channels.map(({ id, name }, i) => (
          <article
            key={id}
            aria-label={name}
            id={id}
            data-current={current === i}
            style={{ "--chapter": i }}
            onFocusCapture={(e) => {
              if (!e.target.matches(":focus-visible")) return;
              const article = e.currentTarget;
              if (
                Math.abs(article.getBoundingClientRect().top) >
                article.clientHeight * 0.22
              )
                article.scrollIntoView({ behavior: "instant" });
            }}
          >
            <div className={s.copy}>
              <Leaf i={i} active={index === null || i === current} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
