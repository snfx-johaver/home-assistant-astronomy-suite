import test from "node:test";
import assert from "node:assert/strict";
import { BUNDLES, loadBundleWithSandbox, makeHass, makeState } from "./harness.mjs";

function escapeDocument(sandbox) {
  sandbox.document.createElement = () => {
    let html = "";
    return { get innerHTML() { return html; }, set textContent(value) {
      html = String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    } };
  };
}

const { bindings: astro } = loadBundleWithSandbox(BUNDLES.astronomy, [
  "formatTime", "formatDateTime", "localStamp", "clockOptions",
  "AstroHorizonCard", "SolarActivityCard", "RocketLaunchCard", "IssTrackerCard",
  "EarthObservationCard", "NightSkyHighlightsCard",
], escapeDocument);
const { bindings: deep } = loadBundleWithSandbox(BUNDLES.deepsky, [
  "dskFormatTime", "NightSkyHighlights2Card", "DsoTonightTableCard",
], escapeDocument);
const stamp = "2098-08-02T21:05:00Z";
const hassWith = (time_format, language = "en-US", time_zone = "server") => ({
  ...makeHass({}), locale: { time_format, language, time_zone },
  config: { time_zone: "Europe/Amsterdam" },
});

test("both bundles honor 12h, 24h, language and system clock preferences", () => {
  for (const [preference, language, hour12] of [
    ["24", "en-US", false], ["12", "en-GB", true],
    ["language", "en-US", true], ["language", "en-GB", false],
    ["system", "en-GB", new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12],
  ]) {
    const hass = hassWith(preference, language);
    const expected = new Intl.DateTimeFormat(language, {
      timeZone: "Europe/Amsterdam", hourCycle: hour12 ? "h12" : "h23", hour: "2-digit", minute: "2-digit",
    }).format(new Date(stamp));
    assert.equal(astro.formatTime(stamp, hass), expected);
    assert.equal(astro.localStamp(hass, stamp, false), expected);
    assert.equal(deep.dskFormatTime(hass, new Date(stamp)), expected);
    assert.ok(astro.formatDateTime(stamp, hass).includes(expected));
  }
});

test("midnight, daylight-saving changes and profile timezone use the same clock rules", () => {
  const hass = hassWith("24");
  assert.equal(astro.formatTime("2026-11-28T23:00:00Z", hass), "00:00");
  assert.equal(deep.dskFormatTime(hass, new Date("2026-11-28T23:00:00Z")), "00:00");
  assert.equal(astro.formatTime("2026-10-25T00:30:00Z", hass), "02:30");
  assert.equal(astro.formatTime("2026-10-25T01:30:00Z", hass), "02:30");
  const local = hassWith("24", "en-US", "local");
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  assert.equal(astro.clockOptions(local).timeZone, zone);
  const expected = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit",
  }).format(new Date(stamp));
  assert.equal(astro.formatTime(stamp, local), expected);
  assert.equal(deep.dskFormatTime(local, new Date(stamp)), expected);
});

test("existing clock-only sensor values change format without changing the hour", () => {
  for (const format of [astro.formatTime, (value, hass) => deep.dskFormatTime(hass, value)]) {
    assert.equal(format("23:05", hassWith("24")), "23:05");
    assert.match(format("23:05", hassWith("12")), /11:05\s?PM/);
    assert.equal(format("00:00", hassWith("24")), "00:00");
    assert.match(format("00:00", hassWith("12")), /12:00\s?AM/);
    for (const value of ["25:00", "23:60", "unknown", "unavailable", null]) assert.equal(format(value, hassWith("24")), "--:--");
  }
});

test("horizon time row follows the scene and re-renders when clock settings change", () => {
  const card = new astro.AstroHorizonCard();
  card.setConfig({});
  const states = { "sun.sun": makeState("sun.sun", "above_horizon", {
    elevation: 20, azimuth: 140, next_rising: stamp, next_noon: stamp, next_setting: stamp,
  }) };
  card.hass = { ...hassWith("24"), states };
  assert.match(card.shadowRoot.innerHTML, /23:05/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /\b[AP]M\b/);
  assert.match(card.shadowRoot.innerHTML, /class="hz-state">[^<]+<\/div>\s*<\/div>\s*<div class="hz-times">/);
  card.hass = { ...card._hass, locale: { ...card._hass.locale, time_format: "12" } };
  assert.match(card.shadowRoot.innerHTML, /11:05\s?PM/);
  card.setConfig({ show_times: false });
  card.hass = { ...card._hass };
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="hz-times"/);
  assert.match(card.shadowRoot.innerHTML, /class="hz-scene"/);
});

