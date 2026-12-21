"use strict";
const $ = (id) => document.getElementById(id),
  cv = $("scope"),
  ctx = cv.getContext("2d"),
  base = document.createElement("canvas");
const data = Streets.data,
  feed = Fleet.state,
  key = "plymouth.radar.pin";
let saved = null;
try {
  const p = JSON.parse(localStorage.getItem(key));
  if (
    Array.isArray(p) &&
    Number.isFinite(p[0]) &&
    Number.isFinite(p[1]) &&
    typeof p[2] === "string"
  )
    saved = p;
} catch {}
let pendingHome = Reports.homeCell(location.hash, cityLimits);
if (location.hash.startsWith("#home=")) {
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch {}
}
if (saved && pendingHome && Math.hypot(saved[0] - pendingHome[0], saved[1] - pendingHome[1]) < 60)
  pendingHome = null;
const initial = pendingHome || saved;
let c = ctx,
  W,
  H,
  R,
  D,
  cx = initial?.[0] ?? 850,
  cy = initial?.[1] ?? 500,
  span = initial ? 1060 : 8200,
  sel = pendingHome ? null : saved,
  targets = [],
  track = null,
  cut = null,
  running = null,
  saveError = false;
const clockFormat = new Intl.DateTimeFormat("en-US", {
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZoneName: "short",
  timeZone: "America/Chicago",
});
const shortFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
});
const short = (t) => shortFormat.format(t);
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const X = (x) => W / 2 + (x - cx) * R,
  Y = (y) => H / 2 + (y - cy) * R,
  dist = (x, y) => Math.hypot(x, y);
