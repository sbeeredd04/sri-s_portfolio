"use client";
import { useEffect, useId, useRef, useState } from "react";
import { mailDraft } from "../../lib/contact-validation.mjs";
import { submitContact, gmailDraft } from "../../lib/contact-client.mjs";

// Keep a plain string on the host document so reopening a reader can restore
// a draft without retaining a detached iframe or writing to persistent storage.
const draftKey = Symbol.for("sri.contact.draft");
const emptyDraft = { name: "", email: "", message: "", website: "" };
function draftOwner() {
  try {
    return window.parent.document;
  } catch {
    return document;
  }
}

const sfDate = (date, withTime = false) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date);
export default function ContactComposer() {
  const id = useId(),
    pending = useRef(false),
    delivery = useRef(null);
  const [status, setStatus] = useState("idle"),
    [feedback, setFeedback] = useState(""),
    [today, setToday] = useState(""),
    [postmark, setPostmark] = useState("");
  const [draft, setDraft] = useState(emptyDraft);
  useEffect(() => {
    setToday(sfDate(new Date()));
    const saved = draftOwner()[draftKey];
    if (saved) {
      setDraft(JSON.parse(saved));
      setFeedback(
        "Unsent draft restored. It stays here until you send it, discard it or leave the page.",
      );
    }
  }, []);
  function editDraft(next) {
    if (pending.current) return;
    setDraft(next);
    setFeedback("");
    setStatus("idle");
    if (next.message || next.email || next.name)
      draftOwner()[draftKey] = JSON.stringify(next);
    else delete draftOwner()[draftKey];
  }
  useEffect(() => () => delivery.current?.abort(), []);
  async function send(e) {
    e.preventDefault();
    if (pending.current || status === "sent") return;
    pending.current = true;
    setStatus("sending");
    setFeedback("Sending your note…");
    const controller = new AbortController();
    delivery.current = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      await submitContact(draft, { signal: controller.signal });
      delete draftOwner()[draftKey];
      setDraft(emptyDraft);
      setPostmark(sfDate(new Date(), true));
      setStatus("sent");
      setFeedback(
        "Your note was saved to my private website inbox. Thanks for reaching out.",
      );
    } catch (error) {
      setStatus("error");
      setFeedback(
        error.name === "TimeoutError"
          ? "Delivery wasn’t confirmed. Your draft is still here; you can use email below."
          : error.message,
      );
    } finally {
      clearTimeout(timeout);
      delivery.current = null;
      pending.current = false;
    }
  }
  const field = (key, label, type, max) => (
    <label key={key} htmlFor={`${id}-${key}`}>
      <span>{label}</span>
      <input
        id={`${id}-${key}`}
        name={key}
        autoComplete={key}
        type={type}
        maxLength={max}
        required
        readOnly={status === "sending"}
        value={draft[key]}
        onChange={(e) => editDraft({ ...draft, [key]: e.target.value })}
      />
    </label>
  );
  return (
    <form
      className="contact-composer letter"
      data-status={status}
      onSubmit={send}
    >
      <div className="letter-sheet">
        <div className="letter-head">
          <p className="letter-date">
            San Francisco
            {today && (
              <>
                {" "}
                · <time>{today}</time>
              </>
            )}
          </p>
          <span className="letter-stamp" aria-hidden="true">
            <b>sri.</b>
            <small>SF · CA</small>
          </span>
        </div>
        <p className="letter-salutation">Dear Sri,</p>
        <label className="letter-body" htmlFor={`${id}-message`}>
          <span>Your message</span>
          <textarea
            id={`${id}-message`}
            name="message"
            rows={6}
            maxLength={3000}
            required
            placeholder="No perfect pitch needed. What’s on your mind?"
            readOnly={status === "sending"}
            value={draft.message}
            onChange={(e) => editDraft({ ...draft, message: e.target.value })}
          />
        </label>
        <p className="letter-signoff">Yours,</p>
        <div className="contact-fields">
          {field("name", "Signed", "text", 80)}
          {field("email", "Reply to", "email", 254)}
        </div>
        <div className="contact-trap" aria-hidden="true">
          <label>
            Leave this empty
            <input
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={draft.website}
              onChange={(e) => editDraft({ ...draft, website: e.target.value })}
            />
          </label>
        </div>
        <div className="contact-submit">
          <button
            type="submit"
            className="letter-send"
            disabled={status === "sending" || status === "sent"}
          >
            {status === "sent"
              ? "Sent ✓"
              : status === "sending"
                ? "Sending…"
                : "Send message"}
          </button>
          <a className="letter-alt" href={mailDraft(draft)}>
            Use my email app
          </a>
          <a
            className="letter-alt"
            href={gmailDraft(draft)}
            target="_blank"
            rel="noreferrer"
          >
            Open Gmail
          </a>
          {(draft.name || draft.email || draft.message) && (
            <button
              className="letter-alt"
              type="button"
              disabled={status === "sending"}
              onClick={() => editDraft(emptyDraft)}
            >
              Discard draft
            </button>
          )}
        </div>
        <p className="contact-status" role="status">
          {feedback ||
            "Your name, email and message go to Sri’s private website inbox. Email options open a draft for you to review and send."}
        </p>
        {status === "sent" && (
          <span className="letter-postmark" aria-hidden="true">
            <span>SAN FRANCISCO</span>
            <b>{postmark}</b>
            <span>RECEIVED</span>
          </span>
        )}
      </div>
    </form>
  );
}
