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
        "Check your street",
        "Search or tap a road to check for a city truck near your block in the last three hours.",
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
  return { inside, status, answer, radius, nearby };
})();
