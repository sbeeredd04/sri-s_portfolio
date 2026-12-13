import { entranceChapters } from "../../lib/entrance-motion.mjs";
import { biomeSkins } from "../../lib/biome-skins.mjs";
import s from "./TideStation.module.css";

// Reprise the original title sequence while the scene prepares. Never gate
// the first interactive frame on an animation, including on a warm revisit.
const beats = entranceChapters.filter(({ id }) => id !== "wander");
export default function TideEntrance() {
  return (
    <>
      <div className={s.beats} aria-hidden="true">
        {beats.map(({ id, word, biome }, step) => (
          <b
            key={id}
            style={{ "--step": step, fontFamily: biomeSkins[biome].display }}
          >
            {word}
          </b>
        ))}
      </div>
      <svg viewBox="0 0 300 80" aria-hidden="true" className={s.spanArt}>
        <path
          pathLength="1"
          d="M2 65 H298 M72 78V10H80V78 M220 78V10H228V78 M2 63 Q44 59 76 11 Q150 103 224 11 Q256 59 298 63"
        />
        <rect
          className={s.beacon}
          x="12"
          y="47"
          width="13"
          height="13"
          rx="3"
        />
      </svg>
      Bringing the bay into view
    </>
  );
}
