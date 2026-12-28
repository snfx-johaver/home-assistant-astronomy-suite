/**
 * Regression tests for the v1.10.2 card rendering fixes.
 *
 * Run with: node --test tests/
 * These exercise the pure rendering logic of the bundles. They cannot verify
 * visual layout in a real browser.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  BUNDLES,
  loadBundle,
  loadBundleWithSandbox,
  makeHass,
  makeState,
  stubCanvasShadowRoot,
} from "./harness.mjs";

const deepsky = loadBundle(BUNDLES.deepsky, [
  "dskObjectName",
  "dskResolveLabelCollisions",
  "dskTextWidth",
  "NightSkyHighlights2Card",
  "NightSkyHighlights2CardEditor",
  "DsoTonightTableCard",
  "DsoYardMapCard",
  "DsoYardMapCardEditor",
  "DsoPanoramaCard",
  "DsoDomeCard",
]);

const astronomy = loadBundle(BUNDLES.astronomy, [
  "parseDate",
  "formatCountdown",
  "RocketLaunchCard",
  "IssTrackerCard",
  "EarthObservationCard",
  "EarthObservationCardEditor",
]);

test("Sky Map cardinal labels match north-up azimuth positions and the house map", () => {
  const card = new deepsky.DsoYardMapCard();
  card.setConfig({});
  const states = {};
  for (const [planet, az] of [["mars", 90], ["jupiter", 270], ["saturn", 0], ["venus", 180]]) {
    states[`sensor.nasa_astronomy_ephemeris_${planet}_altitude`] = makeState("alt", "45");
    states[`sensor.nasa_astronomy_ephemeris_${planet}_azimuth`] = makeState("az", String(az));
  }
  card.hass = makeHass(states);
  const html = card.shadowRoot.innerHTML;
  const objects = [...html.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="[45]"[^>]*><title>(\w+)/g)];
  const positions = Object.fromEntries(objects.map(match => [match[3], [Number(match[1]), Number(match[2])]]));
  assert.ok(positions.Mars[0] > 150, "east azimuth is right of north");
  assert.ok(positions.Jupiter[0] < 150, "west azimuth is left of north");
  assert.ok(positions.Saturn[1] < 150, "north is at the top");
  assert.ok(positions.Venus[1] > 150, "south is at the bottom");
  assert.match(html, /<text x="8"[^>]*>W<\/text>/);
  assert.match(html, /<text x="292"[^>]*>E<\/text>/);
});

function withEscapingDocument(sandbox) {
  sandbox.document.createElement = () => {
    let innerHTML = "";
    return {
      get innerHTML() { return innerHTML; },
      set textContent(value) {
        innerHTML = String(value)
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;");
      },
    };
  };
}

test("launch card distinguishes missing sensors from unavailable launch data", () => {
  const { bindings } = loadBundleWithSandbox(BUNDLES.astronomy, ["RocketLaunchCard"], withEscapingDocument);
  const card = new bindings.RocketLaunchCard();
  card.setConfig({ max_launches: 1 });
  card.hass = makeHass({});
  assert.match(card.shadowRoot.innerHTML, /Launch sensor not found.*card editor/);
  const id = "sensor.astronomy_space_suite_rocket_launch_5";
  card.hass = makeHass({ [id]: makeState(id, "unknown") });
  assert.match(card.shadowRoot.innerHTML, /Launch data is unavailable right now/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /Launch sensor not found/);
  card.hass = makeHass({ [id]: makeState(id, "Falcon", { name: "Falcon" }) });
  assert.match(card.shadowRoot.innerHTML, /Falcon/);
});

test("launch editor selects sensors while preserving existing prefixes", () => {
  const { bindings } = loadBundleWithSandbox(BUNDLES.astronomy, ["RocketLaunchCard", "RocketLaunchCardEditor"], withEscapingDocument);
  const editor = new bindings.RocketLaunchCardEditor();
  const listeners = {};
  const picker = { addEventListener: (name, fn) => { listeners[name] = fn; } };
  editor.shadowRoot.getElementById = id => id === "launch_entity" ? picker : null;
  const events = [];
  editor.dispatchEvent = event => events.push(event);
  editor.setConfig({ entity_prefix: "sensor.custom_launch" });
  assert.match(editor._editorTemplate(), /<ha-entity-picker id="launch_entity"/);
  assert.equal(picker.value, "sensor.custom_launch_1");
  listeners["value-changed"]({ detail: { value: "sensor.other_launch_3" } });
  assert.equal(events.at(-1).detail.config.launch_entity, "sensor.other_launch_3");
  assert.equal(events.at(-1).detail.config.entity_prefix, "sensor.custom_launch");
  editor.setConfig({ ...events.at(-1).detail.config });
  assert.equal(picker.value, "sensor.other_launch_3");

  const card = new bindings.RocketLaunchCard();
  card.setConfig(editor._config);
  const id = "sensor.other_launch_5";
  card.hass = makeHass({ [id]: makeState(id, "Mission", { name: "Mission" }) });
  assert.match(card.shadowRoot.innerHTML, /Mission/);
  card.hass = makeHass({ [id]: makeState(id, "unknown") });
  assert.match(card.shadowRoot.innerHTML, /Launch data is unavailable/);

  card.setConfig({ launch_entity: "sensor.single_launch" });
  card.hass = makeHass({ "sensor.single_launch": makeState("sensor.single_launch", "Solo", { name: "Solo" }) });
  assert.match(card.shadowRoot.innerHTML, /Solo/);

  card.setConfig({ entity_prefix: "sensor.custom_launch" });
  card.hass = makeHass({ "sensor.custom_launch_2": makeState("sensor.custom_launch_2", "Legacy", { name: "Legacy" }) });
  assert.match(card.shadowRoot.innerHTML, /Legacy/);
});

const neoBindings = loadBundleWithSandbox(
  BUNDLES.astronomy, ["NeoThreatCard", "NeoThreatCardEditor"], withEscapingDocument,
).bindings;

const highlightsBindings = loadBundleWithSandbox(
  BUNDLES.astronomy, ["NightSkyHighlightsCard", "NightSkyHighlightsEditor"], withEscapingDocument,
).bindings;

const orreryBindings = loadBundleWithSandbox(
  BUNDLES.astronomy, ["SolarSystemCard", "SolarSystemCardEditor", "calculatePlanetPosition", "buildOrbitPath"], withEscapingDocument,
).bindings;

test("orrery adds optional Uranus and Neptune without changing existing planet selection", () => {
  const card = new orreryBindings.SolarSystemCard();
  card.setConfig({});
  card._render();
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-planet="(?:Uranus|Neptune)"/);
  for (const name of ["Uranus", "Neptune"]) {
    card.setConfig({ [`show_${name.toLowerCase()}`]: true, show_stats: false });
    card._render();
    assert.match(card.shadowRoot.innerHTML, new RegExp(`data-planet="${name}"`));
    assert.match(card.shadowRoot.innerHTML, /Compressed spacing · not to scale/);
    const other = name === "Uranus" ? "Neptune" : "Uranus";
    assert.doesNotMatch(card.shadowRoot.innerHTML, new RegExp(`data-planet="${other}"`));
  }
});

test("outer planet positions stay finite and within plausible heliocentric distances", () => {
  for (const [name, min, max] of [["Uranus", 18, 21], ["Neptune", 29, 31]]) {
    for (const year of [2000, 2026, 2050]) {
      const position = orreryBindings.calculatePlanetPosition(name, new Date(Date.UTC(year, 0, 1)));
      assert.ok(Number.isFinite(position.x) && Number.isFinite(position.y));
      assert.ok(position.r > min && position.r < max, `${name}: ${position.r}`);
      assert.ok(Math.abs(Math.hypot(position.x, position.y) - position.r) < 1e-9);
    }
  }
});

test("full orrery keeps inner planets outside the Sun and outer orbits in the viewport", () => {
  const card = new orreryBindings.SolarSystemCard();
  card.setConfig({ show_jupiter: true, show_saturn: true, show_uranus: true, show_neptune: true });
  card._render();
  const html = card.shadowRoot.innerHTML;
  const groups = [...html.matchAll(/<g data-planet="([^"]+)">\s*<circle cx="([^"]+)" cy="([^"]+)"/g)];
  assert.equal(groups.length, 8);
  for (const [, name, x, y] of groups) {
    const radius = Math.hypot(Number(x) - 200, Number(y) - 200);
    assert.ok(radius > 15, `${name} hidden by Sun: ${radius}`);
    assert.ok(radius < 166, `${name} outside viewport: ${radius}`);
  }
  const paths = [...html.matchAll(/<path d="([^"]+)"/g)];
  assert.equal(paths.length, 8);
  for (const [, path] of paths) {
    for (const match of path.matchAll(/[ML] ([\d.-]+) ([\d.-]+)/g)) {
      assert.ok(Math.hypot(Number(match[1]) - 200, Number(match[2]) - 200) < 166);
    }
  }
  assert.match(html, /<strong>Uranus<\/strong>[\d.]+ AU/);
  assert.match(html, /<strong>Neptune<\/strong>[\d.]+ AU/);
});

test("orrery displays counterclockwise north-view motion with planets on their orbits", () => {
  let time = Date.parse("2026-12-27T00:00:00Z");
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [time])); }
    static now() { return time; }
  }
  const { bindings } = loadBundleWithSandbox(
    BUNDLES.astronomy, ["SolarSystemCard", "calculatePlanetPosition", "PLANET_ELEMENTS"],
    sandbox => { sandbox.Date = FixedDate; },
  );
  for (const compressed of [false, true]) {
    const card = new bindings.SolarSystemCard();
    card.setConfig({ show_neptune: compressed });
    const names = ["Mercury", "Venus", "Earth", "Mars", ...(compressed ? ["Neptune"] : [])];
    const maxOrbit = Math.max(...names.map(name => {
      const planet = bindings.PLANET_ELEMENTS[name];
      return planet.a * (compressed ? 1 + planet.e : 1);
    })) * 1.06;
    const scale = 165 / (compressed ? Math.sqrt(maxOrbit) : maxOrbit);
    time = Date.parse("2026-12-27T00:00:00Z");
    card._render();
    const html = card.shadowRoot.innerHTML;
    const groups = [...html.matchAll(/<g data-planet="([^"]+)">\s*<circle cx="([^"]+)" cy="([^"]+)"/g)];
    const paths = [...html.matchAll(/<path d="([^"]+)"/g)];
    assert.equal(groups.length, names.length);
    assert.equal(paths.length, names.length);
    for (const [index, [, name, x, y]] of groups.entries()) {
      const position = bindings.calculatePlanetPosition(name, new Date(time));
      const radialScale = compressed ? scale / Math.sqrt(position.r) : scale;
      assert.ok(Math.abs(Number(x) - (200 + position.x * radialScale)) < 0.02);
      assert.ok(Math.abs(Number(y) - (200 - position.y * radialScale)) < 0.02);
      const distances = [...paths[index][1].matchAll(/[ML] ([\d.-]+) ([\d.-]+)/g)]
        .map(point => Math.hypot(Number(point[1]) - Number(x), Number(point[2]) - Number(y)));
      assert.ok(Math.min(...distances) < 3, `${name} is off its orbit`);
    }
    const before = groups[0].slice(2).map(Number);
    time += 86400000;
    card._render();
    const after = card.shadowRoot.innerHTML.match(/<g data-planet="Mercury">\s*<circle cx="([^"]+)" cy="([^"]+)"/).slice(1).map(Number);
    const cross = (before[0] - 200) * (after[1] - 200) - (before[1] - 200) * (after[0] - 200);
    assert.ok(cross < 0, "Mercury should move counterclockwise on screen");
  }
});

test("orrery editor binds and restores both outer-planet toggles", () => {
  const editor = new orreryBindings.SolarSystemCardEditor();
  editor.setConfig({ show_uranus: true, show_neptune: false });
  assert.match(editor._editorTemplate(), /id="show_uranus"/);
  assert.match(editor._editorTemplate(), /id="show_neptune"/);
  const switches = [];
  editor._bindText = () => {};
  editor._bindSwitch = (key) => switches.push(key);
  editor._setupListeners();
  assert.ok(switches.includes("show_uranus") && switches.includes("show_neptune"));
  const controls = new Map();
  editor.shadowRoot = { getElementById: (id) => {
    if (!controls.has(id)) controls.set(id, {});
    return controls.get(id);
  } };
  editor._syncValues();
  assert.equal(controls.get("show_uranus").checked, true);
  assert.equal(controls.get("show_neptune").checked, false);
});

function eclipseCard(config = {}, overrides = {}) {
  const card = new highlightsBindings.NightSkyHighlightsCard();
  card.setConfig(config);
  const metadata = {
    search_end: "2099-05-26T00:00:00+00:00", horizon_months: 18, latitude: 52.37, longitude: 4.9,
  };
  const event = {
    type: "solar", kind: "partial", peak: "2098-08-02T09:05:00+00:00",
    begin: "2098-08-02T08:00:00+00:00", end: "2098-08-02T10:00:00+00:00",
    visible_begin: "2098-08-02T08:00:00+00:00", visible_end: "2098-08-02T10:00:00+00:00",
    peak_visible: false, obscuration_pct: 45.2, duration_minutes: 120,
  };
  card._hass = {
    ...makeHass({
      "sensor.nasa_astronomy_ephemeris_eclipses_solar": makeState("solar", "1", { ...metadata, events: [event] }),
      "sensor.nasa_astronomy_ephemeris_eclipses_lunar": makeState("lunar", "0", { ...metadata, events: [] }),
      ...overrides,
    }),
    config: { time_zone: "Europe/Amsterdam" },
    locale: { language: "en-GB" },
  };
  card._render();
  return card;
}

test("highlights displays local eclipses, explicit timezone, horizon and peak visibility", () => {
  const html = eclipseCard().shadowRoot.innerHTML;
  assert.match(html, /Upcoming Eclipses/);
  assert.match(html, /Europe\/Amsterdam/);
  assert.match(html, /52\.37, 4\.90/);
  assert.match(html, /18 months/);
  assert.match(html, /Partial solar eclipse/);
  assert.match(html, /2 Aug 2098, 11:05/);
  assert.match(html, /Peak below horizon/);
  assert.match(html, /Sun covered at peak \(below horizon\)/);
  assert.match(html, />45\.2%<\/strong>/);
  assert.match(html, /120 min/);
  assert.match(html, /<svg[^>]+role="img"[^>]+aria-label="partial solar eclipse illustration"/);
  assert.match(html, /<details class="nsh-eclipse-details">/);
  assert.match(html, /No locally visible lunar eclipses in this search window/);
  assert.match(html, /certified eclipse glasses/);
});

test("highlights distinguishes unavailable eclipse data from an empty search", () => {
  const html = eclipseCard({}, {
    "sensor.nasa_astronomy_ephemeris_eclipses_solar": makeState("solar", "unavailable"),
  }).shadowRoot.innerHTML;
  assert.match(html, /eclipse data unavailable/);
  assert.doesNotMatch(html, /No locally visible solar eclipses/);
});

test("highlights filters finished events and explains penumbral zero obscuration", () => {
  const html = eclipseCard({}, {
    "sensor.nasa_astronomy_ephemeris_eclipses_lunar": makeState("lunar", "2", {
      events: [
        { kind: "total", visible_end: "2020-01-01T00:00:00Z", peak: "2020-01-01T00:00:00Z" },
        { kind: "penumbral", visible_end: "2099-01-01T00:00:00Z", obscuration_pct: 0 },
      ],
    }),
  }).shadowRoot.innerHTML;
  assert.doesNotMatch(html, /Total lunar eclipse/);
  assert.match(html, /Penumbral lunar eclipse/);
  assert.match(html, /Moon in Earth's umbra at peak/);
  assert.match(html, />0\.0%<\/strong>/);
  assert.match(html, /Penumbral shading only; no part of the Moon enters the umbra/);
  assert.doesNotMatch(html, /Invalid Date|NaN/);
});

test("highlights eclipse toggle hides section and editor binds it", () => {
  assert.doesNotMatch(eclipseCard({ show_eclipses: false }).shadowRoot.innerHTML, /Upcoming Eclipses|certified eclipse glasses/);
  const editor = new highlightsBindings.NightSkyHighlightsEditor();
  editor.setConfig({ show_eclipses: false });
  assert.match(editor._editorTemplate(), /id="show_eclipses"/);
  const switches = [];
  editor._bindText = () => {};
  editor._bindSwitch = (...args) => switches.push(args);
  editor._setupListeners();
  assert.deepEqual(switches, ["telescope_mode", "show_eclipses", "show_events", "show_moon", "show_top_objects", "show_planets"].map(key => [key, key]));
});

test("highlights shows ongoing events and refreshes when only eclipse entities change", () => {
  const card = eclipseCard();
  const now = Date.now();
  const entity = "sensor.nasa_astronomy_ephemeris_eclipses_solar";
  card._hass.states[entity] = makeState(entity, "1", {
    events: [{
      kind: "partial", peak: new Date(now).toISOString(),
      visible_begin: new Date(now - 60000).toISOString(),
      visible_end: new Date(now + 60000).toISOString(),
    }],
  });
  card.hass = card._hass;
  assert.match(card.shadowRoot.innerHTML, /Partial solar eclipse/);
  assert.match(card.shadowRoot.innerHTML, /Visible now/);
  card.hass = {
    ...card._hass,
    states: { ...card._hass.states, [entity]: makeState(entity, "0", { events: [] }) },
  };
  assert.doesNotMatch(card.shadowRoot.innerHTML, /Visible now/);
  assert.match(card.shadowRoot.innerHTML, /No locally visible solar eclipses/);
});

const BEST_TONIGHT = "sensor.nasa_astronomy_deepsky_best_tonight";

const NEO_ENTITY = "sensor.astronomy_space_suite_neo_count_today";
const NEO_OBJECTS = [
  { name: "Closest rock", miss_distance_km: 1000000, velocity_kmh: 20000, diameter_max_m: 100, close_approach_timestamp: Date.UTC(2026, 10, 18, 20), hazardous: false },
  { name: "Big rock", miss_distance_km: 3000000, velocity_kmh: 30000, diameter_max_m: 500, close_approach_timestamp: Date.UTC(2026, 10, 18, 2), hazardous: true },
  { name: "Fast rock", miss_distance_km: 2000000, velocity_kmh: 90000, diameter_max_m: 200, close_approach_timestamp: Date.UTC(2026, 10, 18, 10), hazardous: false },
];

function neoCard(config = {}, objects = NEO_OBJECTS) {
  const card = new neoBindings.NeoThreatCard();
  card.setConfig({ entity: NEO_ENTITY, ...config });
  card._hass = makeHass({
    [NEO_ENTITY]: makeState(NEO_ENTITY, "3", {
      neo_list: objects,
      start_date: "2026-11-18",
      end_date: "2026-11-18",
      date_timezone: "UTC",
      total_count: 3,
      hazardous_count: 1,
    }),
    "sensor.astronomy_space_suite_largest_neo": makeState("largest", "Wrong unfiltered rock"),
  });
  card._render();
  return card;
}

test("NEO default shows the actual UTC date, closest-first rule, limit and hazard meaning", () => {
  const html = neoCard({ max_items: 2 }).shadowRoot.innerHTML;
  assert.match(html, /Approaches: 2026-11-18 \(UTC\)/);
  assert.match(html, /Closest first · Showing 2 of 3 objects/);
  assert.match(html, /classification is not an impact warning/);
  const names = [...html.matchAll(/class="neo-name">([^<]+)/g)].map((match) => match[1]);
  assert.deepEqual(names, ["Closest rock", "Fast rock"]);
  assert.match(html, /2026-11-18 20:00 UTC/);
});

test("NEO sort options change the list without changing closest/largest statistics", () => {
  for (const [sort_by, first] of [["date", "Big rock"], ["diameter", "Big rock"], ["velocity", "Fast rock"]]) {
    const html = neoCard({ sort_by }).shadowRoot.innerHTML;
    const names = [...html.matchAll(/class="neo-name">([^<]+)/g)].map((match) => match[1]);
    assert.equal(names[0], first);
    assert.match(html, /Big rock<\/div><div class="astro-stat-label">Largest/);
    assert.match(html, /1\.00M km<\/div><div class="astro-stat-label">Closest/);
  }
  assert.match(neoCard({ sort_by: "toString" }).shadowRoot.innerHTML, /Closest first/);
});

test("NEO hazardous filter keeps list and statistics aligned, including empty results", () => {
  const html = neoCard({ show_hazardous_only: true }).shadowRoot.innerHTML;
  assert.match(html, /Showing 1 of 1 potentially hazardous objects/);
  assert.match(html, /Big rock<\/div><div class="astro-stat-label">Largest/);
  assert.doesNotMatch(html, /Wrong unfiltered rock/);
  const empty = neoCard({ show_hazardous_only: true }, NEO_OBJECTS.filter((item) => !item.hazardous)).shadowRoot.innerHTML;
  assert.match(empty, /Showing 0 of 0 potentially hazardous objects/);
  assert.match(empty, />0 potentially hazardous</);
  assert.match(empty, /No NEO objects available/);
  assert.match(empty, /—<\/div><div class="astro-stat-label">Largest/);
});

test("NEO unknown approach dates and distances sort last instead of becoming zero", () => {
  const unknown = { name: "Unknown rock", miss_distance_km: null, close_approach_timestamp: null };
  for (const sort_by of ["date", "distance"]) {
    const html = neoCard({ sort_by }, [unknown, ...NEO_OBJECTS]).shadowRoot.innerHTML;
    const names = [...html.matchAll(/class="neo-name">([^<]+)/g)].map((match) => match[1]);
    assert.equal(names.at(-1), "Unknown rock");
  }
});

test("NEO missing metadata never claims old feed data is today's", () => {
  const card = neoCard();
  delete card._hass.states[NEO_ENTITY].attributes.start_date;
  card._render();
  assert.match(card.shadowRoot.innerHTML, /Date range unavailable/);
});

test("NEO editor binds and restores sorting choices", () => {
  const editor = new neoBindings.NeoThreatCardEditor();
  editor.setConfig({ sort_by: "date" });
  assert.match(editor._editorTemplate(), /select id="sort_by"/);
  const bindings = [];
  editor._bindPicker = editor._bindText = editor._bindSwitch = () => {};
  editor._bindSelect = (...args) => bindings.push(args);
  editor._setupListeners();
  assert.deepEqual(bindings, [["sort_by", "sort_by"]]);
  const controls = new Map();
  editor.shadowRoot = { getElementById: (id) => {
    if (!controls.has(id)) controls.set(id, {});
    return controls.get(id);
  } };
  editor._syncValues();
  assert.equal(controls.get("sort_by").value, "date");
});

// Verbatim shape of the owner's live `top_objects[0]`.
const LIVE_TOP_OBJECT = {
  name: "M31",
  score: 94,
  altitude: 77.8,
  type: "Galaxy",
  constellation: "Andromeda",
};

function bestTonightCard(stateObj) {
  const card = new deepsky.NightSkyHighlights2Card();
  card.setConfig({});
  card._hass = makeHass({ [BEST_TONIGHT]: stateObj });
  return card;
}

// ── BUG 1: night-sky-highlights-2-card rendered "[object Object]" ────────────

test("BUG 1: Best DSO tile uses top_objects[0].name, not the object itself", () => {
  const card = bestTonightCard(makeState(BEST_TONIGHT, "15 objects visible — best: M31 (94%)", {
    top_objects: [LIVE_TOP_OBJECT],
    count_visible: 15,
  }));

  const dso = card._getBestDso();
  assert.equal(dso.name, "M31");
  assert.notEqual(dso.name, "[object Object]");
  assert.equal(String(dso.name).includes("[object"), false);
});

test("BUG 1: Best DSO score comes from top_objects[0].score", () => {
  const card = bestTonightCard(makeState(BEST_TONIGHT, "15 objects visible — best: M31 (94%)", {
    top_objects: [LIVE_TOP_OBJECT],
    count_visible: 15,
  }));

  // The sensor has no top-level `score` attribute, which is why the badge was missing.
  assert.equal(card._hass.states[BEST_TONIGHT].attributes.score, undefined);
  assert.equal(card._getBestDso().score, 94);
});

test("BUG 1: rendered markup contains the designation and the score badge", () => {
  const card = bestTonightCard(makeState(BEST_TONIGHT, "15 objects visible — best: M31 (94%)", {
    top_objects: [LIVE_TOP_OBJECT],
    count_visible: 15,
  }));

  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.equal(html.includes("[object Object]"), false);
  assert.match(html, /M31 — 15 objects visible/);
  assert.match(html, /94%<\/span>/);
});

test("BUG 1: falls back to the sensor state when top_objects is empty", () => {
  const state = "15 objects visible — best: M31 (94%)";
  const card = bestTonightCard(makeState(BEST_TONIGHT, state, { top_objects: [], count_visible: 15 }));

  const dso = card._getBestDso();
  assert.equal(dso.name, state);
  assert.equal(dso.score, null);
});

test("BUG 1: tolerates a legacy list of plain strings", () => {
  const card = bestTonightCard(makeState(BEST_TONIGHT, "fallback", {
    top_objects: ["M31"],
    count_visible: 3,
  }));
  assert.equal(card._getBestDso().name, "M31");
});

// ── BUG 2: dso-tonight-table-card prefixed rows with the device name ─────────

test("BUG 2: object_name attribute wins over friendly_name", () => {
  const stateObj = makeState("sensor.nasa_astronomy_deepsky_m31_altitude", "77.8", {
    object_name: "M31",
    friendly_name: "Astronomy Space Suite Deep Sky M31 Altitude",
  });
  assert.equal(deepsky.dskObjectName(stateObj, "m31"), "M31");
});

test("BUG 2: device-name prefixed friendly_name is stripped when no attribute exists", () => {
  for (const [friendly, key, expected] of [
    ["Astronomy Space Suite Deep Sky M31 Altitude", "m31", "M31"],
    ["Astronomy Space Suite Deep Sky NGC 7000 Altitude", "ngc_7000", "NGC 7000"],
    ["Deep Sky NGC 7000 Altitude", "ngc_7000", "NGC 7000"],
    ["Deep Sky Ring Nebula Azimuth", "ring_nebula", "Ring Nebula"],
  ]) {
    const stateObj = makeState(`sensor.nasa_astronomy_deepsky_${key}_altitude`, "10", { friendly_name: friendly });
    assert.equal(deepsky.dskObjectName(stateObj, key), expected, friendly);
  }
});

test("BUG 2: falls back to the entity key when nothing else is available", () => {
  assert.equal(deepsky.dskObjectName(makeState("x", "1", {}), "ngc_7000"), "NGC 7000");
});

test("BUG 2: the friendly_name fallback survives a user device rename", () => {
  // has_entity_name = False means HA composes "<device name> <entity name>", so
  // renaming the device changes the prefix. The regex is unanchored for this.
  for (const device of ["Astronomy Space Suite", "Sky Stuff", "Jorises Telescoop", ""]) {
    const friendly = `${device} Deep Sky M31 Altitude`.trim();
    const stateObj = makeState("sensor.x", "10", { friendly_name: friendly });
    assert.equal(deepsky.dskObjectName(stateObj, "m31"), "M31", friendly);
  }
});

test("BUG 2: table rows render bare designations", () => {
  const states = {};
  for (const [key, name] of [["m31", "M31"], ["ngc_7000", "NGC 7000"]]) {
    states[`sensor.nasa_astronomy_deepsky_${key}_altitude`] = makeState(
      `sensor.nasa_astronomy_deepsky_${key}_altitude`,
      "60.0",
      {
        object_name: name,
        friendly_name: `Astronomy Space Suite Deep Sky ${name} Altitude`,
        score: 90,
        type: "Galaxy",
        constellation: "Andromeda",
      },
    );
    states[`sensor.nasa_astronomy_deepsky_${key}_azimuth`] = makeState("az", "120.0", {});
    states[`sensor.nasa_astronomy_deepsky_${key}_visible`] = makeState("vis", "Yes", {});
    states[`sensor.nasa_astronomy_deepsky_${key}_transit_time`] = makeState("tt", "23:41", {});
  }
  states[BEST_TONIGHT] = makeState(BEST_TONIGHT, "2 objects visible", { count_visible: 2, top_objects: [] });

  const card = new deepsky.DsoTonightTableCard();
  card.setConfig({ entity: BEST_TONIGHT });
  card.hass = makeHass(states);

  const html = card.shadowRoot.innerHTML;
  assert.equal(html.includes("Astronomy Space Suite"), false);
  assert.match(html, /<strong>M31<\/strong>/);
  assert.match(html, /<strong>NGC 7000<\/strong>/);
});

test("Deep Sky Tonight displays, sorts, and filters existing magnitude data", () => {
  const states = {
    [BEST_TONIGHT]: makeState(BEST_TONIGHT, "3 objects visible", { count_visible: 3, top_objects: [] }),
  };
  for (const [key, magnitude] of [["dim", 9.5], ["bright", 3.4], ["filtered", 11.2]]) {
    states[`sensor.nasa_astronomy_deepsky_${key}_altitude`] = makeState(
      `sensor.nasa_astronomy_deepsky_${key}_altitude`,
      "60",
      { object_name: key.toUpperCase(), score: 80, magnitude, type: "Galaxy" },
    );
    states[`sensor.nasa_astronomy_deepsky_${key}_visible`] = makeState("vis", "Yes");
  }

  const card = new deepsky.DsoTonightTableCard();
  card.setConfig({
    entity: BEST_TONIGHT,
    sort_by: "magnitude",
    max_magnitude: 10,
    show_magnitude: true,
  });
  card.hass = makeHass(states);

  const html = card.shadowRoot.innerHTML;
  assert.match(html, /<th>Mag<\/th>/);
  assert.ok(html.indexOf("<strong>BRIGHT</strong>") < html.indexOf("<strong>DIM</strong>"));
  assert.equal(html.includes("<strong>FILTERED</strong>"), false);
  assert.match(html, /<td>3\.4<\/td>/);
});

// ── BUG 3: rocket-launch-card showed impossible dates ────────────────────────

test("BUG 3: the legacy parser really did fabricate those dates", () => {
  // Documents the root cause: these are the exact strings the entity state held.
  assert.equal(new Date("EOS-05 (ISRO)").getFullYear(), 2001);
  assert.equal(new Date("Progress MS-35 (Roscosmos)").getFullYear(), 2035);
});

test("BUG 3: parseDate rejects mission names and other free-form text", () => {
  for (const value of [
    "EOS-05 (ISRO)",
    "Progress MS-35 (Roscosmos)",
    "Starlink Group 11-9 (SpaceX)",
    "Sep 03",
    "TBD",
    "",
    null,
    undefined,
    "unknown",
  ]) {
    assert.equal(astronomy.parseDate(value), null, `expected null for ${JSON.stringify(value)}`);
  }
});

test("BUG 3: parseDate still accepts every real timestamp shape in use", () => {
  const cases = [
    ["2026-09-03T21:25Z", "2026-09-03T21:25:00.000Z"],           // RocketLaunch.Live t0
    ["2026-09-03T01:16:53.808000+00:00", "2026-09-03T01:16:53.808Z"], // HA last_updated
    ["2026-06-16", "2026-06-16T00:00:00.000Z"],                   // APOD date
  ];
  for (const [input, expected] of cases) {
    assert.equal(astronomy.parseDate(input).toISOString(), expected, input);
  }
  // NASA NeoWs close_approach_date_full is not ISO but must still parse.
  assert.equal(astronomy.parseDate("2026-Sep-03 14:22").getFullYear(), 2026);
  // Open Notify publishes epoch seconds; treating them as milliseconds gave 1970.
  assert.equal(astronomy.parseDate(1788470700).toISOString(), "2026-09-03T21:25:00.000Z");
  assert.equal(astronomy.parseDate(1788470700000).toISOString(), "2026-09-03T21:25:00.000Z");
});

function parseLaunch(attributes, state = "EOS-05 (ISRO)", unitSystem) {
  const card = new astronomy.RocketLaunchCard();
  card.setConfig({});
  card._hass = makeHass({}, unitSystem);
  return card._parseLaunch(makeState("sensor.astronomy_space_suite_rocket_launch_1", state, attributes), "Launch 1");
}

test("BUG 3: a real launch payload yields the published T-0", () => {
  const launch = parseLaunch({
    name: "EOS-05",
    provider: "ISRO",
    vehicle: "GSLV-II",
    launch_target: "2026-09-03T21:25Z",
    t0: "2026-09-03T21:25Z",
    date_str: "Sep 03",
    launch_pad: "Satish Dhawan Space Centre (SLP)",
    launch_location: "India",
  });

  assert.equal(launch.launchDate.toISOString(), "2026-09-03T21:25:00.000Z");
  assert.equal(launch.padLocation, "Satish Dhawan Space Centre (SLP)");
  assert.notEqual(launch.padLocation, "Location TBD");
  assert.equal(launch.dateLabel.includes("2001"), false);
  assert.equal(launch.dateLabel.includes("2035"), false);
});

test("BUG 3: a missing T-0 degrades to TBD instead of a fabricated date", () => {
  const launch = parseLaunch({
    name: "Progress MS-35",
    provider: "Roscosmos",
    launch_target: "TBD",
    t0: "",
    win_open: "",
    date_str: "Dec 2026",
  });

  assert.equal(launch.launchDate, null);
  assert.equal(launch.countdown, "Date TBD");
  assert.equal(launch.dateLabel, "Dec 2026 (estimated)");
  assert.equal(launch.within24h, false);
});

test("BUG 3: with neither T-0 nor an estimate the label is Date TBD", () => {
  const launch = parseLaunch({ name: "Mystery", launch_target: "TBD" });
  assert.equal(launch.dateLabel, "Date TBD");
  assert.equal(launch.countdown, "Date TBD");
});

test("BUG 3: an empty pad string does not leak '()' into the card", () => {
  const launch = parseLaunch({ name: "X", launch_pad: "()", pad_name: "", location_name: "" });
  assert.equal(launch.padLocation, "Location TBD");
});

test("BUG 3: temperature is always rendered with a unit", () => {
  const attrs = {
    name: "EOS-05",
    weather_condition: "Drizzle",
    weather_temp_f: 79,
    weather_temp_c: 26.1,
    weather_wind_mph: 3.2,
    weather_wind_kph: 5.1,
  };

  const metric = parseLaunch(attrs, "EOS-05 (ISRO)", { temperature: "\u00b0C" });
  assert.equal(metric.weather, "Drizzle \u00b7 26 \u00b0C \u00b7 Wind 5 km/h");

  const imperial = parseLaunch(attrs, "EOS-05 (ISRO)", { temperature: "\u00b0F" });
  assert.equal(imperial.weather, "Drizzle \u00b7 79 \u00b0F \u00b7 Wind 3 mph");

  for (const rendered of [metric.weather, imperial.weather]) {
    assert.equal(/\d(?!\s*(?:\u00b0|km|mph))\s*$/.test(rendered), false, rendered);
  }
});

test("BUG 3: a unit-less legacy weather_summary is suppressed rather than shown bare", () => {
  const legacy = parseLaunch({ name: "EOS-05", weather_summary: "Drizzle, Temp: 79, Wind: 3" });
  assert.equal(legacy.weather, "");

  const usable = parseLaunch({ name: "EOS-05", weather_summary: "Clear, 21 \u00b0C" });
  assert.equal(usable.weather, "Clear, 21 \u00b0C");
});

// ── BUG 4: overlapping labels in the panorama and dome cards ─────────────────

function overlapping(labels, lineHeight = 9, padX = 2) {
  const clashes = [];
  for (let i = 0; i < labels.length; i += 1) {
    for (let j = i + 1; j < labels.length; j += 1) {
      const a = labels[i];
      const b = labels[j];
      if (Math.abs(a.y - b.y) < lineHeight
        && a.x < b.x + b.width + padX
        && b.x < a.x + a.width + padX) {
        clashes.push([a.text, b.text]);
      }
    }
  }
  return clashes;
}

test("BUG 4: NGC 869 / NGC 884 stop overlapping (panorama, same azimuth)", () => {
  const width = deepsky.dskTextWidth("NGC 869", 7);
  const input = [
    { x: 104 - width / 2, y: 40, width, text: "NGC 869" },
    { x: 104 - width / 2, y: 40, width, text: "NGC 884" },
  ];
  assert.equal(overlapping(input).length, 1, "precondition: the raw labels collide");

  const placed = deepsky.dskResolveLabelCollisions(input, { lineHeight: 9, minY: 7, maxY: 106 });
  assert.deepEqual(overlapping(placed), []);
  assert.deepEqual(placed.map((label) => label.text), ["NGC 869", "NGC 884"], "input order preserved");
});

test("BUG 4: M81 / M82 stop overlapping (panorama, 0.4° apart)", () => {
  const width = deepsky.dskTextWidth("M81", 7);
  const input = [
    { x: 23.3 - width / 2, y: 30, width, text: "M81" },
    { x: 22.7 - width / 2, y: 31, width, text: "M82" },
  ];
  assert.equal(overlapping(input).length, 1);
  assert.deepEqual(overlapping(deepsky.dskResolveLabelCollisions(input, { lineHeight: 9 })), []);
});

test("BUG 4: NGC 6992 / M27 stop overlapping (dome)", () => {
  const input = [
    { x: 210, y: 90, width: deepsky.dskTextWidth("NGC 6992", 8), text: "NGC 6992" },
    { x: 238, y: 92, width: deepsky.dskTextWidth("M27", 8), text: "M27" },
  ];
  assert.equal(overlapping(input, 10).length, 1);
  assert.deepEqual(overlapping(deepsky.dskResolveLabelCollisions(input, { lineHeight: 10 }), 10), []);
});

test("BUG 4: a dense cluster is fully separated and stays in bounds", () => {
  const input = Array.from({ length: 6 }, (_, i) => ({
    x: 100 + i,
    y: 60,
    width: 24,
    text: `OBJ${i}`,
  }));
  const placed = deepsky.dskResolveLabelCollisions(input, { lineHeight: 9, minY: 7, maxY: 106 });
  assert.deepEqual(overlapping(placed), []);
  for (const label of placed) {
    assert.ok(label.y >= 7 && label.y <= 106, `y=${label.y} out of bounds`);
  }
});

test("BUG 4: non-colliding labels are left exactly where they were", () => {
  const input = [
    { x: 10, y: 20, width: 20, text: "A" },
    { x: 200, y: 80, width: 20, text: "B" },
  ];
  const placed = deepsky.dskResolveLabelCollisions(input, { lineHeight: 9 });
  assert.deepEqual(placed.map((l) => [l.text, l.y, l.offset]), [["A", 20, 0], ["B", 80, 0]]);
});

/** The owner's reported colliding pairs, as real deep-sky sensor states. */
function collidingSkyStates() {
  const states = {};
  const add = (key, name, alt, az, type) => {
    states[`sensor.nasa_astronomy_deepsky_${key}_altitude`] = makeState(
      `sensor.nasa_astronomy_deepsky_${key}_altitude`,
      String(alt),
      { object_name: name, type },
    );
    states[`sensor.nasa_astronomy_deepsky_${key}_azimuth`] = makeState("az", String(az), {});
  };
  add("ngc_869", "NGC 869", 62.5, 62.5, "Cluster");
  add("ngc_884", "NGC 884", 62.4, 62.5, "Cluster");
  add("m81", "M81", 55.0, 14.0, "Galaxy");
  add("m82", "M82", 55.2, 13.6, "Galaxy");
  return states;
}