function line(p, col, w = 1, fill = false) {
  c.beginPath();
  for (let [x, y] of p) c.lineTo(x, y);
  if (fill) {
    c.fillStyle = col;
    c.fill();
  } else {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
}
function circle(x, y, r, col, lw = 1, fill = false) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = col;
    c.fill();
  } else {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.stroke();
  }
}
const roads = ["main", "street"];
function visible(f) {
  return X(f.x1) >= -10 && X(f.x0) < W + 10 && Y(f.y1) >= -10 && Y(f.y0) < H + 10;
}
function path(pts) {
  c.moveTo(X(pts[0][0]), Y(pts[0][1]));
  for (let i = 1; i < pts.length; i++) c.lineTo(X(pts[i][0]), Y(pts[i][1]));
}
function layer(k, col, w = 0) {
  c.beginPath();
  for (const [, pts, bounds] of data[k]) if (visible(bounds)) path(pts);
  if (w) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  } else {
    c.fillStyle = col;
    c.fill();
  }
}
function labels() {
  const used = [],
    names = new Set();
  if (sel) used.push({ x: X(sel[0]), y: Y(sel[1]) - 22, dx: 21, dy: 24 });
  function label(name, x, y, angle, color, lake, major) {
    if (!name || names.has(name) || x < 15 || x > W - 15 || y < 15 || y > H - 20) return;
    c.font = lake
      ? "italic " + (R > 0.14 ? 15 : 13) + "px Georgia,serif"
      : major
        ? "650 12px DM,sans-serif"
        : "520 11px DM,sans-serif";
    const half = c.measureText(name).width / 2,
      dx = Math.abs(Math.cos(angle)) * half + 10,
      dy = Math.abs(Math.sin(angle)) * half + 10;
    if (
      x < dx - 8 ||
      x > W - dx + 8 ||
      used.some((q) => Math.abs(q.x - x) < dx + q.dx && Math.abs(q.y - y) < dy + q.dy)
    )
      return;
    names.add(name);
    used.push({ x, y, dx, dy });
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.strokeStyle = lake ? "#d2ecf2" : "#fffef8";
    c.lineWidth = 3.8;
    c.strokeText(name, 0, 0);
    c.fillStyle = color;
    c.fillText(name, 0, 0);
    c.restore();
  }
  for (const [n, x, y] of data.lake)
    if (R > 0.095 || /Medicine|Parker|Pomerleau|Bass Lake|Gleason|Schmidt|Mooney/i.test(n))
      label(n, X(x), Y(y), 0, "#285a76", true);
  for (const k of roads)
    for (const [n, p, f] of data[k]) {
      if (!visible(f) || R * f.len < Math.max(54, n.length * 5.8) || (k === "street" && R < 0.12))
        continue;
      const i = Math.floor((p.length - 1) / 2),
        a = p[Math.max(0, i - 1)],
        b = p[Math.min(p.length - 1, i + 2)];
      let rot = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (Math.abs(rot) > Math.PI / 2) rot += Math.PI;
      if (Math.abs(Math.cos(rot)) < 0.08 && Math.sin(rot) > 0) rot -= Math.PI;
      label(
        n,
        X((p[i][0] + p[i + 1][0]) / 2),
        Y((p[i][1] + p[i + 1][1]) / 2),
        rot,
        k === "main" ? "#354b53" : "#546064",
        false,
        k === "main",
      );
    }
}
function paint() {
  W = cv.clientWidth;
  H = cv.clientHeight;
  D = Math.min(2.5, devicePixelRatio || 1);
  if (!W || !H) return;
  R = Math.min(W, H) / span;
  for (const el of [base, cv])
    if (el.width !== Math.round(W * D) || el.height !== Math.round(H * D)) {
      el.width = Math.round(W * D);
      el.height = Math.round(H * D);
    }
  c = base.getContext("2d");
  c.setTransform(D, 0, 0, D, 0, 0);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.fillStyle = "#e9e9df";
  c.fillRect(0, 0, W, H);
  layer("park", "#c9ddbc");
  layer("water", "#a5d3e6");
  layer("water", "#92c6d9", 0.7);
  if (R > 0.24) layer("building", "#d6d6cc");
  if (R > 0.115) layer("path", "#d0cfc2", clamp(R * 3, 0.7, 4));
  const sw = clamp(R * 11, 1, 13),
    mw = clamp(R * 18, 2.6, 22);
  if (R > 0.065) layer("street", "#d1d1c6", sw + 1.4);
  layer("street", "#fffefb", sw);
  layer("main", "#c8bd9f", mw + 1.7);
  layer("main", "#fff8d9", mw);
  c.beginPath();
  for (const ring of cityLimits) path(ring);
  c.setLineDash([6, 5]);
  c.lineWidth = 1.7;
  c.strokeStyle = "#466873";
  c.stroke();
  c.setLineDash([]);
  c.rect(-1, -1, W + 2, H + 2);
  c.fillStyle = "#f8f8f3ad";
  c.fill("evenodd");
  labels();
  drawScale();
  c = ctx;
  c.setTransform(D, 0, 0, D, 0, 0);
  c.lineJoin = "round";
  c.lineCap = "round";
  draw();
}
function drawScale() {
  const meters = [1609.344, 804.672, 402.336, 152.4, 60.96, 30.48, 15.24, 6.096].find(
    (n) => n * R <= 88,
  );
  if (!meters) return;
  const caption =
    meters >= 400
      ? { 1609.344: "1 mi", 804.672: "½ mi", 402.336: "¼ mi" }[meters]
      : Math.round(meters / 0.3048) + " ft";
  const end = 17 + meters * R;
  c.save();
  c.font = "650 11px DM, sans-serif";
  c.textAlign = "left";
  c.strokeStyle = "#fffef8";
  c.lineWidth = 4;
  c.strokeText(caption, 17, H - 24);
  c.fillStyle = "#254753";
  c.fillText(caption, 17, H - 24);
  const scale = [
    [17, H - 18],
    [17, H - 14],
    [end, H - 14],
    [end, H - 18],
  ];
  line(scale, "#fffef8", 5);
  line(scale, "#254753", 1.7);
  c.restore();
}
function drawPin() {
  if (!sel) return;
  const x = X(sel[0]),
    y = Y(sel[1]);
  if (x < -30 || x > W + 30 || y < 0 || y > H + 50) return;
  circle(x, y, R * Reports.radius, "#da481719", 1, true);
  circle(x, y, R * Reports.radius, "#b43b1580", 1);
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-3, -5, -15, -16, -15, -25);
  c.arc(0, -25, 15, Math.PI, 2 * Math.PI);
  c.bezierCurveTo(15, -16, 3, -5, 0, 0);
  c.shadowColor = "#532f2240";
  c.shadowBlur = 8;
  c.shadowOffsetY = 4;
  c.fillStyle = "#c74416";
  c.fill();
  c.shadowColor = "transparent";
  c.strokeStyle = "white";
  c.lineWidth = 2.5;
  c.stroke();
  circle(0, -25, 5.2, "white", 1, true);
  c.restore();
}
function isSaved() {
  return sel && saved && dist(sel[0] - saved[0], sel[1] - saved[1]) < 2 && sel[2] === saved[2];
}
function draw() {
  if (!W || document.hidden) return;
  c.drawImage(base, 0, 0, W, H);
  const now = Date.now(),
    at = cut ?? now,
    from = now - feed.windowMs;
  const bins = Array.from({ length: 36 }, () => new Set()),
    positions = new Map(),
    near = new Map(),
    batches = [[], [], []];
  let newest = 0,
    hit = null;
  targets = [];
  function inspect(p) {
    if (p.t < from || p.t > now) return;
    newest = Math.max(p.t, newest);
    bins[Math.min(35, Math.floor((p.t - from) / 300000))].add(p.id);
    if (p.t > at) return;
    if (!positions.has(p.id) || p.t >= positions.get(p.id).t) positions.set(p.id, p);
    if (!sel || Math.abs(p.x - sel[0]) > Reports.nearby) return;
    const distance = dist(p.x - sel[0], p.y - sel[1]);
    if (distance <= Reports.radius && (!hit || p.t > hit.t)) hit = p;
    if (distance <= Reports.nearby && (!near.has(p.id) || p.t > near.get(p.id).t))
      near.set(p.id, { ...p, distance });
  }
  for (const [id, pts] of feed.tracks) {
    let prev = null;
    for (const p of pts) {
      if (p.t < from) continue;
      inspect(p);
      if (p.t > at) continue;
      if (prev && (track === null || id === track)) {
        const dt = (p.t - prev.t) / 1000,
          d = dist(p.x - prev.x, p.y - prev.y);
        if (dt > 0 && dt <= 55 && d < 255 && d <= dt * 26 + 12) {
          const age = (at - p.t) / 1000;
          batches[age < 900 ? 0 : age < 3600 ? 1 : 2].push([X(prev.x), Y(prev.y), X(p.x), Y(p.y)]);
        }
      }
      prev = p;
    }
  }
  for (const p of feed.current.values()) inspect(p);
  for (let i of [2, 1, 0]) {
    c.beginPath();
    for (let [x, y, u, v] of batches[i]) {
      c.moveTo(x, y);
      c.lineTo(u, v);
    }
    c.strokeStyle = ["#00655b", "#336cb4", "#796596"][i];
    c.lineWidth = [4, 3.4, 3][i] * clamp(R * 8, 0.6, 1.25);
    c.stroke();
  }
  for (const [id, p] of positions) {
    const age = (at - p.t) / 1000;
    if (age > 900) continue;
    const x = X(p.x),
      y = Y(p.y);
    if (x >= 0 && x < W && y >= 0 && y < H) targets.push({ id, x, y, p, age });
  }
  targets.sort((a, b) => Number(b.id === track) - Number(a.id === track) || a.age - b.age);
  for (const { id, x, y, p, age } of [...targets].reverse()) {
    const ink = id === track ? "#9e330e" : "#0a5262",
      fresh = age <= 90;
    c.save();
    c.translate(x, y);
    c.rotate(((p.angle || 0) * Math.PI) / 180);
    if (track !== null && id !== track) c.globalAlpha = 0.45;
    circle(0, 0, 12, "#fff", 1, true);
    circle(0, 0, 10, ink, 2, fresh);
    if (fresh && p.speed > 0 && p.angle != null)
      line(
        [
          [-5, 5],
          [0, -7],
          [5, 5],
          [0, 2],
        ],
        "#fff",
        1,
        true,
      );
    else {
      c.fillStyle = fresh ? "white" : ink;
      c.fillRect(-3, -3, 6, 6);
    }
    c.restore();
  }
  const selectedTruck = track !== null && (near.get(track) || positions.get(track));
  if (
    selectedTruck &&
    (at - selectedTruck.t > 900000 || positions.get(track)?.t !== selectedTruck.t)
  ) {
    circle(X(selectedTruck.x), Y(selectedTruck.y), 8, "#fff", 1, true);
    circle(X(selectedTruck.x), Y(selectedTruck.y), 6, "#9e330e", 2);
  }
  drawPin();
  readout({ now, at, from, bins, positions, near, hit, newest });
}
function ageText(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return m + " min ago";
  return Math.floor(m / 60) + "h " + (m % 60) + "m ago";
}
function put(id, msg) {
  const e = $(id);
  if (e.textContent !== msg) e.textContent = msg;
}
function graph(bins, at, from) {
  const el = $("bars"),
    w = el.clientWidth,
    h = el.clientHeight;
  if (!w || !h) return;
  if (el.width !== w * 2 || el.height !== h * 2) {
    el.width = w * 2;
    el.height = h * 2;
  }
  const pen = el.getContext("2d"),
    max = Math.max(1, ...bins.map((b) => b.size));
  pen.setTransform(2, 0, 0, 2, 0, 0);
  pen.clearRect(0, 0, w, h);
  bins.forEach((bin, i) => {
    const tall = bin.size ? ((h - 3) * bin.size) / max + 2 : 1.5;
    pen.fillStyle = !bin.size || from + i * 300000 > at ? "#becdca" : "#1c736b";
    pen.fillRect((i * w) / 36, h - tall, w / 36 - 2, tall);
  });
}
let previousList = "",
  vehicleReports = new Map();
