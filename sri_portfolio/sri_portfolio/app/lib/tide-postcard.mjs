// Keep the original framing, including portrait and the visitor's zoom. Only
// scale down if the finished print would exceed a modest mobile canvas budget.
export function postcardLayout(width, height) {
  if (!(width > 0 && height > 0)) throw new Error("Empty scene");
  const scale = Math.min(
    1,
    3400 / Math.max(width, height),
    Math.sqrt(7000000 / (width * height)),
  );
  const w = Math.round(width * scale),
    h = Math.round(height * scale);
  const unit = w / 1000;
  const inset = Math.round(21 * unit);
  return {
    w,
    h,
    unit,
    inset,
    width: w + inset * 2,
    height: h + inset + Math.round(unit * 115),
  };
}

// Always use the clock in San Francisco, even if the visitor has changed
// the lighting or their device is in a different time zone.
export function postcardTime(now) {
  const format = (options) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      ...options,
    }).format(now);
  return {
    date: format({ month: "short", day: "numeric", year: "numeric" }),
    time: format({ hour: "numeric", minute: "2-digit", timeZoneName: "short" }),
  };
}

export function printPostcard(source, sheet, title, place, now = new Date()) {
  const { w, h, inset, unit, width, height } = postcardLayout(
    source.width,
    source.height,
  );
  sheet.width = width;
  sheet.height = height;
  const ink = sheet.getContext("2d", { alpha: false });
  if (!ink) throw new Error("No canvas");
  const { date, time } = postcardTime(now);
  ink.fillStyle = "#fff8e9";
  ink.fillRect(0, 0, width, height);
  // This must run before the WebGL frame callback returns, even if encoding
  // takes longer. All decoration lives on the print, never in the scene.
  ink.drawImage(source, inset, inset, w, h);
  ink.translate(inset, inset + h);
  ink.scale(unit, unit);
  ink.fillStyle = "#18372e";
  ink.font = "italic 54px Georgia, serif";
  ink.fillText(title, 3, 76, 465);
  ink.textAlign = "right";
  ink.font = "bold 21px monospace";
  ink.fillText(place.toUpperCase() + "  /  SAN FRANCISCO", 905, 51, 395);
  ink.font = "20px monospace";
  ink.fillText(date.toUpperCase() + "  ·  " + time, 905, 81, 395);

  // A rising sun and three receding water lines, printed in vermilion.
  ink.fillStyle = "#bd472f";
  ink.beginPath();
  ink.arc(961, 56, 30, Math.PI, Math.PI * 2);
  ink.fill();
  for (let i = 0; i < 3; i++) {
    ink.fillRect(924 + 8 * i, 61 + 10 * i, 74 - 16 * i, 5);
  }
  return title + " from " + place + ", San Francisco, " + date + " at " + time;
}

// The scene supplies a single synchronous frame. The guide can close while
// the browser encodes it; neither a late frame nor a late blob should publish.
export function exposePostcard(ctl, sheet, title, place, done, failed) {
  let closed = false;
  let detach;
  const cancel = () => {
    closed = true;
    clearTimeout(timer);
    detach?.();
  };
  const fail = () => {
    if (closed) return;
    cancel();
    failed();
  };
  const timer = setTimeout(fail, 8000);
  if (!ctl.capturePostcard) fail();
  else
    detach = ctl.capturePostcard((source) => {
      if (closed) return;
      try {
        const description = printPostcard(source, sheet, title, place);
        sheet.toBlob(
          (blob) => {
            if (closed) return;
            if (!blob?.size) return fail();
            cancel();
            done(blob, description);
          },
          "image/jpeg",
          0.96,
        );
      } catch {
        fail();
      }
    });
  return cancel;
}