test("BUG 4: panorama renders NGC 869/884 and M81/82 as four separate labels", () => {
  const card = new deepsky.DsoPanoramaCard();
  card.setConfig({});
  card.hass = makeHass(collidingSkyStates());

  const html = card.shadowRoot.innerHTML;
  const labels = [...html.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*>([^<]+)<\/text>/g)]
    .map(([, x, y, text]) => ({ x: Number(x), y: Number(y), text }));

  assert.deepEqual(
    labels.map((l) => l.text).sort(),
    ["M81", "M82", "NGC 869", "NGC 884"],
    "all four objects should still be labelled",
  );

  // Text is middle-anchored, so build the real boxes before checking overlap.
  const boxes = labels.map((l) => {
    const width = deepsky.dskTextWidth(l.text, 7);
    return { ...l, x: l.x - width / 2, width };
  });
  assert.deepEqual(overlapping(boxes, 9), []);

  // Displaced labels get a leader line back to their marker.
  assert.match(html, /<line [^>]*stroke-width="0.5"/);
});

test("BUG 4: dome draws its colliding pair without overlapping fillText calls", () => {
  // The dome only renders the front hemisphere, so use the southerly pair the
  // owner reported overlapping: NGC 6992 (Cygnus) and M27 (Vulpecula).
  const states = {};
  const add = (key, name, alt, az, type) => {
    states[`sensor.nasa_astronomy_deepsky_${key}_altitude`] = makeState(
      `sensor.nasa_astronomy_deepsky_${key}_altitude`,
      String(alt),
      { object_name: name, type },
    );
    states[`sensor.nasa_astronomy_deepsky_${key}_azimuth`] = makeState("az", String(az), {});
  };
  add("ngc_6992", "NGC 6992", 60.0, 175.0, "Nebula");
  add("m27", "M27", 62.0, 182.0, "Nebula");

  const card = new deepsky.DsoDomeCard();
  card.setConfig({});
  const canvas = stubCanvasShadowRoot(card);
  card.hass = makeHass(states);

  const drawn = canvas.fillText.filter((c) => !["N", "E", "S", "W"].includes(c.text));
  assert.deepEqual(drawn.map((c) => c.text).sort(), ["M27", "NGC 6992"]);

  const boxes = drawn.map((c) => ({ ...c, width: c.text.length * 0.55 * 8 }));
  assert.deepEqual(overlapping(boxes, 10), []);
  assert.ok(canvas.lines > 0, "the displaced dome label should get a leader line");
});