function showVehicles(list) {
  vehicleReports = new Map(list.map((p) => [p.id, p]));
  const entries = list.map((p) => [
    p.id,
    p.label,
    (p.distance == null ? "" : Math.round(p.distance) + " m · ") +
      short(p.t) +
      (p.speed == null ? "" : " · " + Math.round(p.speed) + " mph") +
      (p.angle == null || !p.speed ? "" : " " + Math.round(p.angle) + "°") +
      (p.salt ? " · Spreader set" : ""),
  ]);
  const hash = JSON.stringify([entries, track]);
  if (previousList === hash) return;
  previousList = hash;
  const parent = $("vehicles"),
    focused = document.activeElement?.dataset.truck;
  parent.replaceChildren();
  for (const [id, label, line] of entries) {
    const button = document.createElement("button"),
      sub = document.createElement("small");
    button.textContent = "Truck " + label;
    sub.textContent = line;
    button.append(sub);
    button.dataset.truck = id;
    button.setAttribute("aria-pressed", String(track === id));
    button.onclick = () => {
      const p = vehicleReports.get(id);
      if (!p) return;
      track = track === id ? null : id;
      if (track !== null) {
        cx = p.x;
        cy = p.y;
        span = 1800;
      }
      paint();
    };
    parent.append(button);
    if (focused === String(id)) button.focus({ preventScroll: true });
  }
}
function readout({ now, at, from, bins, positions, near, hit, newest }) {
  const replay = cut !== null,
    state = Reports.status(feed, now, newest),
    covered = sel && Reports.inside(sel, cityLimits);
  put("status", replay ? "Replay" : state);
  $("status").dataset.state =
    state === "Updating" ? "ok" : state === "Checking" || state === "No reports" ? "" : "warn";
  put("clock", short(at) + " CT");
  $("timeline").hidden = (!newest || !feed.historyAt) && !replay;
  $("quiet").hidden = !$("timeline").hidden;
  put(
    "checked",
    state === "Checking"
      ? "Connecting to city GPS…"
      : state === "Unavailable" || state === "Partial feed"
        ? "Automatic retries are on"
        : feed.historyAt
          ? "History checked at " + short(feed.historyAt)
          : "Waiting for history",
  );
  put("start", short(from));
  put("until", short(now));
  $("range").value = Math.round((at - from) / 1000);
  $("range").setAttribute("aria-valuetext", short(at));
  $("play").disabled = $("range").disabled = !feed.historyAt || !newest;
  $("end").disabled = !replay;
  $("replaying").hidden = !replay;
  put("replaying", "Replay · " + short(at));
  graph(bins, at, from);
  $("center").disabled = !sel;
  const note =
    data.failed && data.loaded + data.failed === data.total
      ? "Some streets unavailable. Reload to retry."
      : !data.loaded
        ? "Loading map…"
        : "";
  $("notice").hidden = !note;
  put("notice", note);
  $("focus").hidden = track === null;
  if (track !== null)
    put(
      "focus",
      "Truck " +
        (feed.current.get(track)?.label || feed.tracks.get(track)?.[0]?.label || track) +
        " · Show all",
    );
  $("selection").hidden = !sel;
  const atHome = !!isSaved() && covered;
  put("pin", isSaved() ? "Remove" : saved ? "Move home here" : "Set as home");
  $("pin").hidden = !!sel && !covered && !isSaved();
  $("pin").setAttribute(
    "aria-label",
    isSaved() ? "Remove saved block" : saved ? "Move home here" : "Set as home",
  );
  $("home").hidden = !saved || !!isSaved();
  $("saveError").hidden = !saveError;
  put("name", (atHome ? "Home · " : "") + (sel?.[2] || ""));
  $("name").title = sel?.[2] || "";
  put("findText", saved || sel ? "Other streets" : "Choose home block");
  $("report").classList.toggle("atHome", !!atHome);
  $("drive").hidden = !atHome || replay;
  if (atHome && !replay) {
    const cleared = Number.isFinite(saved[3]) && saved[3] > 0 && saved[3] <= now ? saved[3] : null;
    const stamp = cleared
      ? new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone: "America/Chicago",
        }).format(cleared)
      : "";
    put(
      "driveReport",
      (cleared ? "Shoveled " + stamp + ". " : "") +
        Reports.driveway(cleared, hit, now, state, feed.windowMs),
    );
    put("clearDrive", cleared ? "Log again" : "I shoveled");
    $("undo").hidden = !cleared;
  }
  const [title, body] = Reports.answer({
    sel,
    covered,
    state,
    hit,
    replay,
    time: hit && short(hit.t),
    age: hit && ageText(at - hit.t),
  });
  put(
    "headline",
    pendingHome
      ? "Opening your block…"
      : atHome && hit
        ? "Truck near home " + ageText(at - hit.t)
        : title,
  );
  put(
    "detail",
    pendingHome
      ? "Locating your road on the Plymouth map."
      : (replay ? "Replay at " + short(at) + " · " : "") + body,
  );
  $("caveat").hidden = !covered;
  const list = [...(covered ? near : positions).values()].sort((a, b) => b.t - a.t);
  put(
    "area",
    atHome ? "Within ½ mile of home" : covered && newest ? "Within ½ mile" : "City activity",
  );
  const count = list.length,
    seen = targets.length;
  const period = replay ? "so far in replay" : "in three hours";
  let message = count
    ? count + " truck" + (count === 1 ? "" : "s") + " reported " + period + "."
    : state === "Checking"
      ? "Checking Plymouth’s GPS feed…"
      : state === "No reports"
        ? sel
          ? "No GPS reports to replay in the last three hours."
          : "No city trucks reported in the past three hours."
        : state === "Unavailable"
          ? "City GPS unavailable. Retrying automatically."
          : state === "Partial feed"
            ? "Some GPS updates are missing. Retrying…"
            : "No truck reports " + period + ".";
  if (state === "Stale GPS") message += " Latest city report " + ageText(now - newest) + ".";
  if (seen) message += " " + seen + " " + (seen === 1 ? "marker" : "markers") + " in view.";
  put("summary", message);
  showVehicles(list);
  $("legend").hidden = !newest;
  put(
    "health",
    "Positions (5 sec) · " +
      (feed.liveError
        ? "unavailable"
        : feed.liveAt
          ? clockFormat.format(feed.liveAt)
          : "checking") +
      ". History (30 sec) · " +
      (feed.historyError
        ? "unavailable"
        : feed.historyAt
          ? clockFormat.format(feed.historyAt)
          : "checking") +
      ". " +
      (newest
        ? "Newest GPS · " + clockFormat.format(newest) + "."
        : "No locations received in the three-hour window."),
  );
}
function select(p, zoom) {
  pendingHome = null;
  sel = p;
  track = null;
  saveError = false;
  if (zoom) {
    cx = p[0];
    cy = p[1];
    span = 1250;
  }
  paint();
}
function storeHome(p) {
  saved = p;
  try {
    if (saved) localStorage.setItem(key, JSON.stringify(saved));
    else localStorage.removeItem(key);
    saveError = false;
  } catch {
    put("saveError", "Browser storage unavailable. Changes apply to this tab only.");
    saveError = true;
  }
  draw();
}
$("pin").onclick = () => storeHome(isSaved() ? null : sel.slice(0, 3));
$("clearDrive").onclick = () => {
  if (isSaved() && cut === null) storeHome([...saved.slice(0, 3), Date.now()]);
};
$("undo").onclick = () => {
  if (isSaved()) storeHome(saved.slice(0, 3));
};
$("center").onclick = $("locate").onclick = () => {
  if (sel) select(sel, true);
  else {
    span = 8200;
    cx = 850;
    cy = 500;
    paint();
  }
};
$("home").onclick = () => {
  stop();
  cut = null;
  select(saved, true);
};
$("info").onclick = $("about").onclick = () => $("source").showModal();
$("dismiss").onclick = () => $("source").close();
$("refresh").onclick = $("retry").onclick = async () => {
  for (const id of ["retry", "refresh"]) $(id).disabled = true;
  put("refresh", "Checking…");
  put("retryText", "Checking…");
  await Fleet.refresh();
  for (const id of ["retry", "refresh"]) $(id).disabled = false;
  put("refresh", "Refresh GPS");
  put("retryText", "Refresh");
};
$("city").onclick = () => {
  pendingHome = null;
  cx = -350;
  cy = 200;
  span = 11000;
  track = null;
  sel = null;
  paint();
};
$("focus").onclick = () => {
  track = null;
  draw();
};
function pick(x, y) {
  for (const t of targets) {
    if (dist(x - t.x, y - t.y) < 20) {
      track = track === t.id ? null : t.id;
      draw();
      return;
    }
  }
  const found = nearestRoad(x, y, 20);
  if (found) select(found, !sel || span > 3400);
  else {
    track = null;
    draw();
  }
}
function nearestRoad(x, y, best) {
  let found;
  for (const k of ["main", "street"])
    for (const [n, pts, f] of data[k]) {
      if (!visible(f)) continue;
      for (let i = 1; i < pts.length; i++) {
        const [u, v] = pts[i - 1],
          dx = pts[i][0] - u,
          dy = pts[i][1] - v;
        const t = clamp(((x - X(u)) * dx + (y - Y(v)) * dy) / (R * (dx * dx + dy * dy) || 1), 0, 1);
        const a = u + dx * t,
          b = v + dy * t,
          d = dist(X(a) - x, Y(b) - y);
        if (d < best) {
          found = [a, b, n];
          best = d;
        }
      }
    }
  return found;
}
function resolveHome() {
  if (!pendingHome || !W || !H || !data.total) return;
  const road = nearestRoad(X(pendingHome[0]), Y(pendingHome[1]), 24 * R);
  if (road && Reports.inside(road, cityLimits)) {
    select(road, true);
    if (!saved) storeHome(road);
  } else if (data.loaded + data.failed === data.total) {
    pendingHome = null;
    if (saved) select(saved, true);
    put("saveError", "Couldn't locate that block. Tap a road or reload the page.");
    saveError = true;
  }
}
window.addEventListener("hashchange", () => {
  const cell = Reports.homeCell(location.hash, cityLimits);
  if (!cell) return;
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch {}
  stop();
  cut = null;
  if (saved && Math.hypot(cell[0] - saved[0], cell[1] - saved[1]) < 60) {
    select(saved, true);
    return;
  }
  pendingHome = cell;
  sel = null;
  track = null;
  [cx, cy] = cell;
  span = 1060;
  paint();
  resolveHome();
});
const touches = new Map();
let gesture = null,
  frame;
