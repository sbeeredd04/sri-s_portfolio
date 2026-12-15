"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { exposePostcard } from "../../lib/tide-postcard.mjs";
import UiIcon from "./UiIcon";
import s from "./TidePostcard.module.css";

function Print({ ctl, setPostcardOpen, title, place, close }) {
  const dialog = useRef(null);
  const sheet = useRef(null);
  const [print, setPrint] = useState(null);
  const [failed, fail] = useState(false);

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    let url;
    const error = () => {
      setPostcardOpen(true);
      fail(true);
    };
    const cancel = exposePostcard(
      ctl,
      sheet.current,
      title,
      place,
      (blob, description) => {
        try {
          url = URL.createObjectURL(blob);
        } catch {
          error();
          return;
        }
        setPostcardOpen(true);
        setPrint({
          url,
          description,
          file:
            title.toLowerCase().replaceAll(" ", "-") +
            (blob.type === "image/png" ? ".png" : ".jpg"),
        });
      },
      error,
    );
    return () => {
      cancel();
      node.close();
      setPostcardOpen(false);
      if (url) URL.revokeObjectURL(url);
    };
  }, [ctl, title, place, setPostcardOpen]);

  return (
    <dialog
      className={s.dialog}
      ref={dialog}
      aria-label={title + " postcard"}
      onCancel={close}
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className={s.stock}>
        <canvas
          ref={sheet}
          role="img"
          aria-label={print?.description}
          hidden={!print}
        />
        <p role="status" className={print ? s.sr : undefined}>
          {failed
            ? "This view couldn’t be saved. Close the preview and try again."
            : print
              ? "Postcard ready to save."
              : "Preparing your postcard…"}
        </p>
        <div className={s.actions}>
          <button type="button" onClick={close}>
            Cancel
          </button>
          {print && (
            <a href={print.url} download={print.file}>
              Save postcard
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                stroke="currentColor"
                strokeWidth="1.4"
                fill="none"
                aria-hidden="true"
              >
                <path d="M8 1v9M4 6l4 4 4-4M2 10v4h12v-4" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}

export default function TidePostcard({ className, ...props }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className + " " + s.camera}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <UiIcon name="camera" size={17} /> Make a postcard
      </button>
      {open &&
        createPortal(
          <Print {...props} close={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}