// ── Earth observation full-disc feeds ────────────────────────────────────────

test("Earth observation uses a square black contain frame without cropping", () => {
  const source = readFileSync(BUNDLES.astronomy, "utf8");
  const frame = source.match(/\.earth-frame \{[^}]*\}/);
  const rule = source.match(/\.earth-frame img \{[^}]*\}/);
  assert.ok(frame, ".earth-frame rule not found");
  assert.ok(rule, ".earth-frame img rule not found");
  assert.match(frame[0], /aspect-ratio:\s*1\s*\/\s*1/);
  assert.match(frame[0], /background:\s*#000/);
  assert.match(rule[0], /object-fit:\s*contain/);
  assert.match(rule[0], /height:\s*100%/);
  assert.match(rule[0], /background:\s*#000/);
});

test("Earth observation tab rows scroll within narrow section cards", () => {
  const source = readFileSync(BUNDLES.astronomy, "utf8");
  const rule = source.match(/\.earth-tab-row \{[^}]*\}/);
  assert.ok(rule, ".earth-tab-row rule not found");
  assert.match(rule[0], /flex:\s*1/);
  assert.match(rule[0], /min-width:\s*0/);
  assert.match(rule[0], /overflow-x:\s*auto/);
  assert.match(rule[0], /overscroll-behavior-x:\s*contain/);
});

