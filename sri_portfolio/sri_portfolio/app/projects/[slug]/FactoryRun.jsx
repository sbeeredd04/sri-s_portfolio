"use client";

import { useState } from "react";
import { checks, compareVersions } from "./factory-example.mjs";
import s from "./FactoryCase.module.css";

export default function FactoryRun() {
  const [selected, setSelected] = useState(0);
  const { runs, proved } = compareVersions(checks[selected]);

  return (
    <figure className={s.run} aria-labelledby="factory-command">
      <figcaption id="factory-command">
        <code>verify_run.py</code>
        <span>CLI example</span>
      </figcaption>
      <fieldset>
        <legend>
          What should <code>--version</code> do?
        </legend>
        <div className={s.switch}>
          {checks.map(({ label }, index) => (
            <label key={label}>
              <input
                type="radio"
                name="acceptance"
                checked={selected === index}
                onChange={() => setSelected(index)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div role="status" aria-atomic="true">
        <div className={s.trace} key={selected}>
          <svg aria-hidden="true" viewBox="0 0 40 120" fill="none">
            <path
              d="M6 60V42Q6 30 18 30H36M6 60V78Q6 90 18 90H36"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="6" cy="60" r="4.5" fill="currentColor" />
            {[30, 90].map((y) => (
              <circle key={y} cx="36" cy={y} r="3" fill="currentColor" />
            ))}
          </svg>
          {runs.map(({ label, stdout, exit, passes }) => (
            <div key={label} className={s.row}>
              <div>
                <strong>{label}</strong>
                <code>
                  {stdout || "No output"} · exit {exit}
                </code>
              </div>
              <span data-pass={passes}>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                  fill="none"
                >
                  <path
                    d={passes ? "M2 8l4 4 8-8" : "M3 3l10 10M3 13L13 3"}
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                {passes ? "Pass" : "Fail"}
              </span>
            </div>
          ))}
        </div>
        <p className={s.verdict}>
          {proved
            ? "Only the patch prints the version. This test catches the change."
            : "Both exit successfully. A test like this would let the old code through."}
        </p>
      </div>
    </figure>
  );
}
