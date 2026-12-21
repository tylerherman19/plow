const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = ["streets.js", "boundary.js", "report.js"]
  .map((name) => fs.readFileSync(__dirname + "/" + name, "utf8"))
  .join("\n");
const { Reports, cityLimits } = vm.runInNewContext(source + "\n({Reports,cityLimits})", {
  TextDecoder,
});
const now = 1800000000000;
const healthy = { liveAt: now, historyAt: now };
const title = (state, other = {}) =>
  Reports.answer({ sel: true, covered: true, state, ...other })[0];

test("city limits use city geometry, including points inside the tile set but outside the city", () => {
  assert.equal(Reports.inside([0, 0], cityLimits), true);
  // The city of Medicine Lake sits inside the outer Plymouth boundary.
  assert.equal(Reports.inside([3900, 2800], cityLimits), false);
  assert.equal(Reports.inside([6000, 0], cityLimits), false);
  assert.equal(title("Unavailable", { covered: false }), "Outside Plymouth");
});
test("empty or stale reports and failed polls cannot produce a negative pass finding", () => {
  for (const [fields, latest, expected] of [
    [{ liveAt: 0 }, 0, "Checking"],
    [{}, 0, "No reports"],
    [{}, now - 900001, "Stale GPS"],
    [{ historyError: true }, now, "Partial feed"],
    [{ liveError: true, historyError: true }, now, "Unavailable"],
    [{ liveAt: now - 20001, historyAt: now - 90001 }, now, "Unavailable"],
  ]) {
    const status = Reports.status({ ...healthy, ...fields }, now, latest);
    assert.equal(status, expected);
    assert.notEqual(title(status), "No pass observed");
  }
  assert.equal(title(Reports.status(healthy, now, now)), "No pass observed");
});
test("known observations survive failed updates and include uncertainty", () => {
  const [heading, detail] = Reports.answer({
    sel: true,
    covered: true,
    state: "Partial feed",
    hit: { label: "TEST", salt: true },
    time: "10 AM",
    age: "8 min ago",
  });
  assert.match(heading, /8 min ago/);
  assert.match(detail, /cross street/);
  assert.match(detail, /Last known report/);
  assert.match(detail, /spreader setting/);
});

test("only valid Plymouth home cells open a location", () => {
  const home = "#home=" + (500).toString(36).repeat(2);
  assert.equal(Reports.homeCell(home, cityLimits).join(","), "0,0");
  for (const bad of ["#home=0000", "#home=zzzz", "#home=invalid", home + "!", ""])
    assert.equal(Reports.homeCell(bad, cityLimits), null);
});
test("driveway status uses only later observations and limits negative findings", () => {
  const note = (t, state = "Updating", age = 120000) =>
    Reports.driveway(now - age, t ? { t } : null, now, state, 10800000);
  assert.match(note(now - 30000), /afterward/);
  assert.match(note(now - 130000), /No nearby report/);
  assert.match(note(null, "Partial feed"), /inconclusive/);
  assert.match(note(null, "Updating", 11000000), /three hours/);
});