test("Live Sun thumbnails still avoid forced cropping", () => {
  const source = readFileSync(BUNDLES.astronomy, "utf8");
  const rule = source.match(/\.live-sun-card img \{[^}]*\}/);
  assert.ok(rule, ".live-sun-card img rule not found");
  assert.equal(/aspect-ratio/.test(rule[0]), false, rule[0]);
  assert.equal(/object-fit/.test(rule[0]), false, rule[0]);
  assert.match(rule[0], /height:\s*auto/);
});

test("Meteosat is in defaults, editor, views, attribution, and proxy rendering", () => {
  const entity = "camera.astronomy_space_suite_meteosat_12_earth";
  const stub = astronomy.EarthObservationCard.getStubConfig();
  assert.equal(stub.meteosat_entity, entity);

  const editor = new astronomy.EarthObservationCardEditor();
  editor.setConfig({});
  assert.equal(editor._config.meteosat_entity, entity);
  assert.match(editor._editorTemplate(), /id="meteosat_entity"/);

  const card = new astronomy.EarthObservationCard();
  card.setConfig({});
  card.hass = makeHass({
    [entity]: makeState(entity, "idle", {
      attribution: "EUMETSAT / NASA",
      source: "EUMETSAT",
      band: "GeoColour RGB",
    }),
  });
  const view = card._getViews().find((item) => item.key === "meteosat");
  assert.ok(view);
  const data = card._getViewData(view);
  assert.equal(data.title, "Meteosat-12");
  assert.equal(data.source, "EUMETSAT / NASA");
  assert.match(data.imageUrl, /\/api\/camera_proxy\/camera\.astronomy_space_suite_meteosat_12_earth/);

  const source = readFileSync(BUNDLES.astronomy, "utf8");
  assert.match(source, /<img src="\$\{esc\(active\.imageUrl\)\}"/);
  assert.match(source, /Source: \$\{esc\(active\.source\)\}/);
});

