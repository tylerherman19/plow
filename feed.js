// Both the replay and today's positions are citywide. No location is transmitted.
const Fleet = (() => {
  const base = "https://plymap.plymouthmn.gov/webgis/rest/services/PreCiseAssets/MapServer/";
  const fleet = "FleetName IN ('City of Plymouth Streets','Streets Cul de sac')";
  const fields =
    "AssetID,AssetName,Latitude,Longitude,RecordDateTime,Heading,Speed,GranularSetting,PrewetSetting,DirectSetting";
  const tracks = new Map(),
    current = new Map(),
    windowMs = 10800000;
  const state = {
    tracks,
    current,
    windowMs,
    liveAt: 0,
    historyAt: 0,
    liveError: false,
    historyError: false,
    loading: true,
  };
  let notify,
    liveBusy = false,
    historyBusy = false;
  function normalize(a) {
    const { AssetID: id, AssetName: name, Latitude: lat, Longitude: lon, RecordDateTime: t } = a;
    if (
      id == null ||
      !Number.isFinite(t) ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat - 45.024) > 0.2 ||
      Math.abs(lon + 93.47) > 0.3
    )
      return;
    const [x, y] = Streets.project(lon, lat);
    return {
      id,
      label: String(name || id)
        .trim()
        .split(/\s+/)[0]
        .slice(0, 8),
      x,
      y,
      t,
      speed: a.Speed,
      angle: a.Heading,
      salt: [a.GranularSetting, a.PrewetSetting, a.DirectSetting].some((r) => r > 0),
    };
  }
  function sql(t) {
    return "TIMESTAMP '" + new Date(t).toISOString().slice(0, 19).replace("T", " ") + "'";
  }
  async function query(layer, params) {
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 20000);
    try {
      const q = new URLSearchParams({
        f: "json",
        where: fleet,
        returnGeometry: "false",
        outFields: fields,
        ...params,
      });
      const res = await fetch(base + layer + "/query?" + q, {
        signal: controller.signal,
        cache: "no-store",
        credentials: "omit",
      });
      if (!res.ok) throw Error("City feed HTTP " + res.status);
      const json = await res.json();
      if (json.error || !Array.isArray(json.features))
        throw Error(json.error?.message || "City data missing");
      return json;
    } finally {
      clearTimeout(timer);
    }
  }
  async function poll() {
    if (liveBusy || document.hidden) return;
    liveBusy = true;
    try {
      const json = await query(5, {});
      if (json.exceededTransferLimit) throw Error("Incomplete positions");
      current.clear();
      for (const f of json.features) {
        const p = normalize(f.attributes);
        if (p && p.t <= Date.now() + 15000) current.set(p.id, p);
      }
      if (json.features.length && !current.size) throw Error("Invalid positions");
      state.liveAt = Date.now();
      state.liveError = false;
    } catch (e) {
      state.liveError = true;
      console.warn("Positions", e.message);
    } finally {
      liveBusy = false;
      notify();
    }
  }
  // A fixed end time keeps new GPS reports out of a paginated batch.
  async function history() {
    if (historyBusy || document.hidden) return;
    historyBusy = true;
    const end = Date.now(),
      start = Math.max(end - windowMs, state.historyAt - 120000),
      batch = new Map();
    let offset = 0;
    try {
      while (true) {
        const json = await query(4, {
          where:
            fleet + " AND RecordDateTime >= " + sql(start) + " AND RecordDateTime < " + sql(end),
          orderByFields: "RecordDateTime DESC,OBJECTID DESC",
          resultOffset: offset,
          resultRecordCount: 5000,
        });
        for (const f of json.features) {
          const p = normalize(f.attributes);
          if (!p) continue;
          if (!batch.has(p.id)) batch.set(p.id, new Map());
          batch.get(p.id).set(p.t, p);
        }
        offset += json.features.length;
        if (!json.exceededTransferLimit) break;
        if (!json.features.length || offset >= 150000) throw Error("Incomplete track history");
      }
      if (offset && !batch.size) throw Error("Invalid history");
      for (const id of new Set([...tracks.keys(), ...batch.keys()])) {
        const merged = new Map();
        for (const p of tracks.get(id) || []) if (p.t >= end - windowMs - 60000) merged.set(p.t, p);
        for (const [t, p] of batch.get(id) || []) merged.set(t, p);
        if (merged.size)
          tracks.set(
            id,
            [...merged.values()].sort((a, b) => a.t - b.t),
          );
        else tracks.delete(id);
      }
      state.historyAt = end;
      state.historyError = false;
    } catch (e) {
      state.historyError = true;
      console.warn("Trails", e.message);
    } finally {
      state.loading = false;
      historyBusy = false;
      notify();
    }
  }
  function start(fn) {
    notify = fn;
    poll();
    history();
    setInterval(poll, 5000);
    setInterval(history, 30000);
    function resume() {
      if (!document.hidden) {
        poll();
        history();
        notify();
      }
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
  }
  return { start, state, refresh: () => Promise.all([poll(), history()]) };
})();
