"use client";
import { useEffect, useRef } from "react";
import { photoProofTitle } from "../../lib/home-photo-proof.mjs";

export default function PrintCounter({ proof, paper, finish, setFinish, inspecting, setInspecting, pickupButton, atCamera, atDispatch, onCamera, onBack, onMount, mountLabel, albumReturn }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    if (inspecting && !node.open) node.showModal();
    if (!inspecting && node.open) node.close();
  }, [inspecting]);
  useEffect(() => {
    if (inspecting && paper?.url && albumReturn?.current) {
      albumReturn.current = false;
      dialog.current.querySelector("#mount-field-print")?.focus({preventScroll:true});
    }
  },[inspecting,paper?.url,albumReturn]);
  const title = photoProofTitle(proof);
  return <>
    <div className="print-counter-controls" role="group" aria-label="Photo counter">
      <button ref={pickupButton} aria-haspopup="dialog" onClick={() => setInspecting(true)}>Pick up the print</button>
      {!atCamera && <button onClick={onCamera}>Take a lakeshore photo</button>}
      <button onClick={onBack}>{atCamera ? "Back to camera" : atDispatch ? "Back to pier dispatch" : "Back to Home"}</button>
    </div>
    <dialog className="photo-counter-dialog" ref={dialog} aria-labelledby="counter-print-title"
      onCancel={() => setInspecting(false)}
      onClose={() => { setInspecting(false); pickupButton.current?.focus({preventScroll:true}); }}>
      <figure>
        {paper?.failed ? <p role="status">This print could not be prepared. Try a new photograph at the lakeshore.</p> : <img aria-busy={!paper} src={paper?.url || proof.src} alt={proof.visitor ? `Your in-world photograph, ${title}` : "A tree frames the lake, waterfall and hilltop lookout on Out There."} />}
        <figcaption><small>{proof.visitor ? "Your photograph · Out There" : "Sample print · Out There"}</small><h2 id="counter-print-title">{title}</h2></figcaption>
      </figure>
      <div className="proof-actions">
        <div className="proof-finish" role="group" aria-label="Print finish">
          <button type="button" aria-pressed={finish === "color"} onClick={() => setFinish("color")}>Color</button>
          <button type="button" aria-pressed={finish === "mono"} onClick={() => setFinish("mono")}>Black &amp; white</button>
        </div>
        {paper?.url ? <a href={paper.url} download={`field-station-${proof.lens === "photo-wide" ? "lakeshore" : "waterfall"}-${finish}.jpg`}>Save print</a> :
          !paper && <span role="status">Preparing print…</span>}
        {proof.visitor && paper?.url && <button id="mount-field-print" onClick={onMount}>{mountLabel}</button>}
        <button autoFocus onClick={() => setInspecting(false)}>Put it down</button></div>
    </dialog>
  </>;
}