test("Earth observation honors the configured default view and falls back when unavailable", () => {
  const card = new astronomy.EarthObservationCard();
  card.setConfig({ default_view: "goes18" });
  assert.equal(card._activeView, "goes18");

  card.hass = makeHass({
    "camera.astronomy_space_suite_goes_18_earth": makeState(
      "camera.astronomy_space_suite_goes_18_earth",
      "idle",
    ),
  });
  assert.equal(card._activeView, "goes18");

  const fallbackCard = new astronomy.EarthObservationCard();
  fallbackCard.setConfig({ default_view: "goes18" });
  fallbackCard.hass = makeHass({
    "camera.astronomy_space_suite_epic_earth": makeState(
      "camera.astronomy_space_suite_epic_earth",
      "idle",
    ),
  });
  assert.equal(fallbackCard._activeView, "epic");
});

test("Earth observation editor exposes and syncs the default view", () => {
  const editor = new astronomy.EarthObservationCardEditor();
  editor.setConfig({ default_view: "himawari" });
  assert.equal(editor._config.default_view, "himawari");
  assert.match(editor._editorTemplate(), /<select id="default_view">/);
  assert.match(editor._editorTemplate(), /<option value="goes18">GOES-18<\/option>/);
});

test("Earth observation labels GOES-19 while retaining the legacy entity", () => {
  const { bindings } = loadBundleWithSandbox(
    BUNDLES.astronomy, ["EarthObservationCard", "EarthObservationCardEditor"], withEscapingDocument,
  );
  const editor = new bindings.EarthObservationCardEditor();
  editor.setConfig({});
  assert.match(editor._editorTemplate(), /<option value="goes">GOES-19<\/option>/);
  assert.match(editor._editorTemplate(), /label="GOES-19 camera entity"/);
  const card = new bindings.EarthObservationCard();
  card.setConfig({ default_view: "goes" });
  const id = "camera.astronomy_space_suite_goes_16_earth";
  card.hass = makeHass({ [id]: makeState(id, "idle") });
  assert.equal(card._config.goes_entity, id);
  assert.match(card.shadowRoot.innerHTML, /GOES-19/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, />GOES-16</);
});

