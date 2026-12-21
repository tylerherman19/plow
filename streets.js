// Minimal reader for the OpenMapTiles layers used by the map.
// All views use a common local projection in metres about central Plymouth.
const Streets = (() => {
  const decoder = new TextDecoder();
  const data = {
    building: [],
    street: [],
    main: [],
    path: [],
    park: [],
    water: [],
    lake: [],
    loaded: 0,
    failed: 0,
    total: 0,
  };
  const project = (lon, lat) => [(lon + 93.47) * 78800, (45.024 - lat) * 111130];
  function integer(r) {
    let v = 0,
      factor = 1;
    for (let i = 0; i < 10; i++) {
      if (r.pos >= r.b.length) throw Error("Short tile");
      const n = r.b[r.pos++];
      v += (n & 127) * factor;
      if (n < 128) return v;
      factor *= 128;
    }
    throw Error("Bad varint");
  }
  function fields(bytes) {
    const r = { b: bytes, pos: 0 },
      out = {};
    while (r.pos < bytes.length) {
      const key = integer(r),
        field = key >> 3,
        wire = key & 7;
      let v;
      if (wire === 0) v = integer(r);
      else if (wire === 2) {
        const size = integer(r);
        v = bytes.subarray(r.pos, r.pos + size);
        r.pos += size;
      } else if (wire === 1 || wire === 5) {
        r.pos += wire === 1 ? 8 : 4;
        continue;
      } else throw Error("Unsupported tile field");
      (out[field] ??= []).push(v);
    }
    return out;
  }
  const zig = (u) => (u >>> 1) ^ -(u & 1);
  function paths(bytes, point) {
    const r = { b: bytes, pos: 0 },
      list = [];
    let x = 0,
      y = 0,
      p;
    while (r.pos < bytes.length) {
      const command = integer(r),
        op = command & 7,
        count = command >>> 3;
      if (op === 7) continue;
      if (op !== 1 && op !== 2) throw Error("Bad geometry");
      for (let i = 0; i < count; i++) {
        if (op === 1) {
          p = [];
          list.push(p);
        }
        x += zig(integer(r));
        y += zig(integer(r));
        p.push(point(x, y));
      }
    }
    return list;
  }
  function short(n) {
    const words = {
      North: "N",
      South: "S",
      Avenue: "Ave",
      Street: "St",
      Place: "Pl",
      Lane: "Ln",
      Boulevard: "Blvd",
      Road: "Rd",
      Highway: "Hwy",
      Parkway: "Pkwy",
      Court: "Ct",
      Circle: "Cir",
      Drive: "Dr",
    };
    return n
      .split(" ")
      .map((w) => (Object.hasOwn(words, w) ? words[w] : w))
      .join(" ");
  }
  function decode(bytes, x, y) {
    const result = [];
    for (const raw of fields(bytes)[3] || []) {
      const layer = fields(raw),
        k = decoder.decode(layer[1][0]);
      if (
        ![
          "building",
          "transportation_name",
          "transportation",
          "water",
          "water_name",
          "landcover",
          "park",
        ].includes(k)
      )
        continue;
      const keys = (layer[3] || []).map((b) => decoder.decode(b));
      const vals = (layer[4] || []).map((b) =>
        decoder.decode(fields(b)[1]?.[0] || new Uint8Array()),
      );
      const size = layer[5]?.[0] || 4096;
      function point(i, j) {
        const lon = ((x + i / size) * 360) / 16384 - 180;
        const lat = (Math.atan(Math.sinh(Math.PI * (1 - (y + j / size) / 8192))) * 180) / Math.PI;
        return project(lon, lat);
      }
      for (const rawFeature of layer[2] || []) {
        const f = fields(rawFeature),
          tags = {};
        for (const b of f[2] || []) {
          const r = { b, pos: 0 };
          while (r.pos < b.length) {
            const key = keys[integer(r)],
              val = vals[integer(r)];
            if (key === "class" || key === "name" || key === "ref") tags[key] = val;
          }
        }
        const cl = tags.class,
          name = short(tags.name || tags.ref || "");
        let type;
        if (k === "building") type = "building";
        else if (k === "water") type = "water";
        else if (k === "water_name" && name) type = "lake";
        else if (k === "park" || (k === "landcover" && ["wood", "wetland", "grass"].includes(cl)))
          type = "park";
        else if (
          k === "transportation_name" &&
          name &&
          f[3]?.[0] === 2 &&
          !["path", "rail", "transit", "track"].includes(cl)
        )
          type = ["motorway", "primary", "secondary", "tertiary", "trunk"].includes(cl)
            ? "main"
            : "street";
        else if (
          k === "transportation" &&
          f[3]?.[0] === 2 &&
          ["service", "path", "track"].includes(cl)
        )
          type = "path";
        else continue;
        for (const p of paths(f[4][0], point)) {
          if (type === "lake") {
            result.push([type, [name, ...p[Math.floor(p.length / 2)]]]);
            continue;
          }
          if (p.length < 2) continue;
          let x0 = Infinity,
            x1 = -Infinity,
            y0 = Infinity,
            y1 = -Infinity;
          for (const [a, b] of p) {
            x0 = Math.min(a, x0);
            x1 = Math.max(a, x1);
            y0 = Math.min(b, y0);
            y1 = Math.max(b, y1);
          }
          const len = Math.hypot(x1 - x0, y1 - y0);
          if (type === "path" && len < 25) continue;
          result.push([type, [name, p, { x0, x1, y0, y1, len }]]);
        }
      }
    }
    return result;
  }
  async function load(cx, cy, notify) {
    // Fixed Plymouth tile set, closest first. No addresses or pin coordinates in URLs.
    const queue = [];
    for (let x = 3933; x <= 3942; x++)
      for (let y = 5888; y <= 5895; y++) {
        const [a, b] = project(
          ((x + 0.5) * 360) / 16384 - 180,
          (Math.atan(Math.sinh(Math.PI * (1 - (y + 0.5) / 8192))) * 180) / Math.PI,
        );
        queue.push({ x, y, d: Math.hypot(a - cx, b - cy) });
      }
    data.total = queue.length;
    queue.sort((a, b) => a.d - b.d);
    async function worker() {
      while (queue.length) {
        const item = queue.shift(),
          { x, y } = item;
        const controller = new AbortController(),
          timer = setTimeout(() => controller.abort(), 15000);
        try {
          const url = "https://tiles.openfreemap.org/planet/latest/14/" + x + "/" + y + ".pbf";
          const res = await fetch(url, { signal: controller.signal });
          if (!res.ok) throw Error("Street data HTTP " + res.status);
          const list = decode(new Uint8Array(await res.arrayBuffer()), x, y);
          for (const [key, feature] of list) data[key].push(feature);
          data.loaded++;
        } catch (err) {
          if (!item.retried) {
            item.retried = true;
            queue.push(item);
          } else {
            data.failed++;
            console.warn("Tile unavailable", x, y, err.message);
          }
        } finally {
          clearTimeout(timer);
          notify();
        }
      }
    }
    await Promise.all(Array.from({ length: 5 }, worker));
  }
  return { data, load, project };
})();
