"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { shows } from "../../json/personal";

export function usePierTicket(channel) {
  const title = shows[channel];
  const [last, setLast] = useState(null);
  return {
    title,
    serial: last?.serial || 0,
    issued: last?.title === title,
    issue: () =>
      setLast((previous) =>
        previous?.title === title
          ? previous
          : { title, serial: (previous?.serial || 0) + 1 },
      ),
  };
}

export default function PierTicketControls({
  ticket,
  onWatch,
  onBack,
  backLabel = "Back to the pier",
}) {
  const issueButton = useRef(null);
  const priorIssue = useRef(ticket.issued);
  useLayoutEffect(() => {
    if (ticket.issued && !priorIssue.current)
      issueButton.current?.focus({ preventScroll: true });
    priorIssue.current = ticket.issued;
  }, [ticket.issued]);
  return (
    <nav
      className="cable-window-controls"
      aria-label="Picture house ticket window"
    >
      <span role="status" aria-live="polite">
        {ticket.issued ? "Admit one" : "Now showing"} · {ticket.title}
      </span>
      <button
        id="pier-ticket-issue"
        ref={issueButton}
        onClick={ticket.issued ? onWatch : ticket.issue}
      >
        {ticket.issued ? "Take your seat" : "Issue one ticket"}
      </button>
      <button onClick={onBack}>{backLabel}</button>
    </nav>
  );
}