test("APOD videos use native playback instead of framing NASA's video URL", () => {
  const { bindings } = loadBundleWithSandbox(BUNDLES.astronomy, ["ApodCard"], withEscapingDocument);
  const card = new bindings.ApodCard();
  card.setConfig({ entity: "sensor.astronomy_space_suite_apod" });
  card._renderApod({
    cardTitle: "Astronomy Picture of the Day",
    mediaTitle: "Jupiter Occultation",
    explanation: "",
    url: "https://assets.science.nasa.gov/jupiter.mp4",
    hdurl: "https://assets.science.nasa.gov/jupiter-poster.jpg",
    date: "2026-10-28",
    mediaType: "video",
    copyright: "",
  });

  assert.match(card.shadowRoot.innerHTML, /<video src="https:\/\/assets\.science\.nasa\.gov\/jupiter\.mp4"/);
  assert.match(card.shadowRoot.innerHTML, /poster="https:\/\/assets\.science\.nasa\.gov\/jupiter-poster\.jpg"/);
  assert.match(card.shadowRoot.innerHTML, /controls playsinline preload="metadata"/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /<iframe/);
  assert.match(card.shadowRoot.innerHTML, /\.apod-video video \{[^}]*object-fit:\s*contain/);
});

test("BUG 5: APOD cropping is a deliberate exclusion, not the same defect", () => {
  const source = readFileSync(BUNDLES.astronomy, "utf8");
  const rule = source.match(/\.apod-media img,\s*\.apod-video video \{[^}]*\}/);
  assert.ok(rule, ".apod-media img rule not found");
  // APOD is arbitrary photography, not a disc on a black field, so cropping to
  // fill the hero area is a design choice rather than the BUG 5 defect. This
  // assertion exists to stop an over-correction sweep from "fixing" it too.
  // Changing it on purpose is fine — update this test when you do.
  assert.match(rule[0], /object-fit/, "APOD cropping is intentional; see comment above");
});

