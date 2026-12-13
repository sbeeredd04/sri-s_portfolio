// The line has equal-width pointer targets. Both hover and release share
// this hit test, so a drag released outside the strip cancels the jump.
export function pageAtPointer({ clientX, clientY, currentTarget }, count) {
  const box = currentTarget.getBoundingClientRect();
  const x = clientX - box.left;
  if (x < 0 || x >= box.width || clientY < box.top || clientY >= box.bottom)
    return null;
  return Math.floor((x / box.width) * count);
}

export function pageAtKey({ key, altKey, metaKey, ctrlKey }, index, count) {
  if (altKey || metaKey || ctrlKey) return null;
  if (key === "ArrowLeft") return (index + count - 1) % count;
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