function schedule() {
  cx = clamp(cx, -7200, 6900);
  cy = clamp(cy, -6350, 5570);
  if (!frame)
    frame = requestAnimationFrame(() => {
      frame = null;
      paint();
    });
}
function zoom(f, x = W / 2, y = H / 2) {
  const next = clamp(span * f, 390, 15500);
  cx += ((x - W / 2) * (1 - next / span)) / R;
  cy += ((y - H / 2) * (1 - next / span)) / R;
  span = next;
  schedule();
}
$("plus").onclick = () => zoom(0.65);
$("minus").onclick = () => zoom(1.54);
cv.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(clamp(e.deltaY * 0.002, -0.5, 0.5)), e.offsetX, e.offsetY);
};
cv.onkeydown = (e) => {
  const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[
    e.key
  ];
  if (delta) {
    cx += delta[0] * span * 0.15;
    cy += delta[1] * span * 0.15;
    schedule();
  } else if (["+", "="].includes(e.key)) zoom(0.65);
  else if (e.key === "-") zoom(1.54);
  else if (e.key === "Enter") pick(W / 2, H / 2);
  else return;
  e.preventDefault();
};
function fingers() {
  let [a, b] = touches.values();
  b = b || a;
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(1, dist(a[0] - b[0], a[1] - b[1]))];
}
function resetGesture(tap) {
  gesture = { start: fingers(), cx, cy, span, R, tap };
}
cv.onpointerdown = (e) => {
  cv.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, [e.offsetX, e.offsetY]);
  resetGesture(touches.size === 1);
};
cv.onpointermove = (e) => {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [e.offsetX, e.offsetY]);
  const [x, y, d] = fingers(),
    g = gesture,
    [a, b, s] = g.start;
  if (g.tap && dist(x - a, y - b) < 5) return;
  g.tap = false;
  span = clamp((g.span * s) / d, 390, 15500);
  cx = g.cx + (a - W / 2 - ((x - W / 2) * span) / g.span) / g.R;
  cy = g.cy + (b - H / 2 - ((y - H / 2) * span) / g.span) / g.R;
  schedule();
};
cv.onpointercancel = cv.onpointerup = (e) => {
  if (!touches.delete(e.pointerId)) return;
  if (e.type === "pointerup" && gesture.tap) pick(e.offsetX, e.offsetY);
  if (touches.size) resetGesture(false);
  else gesture = null;
};
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/avenue/g, "ave")
    .replace(/boulevard/g, "blvd")
    .replace(/lane/g, "ln")
    .replace(/road/g, "rd")
    .replace(/street/g, "st")
    .replace(/north/g, "n")
    .replace(/[.\s-]/g, "");