// ── BUG 6: ISS map rendered one broken, key-gated tile ──────────────────────

test("BUG 6: ISS card embeds Home Assistant's native map renderer", () => {
  const source = readFileSync(BUNDLES.astronomy, "utf8");
  assert.match(source, /window\.loadCardHelpers\(\)/);
  assert.match(source, /helpers\.createCardElement\(mapConfig\)/);
  assert.match(source, /type:\s*"map"/);
  assert.match(source, /theme_mode:\s*"dark"/);
});

test("BUG 6: native ISS map enables trail, fit, controls, and scale", () => {
  const source = readFileSync(BUNDLES.astronomy, "utf8");
  assert.match(source, /hours_to_show:/);
  assert.match(source, /auto_fit:\s*true/);
  assert.match(source, /fit_zones:\s*true/);
  assert.match(source, /scale_ruler:\s*true/);
  assert.match(source, /label_mode:\s*"icon"/);
  assert.match(source, /mapCard\.layout\s*=\s*"grid"/);
  assert.match(source, /new ResizeObserver/);
  assert.match(source, /map\?\.fitMap\?\.\(\{\s*unpause_autofit:\s*true\s*\}\)/);
  assert.match(source, /container-type:\s*inline-size/);
  assert.match(source, /@container\s*\(max-width:\s*360px\)/);
  assert.doesNotMatch(source, /unpkg\.com\/leaflet/);
  assert.doesNotMatch(source, /basemaps\.cartocdn\.com/);
});

test("BUG 6: native ISS map receives cached coordinates while the entity is unavailable", () => {
  const entity = "sensor.astronomy_space_suite_iss_position";
  const unavailable = makeState(entity, "unavailable", { friendly_name: "ISS Position" });
  const card = new astronomy.IssTrackerCard();
  card.setConfig({ entity });
  card._hass = makeHass({ [entity]: unavailable });

  const mapHass = card._mapHass({
    latitude: 12.3456,
    longitude: -78.9012,
    timestamp: "2026-09-15T12:00:00Z",
  }, true);

  assert.notEqual(mapHass, card._hass);
  assert.equal(mapHass.states[entity].attributes.latitude, 12.3456);
  assert.equal(mapHass.states[entity].attributes.longitude, -78.9012);
  assert.equal(mapHass.states[entity].state, "12.3456, -78.9012");
  assert.equal(card._mapHass({
    latitude: 12.3456,
    longitude: -78.9012,
    timestamp: "2026-09-15T12:00:00Z",
  }, true), mapHass);
  assert.equal(card._mapHass({}, false), card._hass);
});

test("ISS native map is responsive, refits after resize, and honors glass surfaces", async () => {
  const frames = [];
  let resizeCallback;
  const styleValues = new Map();
  const removedProperties = [];
  const fitCalls = [];
  const mapCard = {
    style: {
      setProperty: (property, value) => styleValues.set(property, value),
      removeProperty: (property) => {
        styleValues.delete(property);
        removedProperties.push(property);
      },
    },
    shadowRoot: {
      querySelector: (selector) => selector === "ha-map"
        ? { fitMap: (options) => fitCalls.push(options) }
        : null,
    },
  };
  let mapConfig;
  const { bindings } = loadBundleWithSandbox(
    BUNDLES.astronomy,
    ["IssTrackerCard"],
    (sandbox) => {
      sandbox.ResizeObserver = class ResizeObserver {
        constructor(callback) { resizeCallback = callback; }
        observe() {}
        disconnect() {}
      };
      sandbox.requestAnimationFrame = (callback) => {
        frames.push(callback);
        return frames.length;
      };
      sandbox.cancelAnimationFrame = () => {};
      sandbox.loadCardHelpers = async () => ({
        createCardElement: (config) => {
          mapConfig = config;
          return mapCard;
        },
      });
    },
  );
  const container = {
    replaceChildren(child) { this.child = child; },
  };
  const card = new bindings.IssTrackerCard();
  card.shadowRoot = {
    querySelector: (selector) => selector === "#iss-native-map" ? container : null,
  };
  card.setConfig({
    entity: "sensor.astronomy_space_suite_iss_position",
    glass_mode: true,
  });
  card._hass = makeHass({});

  await card._renderNativeMap({ latitude: 1, longitude: 2 }, false);

  assert.equal(mapCard.layout, "grid");
  assert.equal(mapCard.style.width, "100%");
  assert.equal(mapCard.style.height, "100%");
  assert.equal(mapConfig.entities[0].name, "ISS");
  assert.equal(mapConfig.entities[0].label_mode, "icon");
  assert.equal(styleValues.get("--ha-card-background"), "transparent");
  assert.equal(styleValues.get("--card-background-color"), "transparent");

  resizeCallback();
  while (frames.length) frames.shift()();
  assert.deepEqual(fitCalls, [{ unpause_autofit: true }]);

  card.setConfig({ entity: "sensor.astronomy_space_suite_iss_position", glass_mode: false });
  card._styleNativeMap(mapCard);
  assert.equal(styleValues.has("--ha-card-background"), false);
  assert.equal(styleValues.has("--card-background-color"), false);
  assert.deepEqual(
    removedProperties.slice(-2),
    ["--ha-card-background", "--card-background-color"],
  );
});

test("sky map defaults to the existing dark basemap configuration", () => {
  assert.deepEqual(deepsky.DsoYardMapCard.getStubConfig(), {
    title: "Sky Map",
    show_house_map: false,
    map_style: "dark",
    map_latitude: "",
    map_longitude: "",
    map_zoom: 18,
  });

  const card = new deepsky.DsoYardMapCard();
  card.setConfig({});
  assert.equal(card._config.map_style, "dark");
  assert.equal(card._config.show_house_map, false);
});

test("sky map editor exposes and emits the basemap style", () => {
  const controls = new Map();
  const control = (id) => {
    if (!controls.has(id)) {
      controls.set(id, {
        value: "",
        listeners: {},
        addEventListener(type, callback) { this.listeners[type] = callback; },
      });
    }
    return controls.get(id);
  };
  const editor = new deepsky.DsoYardMapCardEditor();
  editor.shadowRoot = {
    innerHTML: "",
    getElementById: control,
  };
  let changed;
  editor.dispatchEvent = (event) => { changed = event.detail.config; };
  editor.setConfig({ map_style: "satellite" });

  assert.match(editor.shadowRoot.innerHTML, /<option value="dark">Dark<\/option>/);
  assert.match(editor.shadowRoot.innerHTML, /<option value="satellite">Satellite<\/option>/);
  assert.equal(control("ms").value, "satellite");

  control("ms").listeners.change({ target: { value: "dark" } });
  assert.equal(changed.map_style, "dark");
});

test("sky map selects the requested keyless tile provider and shows attribution", () => {
  const hass = makeHass({});
  hass.config.latitude = 0;
  hass.config.longitude = 0;

  const dark = new deepsky.DsoYardMapCard();
  dark.setConfig({ show_house_map: true });
  dark._hass = hass;
  dark._render();
  assert.match(dark.shadowRoot.innerHTML, /basemaps\.cartocdn\.com\/dark_all\/18\/131072\/131072\.png/);
  assert.match(dark.shadowRoot.innerHTML, /OpenStreetMap contributors/);
  assert.match(dark.shadowRoot.innerHTML, /CARTO/);

  const satellite = new deepsky.DsoYardMapCard();
  satellite.setConfig({
    show_house_map: true,
    map_style: "satellite",
    map_latitude: 0,
    map_longitude: 0,
    map_zoom: 14,
  });
  satellite._hass = hass;
  satellite._render();
  assert.match(satellite.shadowRoot.innerHTML, /World_Imagery\/MapServer\/tile\/14\/8192\/8192/);
  assert.match(satellite.shadowRoot.innerHTML, /Source: Esri, Vantor, Earthstar Geographics, GIS User Community/);
  assert.match(satellite.shadowRoot.innerHTML, /class="yard-attribution"/);
  assert.doesNotMatch(satellite.shadowRoot.innerHTML, /token=|api[_-]?key/i);
});

test("sky map normalizes unknown styles and clamps coordinates, zoom, and tile indices", () => {
  const card = new deepsky.DsoYardMapCard();
  card.setConfig({
    show_house_map: true,
    map_style: "not-a-provider",
    map_latitude: 999,
    map_longitude: 999,
    map_zoom: 999,
  });
  card._hass = makeHass({});
  card._render();

  assert.match(card.shadowRoot.innerHTML, /basemaps\.cartocdn\.com\/dark_all\/20\/1048575\/0\.png/);
  assert.match(card.shadowRoot.innerHTML, /OpenStreetMap contributors/);
});

