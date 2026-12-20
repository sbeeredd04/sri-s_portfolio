import { useLayoutEffect, useState } from "react";
import { studioTest } from "../../lib/tide-studio-test.mjs";
import s from "./TideStudioTest.module.css";

export function useStudioTest(ctl, atDesk, active, audio) {
  const [step, setStep] = useState(0);
  const trial = atDesk ? studioTest(step) : null;
  function run() {
    if (!atDesk || !active) return;
    if (ctl.item) ctl.select(0);
    else audio.cue("exhibit", { texture: "lab" });
    setStep((value) => (value + 1) % 3);
  }
  useLayoutEffect(() => {
    if (!atDesk) {
      if (step) setStep(0);
      return;
    }
    ctl.studioStep = step;
    if (active) ctl.runStudioTest = run;
    return () => {
      delete ctl.runStudioTest;
      delete ctl.studioStep;
    };
  });
  if (!trial) return null;
  return {
    body: <span role="status">{trial.body}</span>,
    button: (
      <button
        type="button"
        className={s.run}
        aria-keyshortcuts="E"
        onClick={run}
        disabled={!active}
      >
        <svg
          viewBox="0 0 16 16"
          width="14"
          height="14"
          fill="none"
          aria-hidden="true"
        >
          {step === 2 ? (
            <path
              d="M2 7a6 6 0 1 1 1 5M2 2v5h5"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path d="M3.5 2v12L14 8z" fill="currentColor" />
          )}
        </svg>
        {trial.action}
      </button>
    ),
  };
}