function search() {
  const q = norm($("query").value),
    matches = $("matches");
  matches.replaceChildren();
  if (!q) {
    matches.textContent = "Enter part of a street name.";
    return;
  }
  const found = [],
    roads = [...data.street, ...data.main];
  for (const [n, p] of roads) {
    if (!norm(n).includes(q)) continue;
    const i = Math.floor(p.length / 2),
      [x, y] = p[i];
    if (found.some((a) => a.n === n && dist(a.x - x, a.y - y) < 420)) continue;
    found.push({ n, x, y, weight: (norm(n).startsWith(q) ? 0 : 30000) + dist(x - cx, y - cy) });
  }
  found.sort((a, b) => a.weight - b.weight);
  for (const { n, x, y } of found.slice(0, 35)) {
    const btn = document.createElement("button"),
      sub = document.createElement("small");
    btn.textContent = n;
    sub.textContent =
      (y < -1400 ? "North" : y > 1400 ? "South" : "Central") +
      (x < -1450 ? " west" : x > 1450 ? " east" : "");
    const near = roads.find(
      ([r, p, b]) =>
        r !== n &&
        b.x1 >= x - 90 &&
        b.x0 <= x + 90 &&
        b.y1 >= y - 90 &&
        b.y0 <= y + 90 &&
        p.some(([u, v]) => dist(u - x, v - y) < 90),
    );
    if (near) sub.textContent = "by " + near[0];
    btn.append(sub);
    btn.onclick = () => {
      select([x, y, n], true);
      $("search").close();
    };
    matches.append(btn);
  }
  if (!found.length)
    matches.textContent =
      data.loaded + data.failed < data.total
        ? "Still loading streets…"
        : data.failed
          ? "Some map data could not load. Reload to retry."
          : "No local match. Try a shorter street name.";
}
$("find").onclick = () => {
  $("query").value = "";
  search();
  $("search").showModal();
  $("query").focus();
};
$("close").onclick = () => $("search").close();
$("query").oninput = search;
$("query").onkeydown = (e) => {
  if (e.key === "Enter") $("matches").querySelector("button")?.click();
};
function stop() {
  clearInterval(running);
  running = null;
  $("play").innerHTML =
    '<svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor"><path d="M5 2 18 10 5 18Z"/></svg>';
  $("play").setAttribute("aria-label", "Play replay");
}
$("range").oninput = (e) => {
  stop();
  cut = +e.target.value === 10800 ? null : Date.now() - feed.windowMs + e.target.value * 1000;
  draw();
};
$("end").onclick = () => {
  stop();
  cut = null;
  track = null;
  draw();
};
$("play").onclick = () => {
  if (running) return stop();
  if (!cut) cut = Date.now() - feed.windowMs;
  $("play").setAttribute("aria-label", "Pause replay");
  $("play").innerHTML =
    '<svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor"><path d="M4 2H8V18H4ZM12 2H16V18H12Z"/></svg>';
  running = setInterval(() => {
    cut += 15000;
    if (cut >= Date.now()) {
      cut = null;
      stop();
    }
    draw();
  }, 100);
};
stop();
paint();
new ResizeObserver(() => {
  paint();
  resolveHome();
}).observe(cv);
document.fonts.ready.then(paint);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
  else paint();
});
setInterval(() => {
  if (cut && cut < Date.now() - feed.windowMs) cut = Date.now() - feed.windowMs;
  if (!running) draw();
}, 1000);
Fleet.start(draw);
let tileTimer;
Streets.load(cx, cy, () => {
  if (!tileTimer)
    tileTimer = setTimeout(() => {
      tileTimer = null;
      resolveHome();
      schedule();
      if (
        $("search").open &&
        (!$("matches").children.length || data.loaded + data.failed === data.total)
      )
        search();
    }, 160);
});
