// GPS observations, never inferred crossings of interpolated trail segments.
const Reports = (() => {
  const radius = 33,
    nearby = 804.672;
  function inside([x, y], rings) {
    let result = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [a, b] = ring[i],
          [c, d] = ring[j];
        if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) result = !result;
      }
    }
    return result;
  }
  function status(feed, now, newest) {
    const liveFail = feed.liveError || (feed.liveAt && now - feed.liveAt > 20000);
    const histFail = feed.historyError || (feed.historyAt && now - feed.historyAt > 90000);
    if (liveFail && histFail) return "Unavailable";
    if (liveFail || histFail) return "Partial feed";
    if (!feed.liveAt || !feed.historyAt) return "Checking";
    if (!newest) return "No reports";
    if (now - newest > 900000) return "Stale GPS";
    return "Updating";
  }
  function answer({ sel, covered, state, hit, replay, time, age }) {
    if (!sel)
      return [
        "Plymouth today",
        "Save your block once to open here with a truck report and your driveway log.",
      ];
    if (!covered)
      return [
        "Outside Plymouth",
        "This pin is beyond the city limits. Choose another stretch of road to check Plymouth trucks.",
      ];
    if (hit)
      return [
        "Truck near pin " + age,
        "Truck " +
          hit.label +
          " reported within 33 m at " +
          time +
          ", possibly on a cross street." +
          (hit.salt ? " Positive spreader setting." : "") +
          (state !== "Updating" ? " Last known report only." : ""),
      ];
    if (state === "Checking")
      return ["Checking your block…", "Waiting for Plymouth’s GPS history."];
    if (state === "Unavailable")
      return ["GPS unavailable", "The city feed didn’t respond. We’ll retry automatically."];
    if (state === "Partial feed")
      return [
        "Incomplete GPS data",
        "Some updates are missing. We can’t rule out a pass near this pin.",
      ];
    if (state === "No reports")
      return [
        "No city GPS reports",
        "No trucks reported citywide in the past three hours. We can’t tell if one passed here.",
      ];
    if (state === "Stale GPS")
      return ["GPS reports are old", "No recent citywide updates. A pass could be missing."];
    return [
      "No pass observed",
      "No truck GPS within 33 m " +
        (replay ? "so far in this replay." : "in the past three hours.") +
        " Gaps can hide a pass.",
    ];
  }
  // A browser-only link carries a 20 m map cell, never an address or a user ID.
  function homeCell(hash, rings) {
    const match = /^#home=([a-z0-9]{2})([a-z0-9]{2})$/i.exec(hash);
    if (!match) return null;
    const point = match.slice(1).map((n) => (parseInt(n, 36) - 500) * 20);
    return inside(point, rings) ? point : null;
  }
  function driveway(cleared, hit, now, state, windowMs) {
    if (!cleared) return "Log when you shovel to watch for later truck reports.";
    if (hit && hit.t > cleared)
      return "A truck reported nearby afterward. Check the driveway entrance for a ridge.";
    if (state !== "Updating") return "GPS is inconclusive. Check the end of the driveway.";
    if (now - cleared > windowMs)
      return "Only the last three hours are visible. Check the driveway entrance.";
    return "No nearby report since you shoveled. GPS gaps can hide a pass.";
  }
  return { inside, status, answer, radius, nearby, homeCell, driveway };
})();