test("legacy solar, launch, imagery, eclipse and satellite timestamps use HA settings", () => {
  for (const preference of ["24", "12"]) {
    const hass = hassWith(preference);
    const expected = preference === "24" ? /23:05/ : /11:05\s?PM/;
    const solar = new astro.SolarActivityCard();
    solar.setConfig(astro.SolarActivityCard.getStubConfig());
    const recent = new Date(Date.now() - 3600000);
    solar._hass = { ...hass, states: {
      [solar._config.flare_entity]: makeState("flare", "1", { events: [{ peak_time: recent.toISOString(), class_type: "M1" }] }),
    } };
    solar._render();
    const recentTime = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Amsterdam", hourCycle: preference === "24" ? "h23" : "h12",
      hour: "2-digit", minute: "2-digit",
    }).format(recent);
    assert.ok(solar.shadowRoot.innerHTML.match(/class="solar-item-time">([^<]+)/)?.[1].includes(recentTime));
    const launch = new astro.RocketLaunchCard();
    launch.setConfig(astro.RocketLaunchCard.getStubConfig());
    launch.hass = { ...hass, states: {
      [`${launch._config.entity_prefix}_1`]: makeState("launch", "Test mission", { launch_target: stamp, mission_name: "Test mission" }),
    } };
    assert.match(launch.shadowRoot.innerHTML, expected);
    const earth = new astro.EarthObservationCard();
    earth._hass = { ...hass, states: { "camera.earth": makeState("camera.earth", "idle", { date: stamp }) } };
    assert.match(earth._getViewData({ entityId: "camera.earth" }).headline, expected);
    const eclipses = new astro.NightSkyHighlightsCard();
    eclipses.setConfig({ show_events: false });
    eclipses.hass = { ...hass, states: {
      "sensor.nasa_astronomy_ephemeris_eclipses_solar": makeState("eclipse", "1", {
        events: [{ type: "solar", kind: "partial", peak: stamp, visible_begin: stamp, visible_end: stamp }],
      }),
    } };
    assert.match(eclipses.shadowRoot.innerHTML, expected);
    const iss = new astro.IssTrackerCard();
    iss.setConfig({ show_map: false });
    const time = { textContent: "" };
    iss.shadowRoot.querySelector = selector => selector === ".iss-time" ? time : null;
    iss.hass = { ...hass, states: {
      [iss._config.entity]: makeState("iss", "10,20", { latitude: 10, longitude: 20, timestamp: new Date(stamp).getTime() / 1000 }),
    } };
    assert.match(time.textContent, expected);
  }
});

test("planet windows and deep-sky transit times honor a changed clock preference", () => {
  for (const preference of ["24", "12"]) {
    const hass = hassWith(preference);
    const expected = preference === "24" ? /23:05/ : /11:05\s?PM/;
    const planets = new astro.NightSkyHighlightsCard();
    planets.setConfig({ show_events: false, show_eclipses: false });
    planets.hass = { ...hass, states: {
      "sensor.nasa_astronomy_ephemeris_mars_altitude": makeState("mars", "40"),
      "sensor.nasa_astronomy_ephemeris_mars_visibility_start": makeState("start", "23:05"),
      "sensor.nasa_astronomy_ephemeris_mars_visibility_end": makeState("end", "01:00"),
    } };
    assert.match(planets.shadowRoot.innerHTML, expected);
    const table = new deep.DsoTonightTableCard();
    table.setConfig({});
    table.hass = { ...hass, states: {
      [table._config.entity]: makeState("best", "M31"),
      "sensor.nasa_astronomy_deepsky_m31_altitude": makeState("alt", "40", { object_name: "M31" }),
      "sensor.nasa_astronomy_deepsky_m31_transit_time": makeState("transit", "23:05"),
    } };
    assert.match(table.shadowRoot.innerHTML, expected);
  }
});