test("glass appearance is opt-in and available to both card bundles", () => {
  for (const bundle of [BUNDLES.astronomy, BUNDLES.deepsky]) {
    const source = readFileSync(bundle, "utf8");
    assert.match(source, /:host\(\[glass-mode\]\)/);
    assert.match(source, /config\?\.glass_mode === true/);
    assert.match(source, /--astronomy-card-background/);
    assert.match(source, /--astronomy-card-backdrop-filter/);
    assert.match(source, /--_astronomy-card-background:\s*var\(--astronomy-card-background,\s*transparent\)/);
  }
  const astronomySource = readFileSync(BUNDLES.astronomy, "utf8");
  assert.match(astronomySource, /contain:\s*layout style/);
  assert.match(astronomySource, /var\(--ha-card-border-width,\s*1px\)/);
  assert.match(astronomySource, /mapCard\.style\.setProperty\(property,\s*"transparent"\)/);

  const astronomyCard = new astronomy.IssTrackerCard();
  astronomyCard.setConfig({ glass_mode: true });
  assert.equal(astronomyCard.hasAttribute("glass-mode"), true);
  astronomyCard.setConfig({});
  assert.equal(astronomyCard.hasAttribute("glass-mode"), false);

  const deepSkyCard = new deepsky.DsoTonightTableCard();
  deepSkyCard.setConfig({ glass_mode: true });
  assert.equal(deepSkyCard.hasAttribute("glass-mode"), true);
  deepSkyCard.setConfig({});
  assert.equal(deepSkyCard.hasAttribute("glass-mode"), false);
});

test("bundled dashboard documents native ISS and optional glass configuration", () => {
  const dashboard = readFileSync("lovelace/astronomy-dashboard.yaml", "utf8");
  assert.match(dashboard, /Current card appearance remains the default/);
  assert.match(dashboard, /glass_mode:\s*false/);
  assert.match(dashboard, /trail_hours:\s*6/);
  assert.match(dashboard, /map_zoom:\s*0/);
  assert.match(dashboard, /type:\s*"custom:dso-tonight-table-card"/);
  assert.match(dashboard, /show_magnitude:\s*true/);
});

test("README documents optional dark and satellite sky map basemaps", () => {
  const readme = readFileSync("README.md", "utf8");
  assert.match(readme, /show_house_map:\s*true/);
  assert.match(readme, /map_style:\s*satellite/);
  assert.match(readme, /dark.*default/i);
  assert.match(readme, /Esri World Imagery/);
  assert.match(readme, /attribution/i);
});

// ── Bundle sync guarantee ───────────────────────────────────────────────────

test("all deep-sky cards use the shared icon header, including empty states", () => {
  for (const name of ["NightSkyHighlights2Card", "DsoTonightTableCard", "DsoYardMapCard", "DsoPanoramaCard", "DsoDomeCard"]) {
    const card = new deepsky[name]();
    if (name === "DsoDomeCard") stubCanvasShadowRoot(card);
    card.setConfig({ title: "<img src=x> & sky" });
    card.hass = makeHass({});
    const html = card.shadowRoot.innerHTML;
    assert.match(html, /<div class="dsk-header"><ha-icon icon="mdi:[^"]+"><\/ha-icon>/, name);
    assert.match(html, /&lt;img src=x&gt; &amp; sky/, name);
    assert.doesNotMatch(html, /<img src=x>/, name);
  }
});

test("highlights 2 can show one tile and its editor saves each section switch", () => {
  const keys = ["show_planet", "show_deep_sky", "show_neo", "show_iss", "show_kp", "show_flares"];
  const allOff = Object.fromEntries(keys.map(key => [key, false]));
  const card = new deepsky.NightSkyHighlights2Card();
  for (const key of keys) {
    card.setConfig({ ...allOff, [key]: true });
    card.hass = makeHass({
      "sensor.astronomy_space_suite_iss_position": makeState("sensor.astronomy_space_suite_iss_position", "0,0", { latitude: 0, longitude: 0 }),
    });
    assert.equal((card.shadowRoot.innerHTML.match(/class="nsh2-tile(?:\s[^"]*)?"/g) || []).length, 1);
    assert.equal(card.getCardSize(), 1);
    if (key === "show_iss") assert.match(card.shadowRoot.innerHTML, /Lat 0° Lon 0°/);
  }
  const editor = new deepsky.NightSkyHighlights2CardEditor();
  const fields = new Map(), events = [];
  editor.shadowRoot.getElementById = key => {
    if (!fields.has(key)) fields.set(key, { listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } });
    return fields.get(key);
  };
  editor.dispatchEvent = event => events.push(event);
  editor.setConfig({});
  for (const key of keys) {
    const field = fields.get(key);
    assert.equal(field.checked, true);
    field.checked = false;
    field.listeners.change({ target: field });
    assert.equal(events.at(-1).detail.config[key], false);
    editor.setConfig({ ...events.at(-1).detail.config });
    assert.equal(fields.get(key), field);
  }
});

test("dome keeps one captured pointer through updates and ignores other fingers", () => {
  const card = new deepsky.DsoDomeCard();
  const canvas = stubCanvasShadowRoot(card);
  card.setConfig({});
  card.hass = makeHass({});
  const pointer = { pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, clientX: 100 };
  canvas.dispatchPointer("pointerdown", pointer);
  assert.equal(canvas.container.hasPointerCapture(1), true);
  canvas.dispatchPointer("pointerdown", { ...pointer, pointerId: 2, isPrimary: false });
  canvas.dispatchPointer("pointermove", { ...pointer, pointerId: 2, clientX: 300 });
  canvas.dispatchPointer("pointerup", { ...pointer, pointerId: 2 });
  assert.equal(card._rotation, 0);
  assert.equal(card._dragging, true);
  card.hass = { ...card._hass, themes: { darkMode: true } };
  assert.equal(canvas.renderWrites, 1, "data updates must not replace the captured surface");
  canvas.dispatchPointer("pointermove", { ...pointer, clientX: 160 });
  assert.equal(card._rotation, 30);
  canvas.dispatchPointer("pointerup", pointer);
  assert.equal(card._dragging, false);
  assert.equal(canvas.container.hasPointerCapture(1), false);
  assert.equal(canvas.renderWrites, 2, "the latest data is rendered after release");
  assert.equal(card._rotation, 30);
});

test("dome cancels cleanly, recovers for mouse input and resets on removal", () => {
  for (const cancellation of ["pointercancel", "lostpointercapture"]) {
    const card = new deepsky.DsoDomeCard();
    const canvas = stubCanvasShadowRoot(card);
    card.setConfig({});
    card.hass = makeHass({});
    const pointer = { pointerId: 4, pointerType: "touch", isPrimary: true, button: 0, clientX: 100 };
    canvas.dispatchPointer("pointerdown", pointer);
    canvas.dispatchPointer(cancellation, pointer);
    canvas.dispatchPointer("pointermove", { ...pointer, clientX: 200 });
    assert.equal(card._rotation, 0);
    const mouse = { ...pointer, pointerId: 7, pointerType: "mouse" };
    canvas.dispatchPointer("pointerdown", { ...mouse, button: 2 });
    assert.equal(card._dragging, false);
    canvas.dispatchPointer("pointerdown", mouse);
    canvas.dispatchPointer("pointermove", { ...mouse, clientX: 180 });
    assert.equal(card._rotation, 40);
    card.hass = { ...card._hass, themes: {} };
    card.disconnectedCallback();
    assert.equal(card._pendingRender, false);
    assert.equal(card._dragging, false);
    canvas.dispatchPointer("pointermove", { ...mouse, clientX: 300 });
    assert.equal(card._rotation, 40);
  }
});

test("the custom_components and www card bundles are byte-identical", () => {
  for (const [a, b] of [
    [BUNDLES.astronomy, BUNDLES.astronomyWww],
    [BUNDLES.deepsky, BUNDLES.deepskyWww],
  ]) {
    assert.equal(readFileSync(a, "utf8"), readFileSync(b, "utf8"), `${a} != ${b}`);
  }
});
