// Keep the page's aspect ratio intact during the flight. Crop the extra
// height or width at the opening end, just like the thumbnail's object-fit.
export function readerOrigin(source, frame, thumbnail) {
  const width = source?.width ?? 0;
  const height = source?.height ?? 0;
  if (!width || !height || !frame.width || !frame.height) return null;

  if (!thumbnail || width > frame.width || height > frame.height) {
    // Text links and oversized previews cue the direction of travel.
    // Never magnify the document beyond its actual viewport size.
    const x = source.left + width / 2 - frame.left;
    const y = source.top + height / 2 - frame.top;
    return {
      transform: `translate(${x * 0.08}px,${y * 0.08}px) scale(.92)`,
      opacity: 0,
    };
  }

  const scale = Math.max(width / frame.width, height / frame.height);
  const dx = source.left - frame.left;
  const dy = source.top - frame.top;
  const right = Math.max(0, frame.width - width / scale);
  const bottom = Math.max(0, frame.height - height / scale);
  return {
    transform: `translate(${dx}px,${dy}px) scale(${scale})`,
    clipPath: `inset(0px ${right}px ${bottom}px 0px round ${10 / scale}px)`,
    opacity: 1,
  };
}

export function moveReader(node, opener, reverse) {
  if (
    !opener?.isConnected ||
    !node.animate ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const image = opener.querySelector("img");
  const origin = readerOrigin(
    (image || opener).getBoundingClientRect(),
    node.getBoundingClientRect(),
    !!image,
  );
  if (!origin) return;
  const full = { opacity: 1, transform: "none" };
  if (origin.clipPath) full.clipPath = "inset(0px 0px 0px 0px round 0px)";
  return node.animate(reverse ? [full, origin] : [origin, full], {
    duration: reverse ? 225 : origin.clipPath ? 360 : 275,
    easing: reverse
      ? "cubic-bezier(.38,.02,.62,.98)"
      : "cubic-bezier(.19,.82,.2,1)",
    fill: "backwards",
  });
}
