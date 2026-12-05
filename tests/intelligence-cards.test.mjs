import test from "node:test";
import assert from "node:assert/strict";
import {BUNDLES, loadBundleWithSandbox, makeHass, makeState as stateObject} from "./harness.mjs";

const makeState = (state, attributes = {}) => stateObject("sensor.fixture", state, attributes);

const {bindings} = loadBundleWithSandbox(BUNDLES.astronomy, [
  "ObservationPlannerCard", "ObservationPlannerEditor", "NightSkyHighlightsCard",
  "AstroLunarCard", "SolarActivityCard", "IssTrackerCard", "IssTrackerCardEditor", "finiteValue", "renderSkyPath", "localStamp",
  "AstroLunarCardEditor", "SolarActivityCardEditor", "NightSkyHighlightsEditor",
  "NeoThreatCard", "NeoThreatCardEditor", "SolarSystemCard", "SolarSystemCardEditor",
], sandbox => {
  sandbox.document.createElement = () => {
    let html = "";
    return {get innerHTML() {return html;}, set textContent(value) {
      html = String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    }};
  };
});

const entity = "sensor.astronomy_space_suite_observing_score";
const future = new Date(Date.now() + 3600000).toISOString();
const end = new Date(Date.now() + 7200000).toISOString();
const row = {time:future,scores:{stargazing:80,deep_sky:65,astrophotography:75},
  astronomical_darkness:true,sun_altitude:-25,cloud_cover:10,cloud_cover_low:10,
  cloud_cover_mid:5,cloud_cover_high:2,seeing_estimate:75,transparency_estimate:80,
  moon_interference:20,limiting_factor:"Moonlight"};

const off = keys => Object.fromEntries(keys.map(key => [key, false]));

test("highlights can show only eclipses or events without planet or Moon panels", () => {
  const card = new bindings.NightSkyHighlightsCard();
  const base = off(["show_moon", "show_top_objects", "show_planets", "show_events", "show_eclipses"]);
  const hass = makeHass({
    "sensor.nasa_astronomy_ephemeris_moon_altitude": makeState("30"),
    "sensor.nasa_astronomy_ephemeris_mars_altitude": makeState("45"),
    "sensor.nasa_astronomy_ephemeris_eclipses_solar": makeState("0", { events: [] }),
    "sensor.nasa_astronomy_ephemeris_eclipses_lunar": makeState("0", { events: [] }),
    "sensor.astronomy_space_suite_next_celestial_event": makeState("Geminids", {
      events: [{ title: "Geminids", event_type: "meteor_shower", peak: future, end }],
    }),
  });
  for (const [key, marker] of [["show_eclipses", /Upcoming Eclipses/], ["show_events", /Geminids/]]) {
    card.setConfig({ ...base, [key]: true });
    card.hass = hass;
    assert.match(card.shadowRoot.innerHTML, marker);
    assert.doesNotMatch(card.shadowRoot.innerHTML, /class="nsh-moon"|class="nsh-top3"|class="nsh-planet-row"|Enable ephemeris/);
    assert.equal(card.getCardSize(), 1);
  }
  let renders = 0;
  card._render = () => renders++;
  card.hass = { ...hass, states: { ...hass.states, "sensor.nasa_astronomy_ephemeris_mars_altitude": makeState("46") } };
  assert.equal(renders, 0, "hidden planet sensors do not redraw the event-only module");
});

test("lunar sections are independently reusable, including without distance data", () => {
  const keys = ["show_phase", "show_next_phases", "show_distance", "show_altitude", "show_rise_set", "show_apparent_size", "show_moonlight"];
  const markers = [/class="lunar-sky"/, /class="lunar-next-grid"/, /Perigee/, /aria-label="Moon altitude/, /Next rise/, /aria-label="Apparent Moon diameter/, /Moonlight impact/];
  const details = {
    phase_longitude: 90, illumination_pct: 50, distance_km: 380000, age_days: 7.4,
    angular_diameter_arcmin: 31.4, moonlight_impact: 25, rise_time: future, transit_time: end,
    phases: [{ title: "Full Moon", time: future, angle: 180 }],
    sky_path: [{ time: future, altitude: 30 }, { time: end, altitude: 40 }],
  };
  const card = new bindings.AstroLunarCard();
  const hass = makeHass({ "sensor.nasa_astronomy_ephemeris_moon_illumination_pct": makeState("50", details) });
  keys.forEach((key, index) => {
    card.setConfig({ moon_entity: "sensor.moon_phase", ...off(keys), [key]: true });
    card.hass = hass;
    markers.forEach((marker, other) => {
      if (index === other) assert.match(card.shadowRoot.innerHTML, marker, key);
      else assert.doesNotMatch(card.shadowRoot.innerHTML, marker, key);
    });
  });
  card.setConfig({ moon_entity: "sensor.moon_phase", ...off(keys), show_rise_set: true });
  card.hass = makeHass({ "sensor.nasa_astronomy_ephemeris_moon_illumination_pct": makeState("50", { ...details, distance_km: null }) });
  assert.match(card.shadowRoot.innerHTML, /Next rise/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /NaN|Invalid Date/);
  card.setConfig({ moon_entity: "sensor.moon_phase", ...off(keys) });
  card.hass = hass;
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="intel-panel"/, "all hidden must not leave an empty panel");
});

test("planner score, conditions and targets can be shown separately", () => {
  const card = new bindings.ObservationPlannerCard();
  const keys = ["show_summary", "show_forecast", "show_targets"];
  const markers = [/class="intel-score"/, /class="planner-forecast"/, /class="intel-targets"/];
  const hass = makeHass({ [entity]: makeState("80", {
    forecast: [row], windows: { stargazing: { start: future, end } },
    targets: [{ name: "Mars", peak: future, altitude: 45 }],
  }) });
  keys.forEach((key, index) => {
    card.setConfig({ ...off(keys), [key]: true });
    card.hass = hass;
    markers.forEach((marker, other) => {
      if (index === other) assert.match(card.shadowRoot.innerHTML, marker);
      else assert.doesNotMatch(card.shadowRoot.innerHTML, marker);
    });
  });
  card.hass = makeHass({});
  assert.match(card.shadowRoot.innerHTML, /No target peaks available/);
  card.setConfig({ ...off(keys), show_forecast: true });
  card.hass = makeHass({});
  assert.match(card.shadowRoot.innerHTML, /Forecast unavailable/);
});

test("solar forecast and recent-event sections can be shown separately", () => {
  const keys = ["show_kp_forecast", "show_probabilities", "show_scales", "show_aurora", "show_solar_cycle", "show_event_summary", "show_event_timeline"];
  const markers = [/aria-label="Observed and predicted planetary Kp/, /M-class/, /title="Radio blackout"/, /Aurora unlikely/, /Monthly observations/, /class="solar-grid"/, /class="solar-list"/];
  const card = new bindings.SolarActivityCard();
  const hass = makeHass({ "sensor.astronomy_space_suite_space_weather_forecast": makeState("Quiet", {
    aurora: { time: future, probability: 0 }, kp: [{ time: future, kp: 2, kind: "predicted" }],
    solar: { days: [{ m_class_probability: 20 }] }, scales: [{ R: 1, S: 0, G: 0 }],
    solar_cycle: [{ month: "2026-09", sunspots: 55, solar_flux_sfu: 120 }, { month: "2026-10", sunspots: 45, solar_flux_sfu: 108 }],
  }) });
  keys.forEach((key, index) => {
    card.setConfig({ ...bindings.SolarActivityCard.getStubConfig(), ...off(keys), [key]: true,
      show_live_sun: false, show_kp_gauge: false });
    card.hass = hass;
    markers.forEach((marker, other) => {
      if (index === other) assert.match(card.shadowRoot.innerHTML, marker, key);
      else assert.doesNotMatch(card.shadowRoot.innerHTML, marker, key);
    });
  });
  card.setConfig({ ...bindings.SolarActivityCard.getStubConfig(), ...off(keys), show_live_sun: false, show_kp_gauge: false });
  card.hass = hass;
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="intel-panel"|class="solar-grid"|class="solar-list"/);
});

test("NEO summary and orrery statistics omit their disabled visual sections", () => {
  const neo = new bindings.NeoThreatCard();
  neo.setConfig({ ...bindings.NeoThreatCard.getStubConfig(), show_objects: false });
  neo.hass = makeHass({ [neo._config.entity]: makeState("0", { objects: [] }) });
  assert.match(neo.shadowRoot.innerHTML, /class="astro-stat-grid neo-stats"/);
  assert.doesNotMatch(neo.shadowRoot.innerHTML, /class="neo-list"|Showing \d/);
  assert.match(neo.shadowRoot.innerHTML, /not an impact warning/);
  const orrery = new bindings.SolarSystemCard();
  orrery.setConfig({ show_orrery: false });
  orrery.hass = makeHass({});
  assert.match(orrery.shadowRoot.innerHTML, /class="orrery-footer"/);
  assert.doesNotMatch(orrery.shadowRoot.innerHTML, /class="orrery-wrap"|id="zoom-in"/);
});

test("satellite next-pass module omits coordinates and an empty footer", () => {
  const card = new bindings.IssTrackerCard();
  card.setConfig({ show_map: false, show_coordinates: false, show_position_time: false, show_stream_button: false });
  card.hass = makeHass({ "sensor.astronomy_space_suite_iss_position": makeState("10,20", {
    latitude: 10, longitude: 20, timestamp: Date.now() / 1000, passes: [],
  }) });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="iss-grid"|class="iss-footer"|class="iss-time"/);
  assert.equal(card.getCardSize(), 1);
});

test("section editor switches save changes once and survive config echoes", () => {
  for (const [name, keys] of [
    ["ObservationPlannerEditor", ["show_summary", "show_forecast", "show_targets"]],
    ["NightSkyHighlightsEditor", ["show_moon", "show_top_objects", "show_planets", "show_events", "show_eclipses"]],
    ["AstroLunarCardEditor", ["show_phase", "show_distance", "show_altitude", "show_rise_set", "show_apparent_size", "show_moonlight"]],
    ["SolarActivityCardEditor", ["show_forecast", "show_kp_forecast", "show_probabilities", "show_scales", "show_aurora", "show_solar_cycle", "show_event_summary", "show_event_timeline"]],
    ["IssTrackerCardEditor", ["show_coordinates", "show_position_time"]],
    ["NeoThreatCardEditor", ["show_objects"]],
    ["SolarSystemCardEditor", ["show_orrery"]],
  ]) {
    const editor = new bindings[name]();
    const fields = new Map(), events = [];
    editor.shadowRoot.getElementById = key => {
      if (!fields.has(key)) fields.set(key, { listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } });
      return fields.get(key);
    };
    editor.dispatchEvent = event => events.push(event);
    editor.setConfig({});
    for (const key of keys) {
      const field = fields.get(key);
      assert.equal(field.checked, true, `${name}.${key} preserves the default`);
      field.checked = false;
      field.listeners.change({ target: field });
      const count = events.length;
      assert.equal(events.at(-1).detail.config[key], false);
      editor.setConfig({ ...events.at(-1).detail.config });
      assert.equal(fields.get(key), field, "editor must not replace the active field on an echo");
      field.listeners.change({ target: field });
      assert.equal(events.length, count, "an unchanged switch must not emit twice");
    }
  }
});

test("intelligence times respect HA's clock preference and local midnight", () => {
  const hass={locale:{language:"en",time_format:"24"},config:{time_zone:"Europe/Amsterdam"}};
  assert.equal(bindings.localStamp(hass,"2026-11-28T23:00:00Z",false),"00:00");
  assert.equal(bindings.localStamp(hass,"2026-10-25T00:30:00Z",false),"02:30");
  assert.equal(bindings.localStamp(hass,"2026-10-25T01:30:00Z",false),"02:30");
  hass.locale.time_format="12";
  assert.match(bindings.localStamp(hass,"2026-11-28T23:00:00Z",false),/12:00\s?AM/);
});

test("planner shows bounded forecast, best window and honest missing data", () => {
  const card = new bindings.ObservationPlannerCard();
  card.setConfig({});
  card.hass = makeHass({});
  assert.match(card.shadowRoot.innerHTML,/Forecast unavailable/);
  const state = makeState("80",{forecast:[row],windows:{stargazing:{start:future,end}},stale:true});
  card.hass = makeHass({[entity]:state});
  assert.match(card.shadowRoot.innerHTML,/Best viewing/);
  assert.match(card.shadowRoot.innerHTML,/Cached forecast/);
  assert.match(card.shadowRoot.innerHTML,/Seeing\*/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/NaN|undefined|Invalid Date/);
  card.hass = makeHass({[entity]:makeState("unknown",{forecast:[{time:future,scores:null},null,{time:"bad"}]})});
  assert.match(card.shadowRoot.innerHTML,/Forecast unavailable/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/NaN|undefined|Invalid Date/);
});

test("planner does not redraw or reparse forecast for unrelated HA changes", () => {
  const card = new bindings.ObservationPlannerCard();
  card.setConfig({});
  const state=makeState("80",{forecast:[row]});
  const first=makeHass({[entity]:state});
  card.hass=first;
  const rows=card._rows;
  let renders=0;
  card._render=()=>renders++;
  card.hass={...first,states:{...first.states,"sensor.unrelated":makeState("on")}};
  assert.equal(renders,0);
  assert.equal(card._rows,rows);
  card.hass={...first,states:{[entity]:makeState("75",{forecast:[row]})}};
  assert.equal(renders,1);
});

test("planner editor and YAML defaults have matching observing modes", () => {
  const editor=new bindings.ObservationPlannerEditor();
  editor.setConfig({});
  assert.deepEqual(editor._config,bindings.ObservationPlannerCard.getStubConfig());
  for(const field of ["entity","mode","hours","show_targets"]) assert.match(editor._editorTemplate(),new RegExp(`id="${field}"`));
  assert.match(editor._editorTemplate(),/deep_sky/);
  assert.match(editor._editorTemplate(),/astrophotography/);
});

test("event ribbon reuses eclipse reference and exposes local peak", () => {
  const card=new bindings.NightSkyHighlightsCard();
  card.setConfig({show_eclipses:false});
  card.hass=makeHass({"sensor.astronomy_space_suite_next_celestial_event":makeState("Geminids",{
    events:[{event_type:"meteor_shower",title:"Geminids",peak:future,end,
      visibility_from_location:"radiant_rises",altitude_at_peak:45,azimuth_at_peak:90,
      moon_interference:25,expected_rate:150,peak_estimate:true}],
  })});
  assert.match(card.shadowRoot.innerHTML,/Geminids/);
  assert.match(card.shadowRoot.innerHTML,/Radiant rises/);
  assert.match(card.shadowRoot.innerHTML,/Calendar estimate/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/NaN|undefined|Invalid Date/);
});

test("lunar card consumes real phase times without requiring another Moon integration", () => {
  const card=new bindings.AstroLunarCard();
  card.setConfig({});
  card.hass=makeHass({"sensor.nasa_astronomy_ephemeris_moon_illumination_pct":makeState("50",{
    phase_longitude:90,illumination_pct:50,distance_km:380000,age_days:7.4,
    angular_diameter_arcmin:31.4,phases:[{title:"Full Moon",time:future,angle:180}],
    perigee:{time:future},apogee:{time:end},moonlight_impact:25,
  })});
  assert.match(card.shadowRoot.innerHTML,/380/);
  assert.match(card.shadowRoot.innerHTML,/Perigee/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/~\d+d|NaN|Invalid Date/);
});

test("lunar defaults use suite data and preserve explicitly configured legacy phases", () => {
  const editor = new bindings.AstroLunarCardEditor();
  editor.setConfig({});
  assert.equal(editor._config.moon_entity, "");
  assert.equal(bindings.AstroLunarCard.getStubConfig().moon_entity, "");
  const card = new bindings.AstroLunarCard();
  card.setConfig({ moon_entity: "sensor.my_moon" });
  card.hass = makeHass({ "sensor.my_moon": makeState("full_moon") });
  assert.match(card.shadowRoot.innerHTML, /Full moon/);
  card.setConfig({});
  card.hass = makeHass({});
  assert.match(card.shadowRoot.innerHTML, /Select the suite's Moon illumination entity/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /sensor\.moon_phase/);
});

test("planner fits every forecast hour into fixed-font tracks, retaining unknowns and risks", () => {
  for (const hours of [24, 48]) {
    const forecast = Array.from({ length: hours }, (_, index) => ({
      ...row, time: new Date(Date.parse(future) + index * 3600000).toISOString(),
      cloud_cover: index === hours - 1 ? null : 10,
      fog_risk: index === hours - 1 ? 75 : 0,
    }));
    const card = new bindings.ObservationPlannerCard();
    card.setConfig({ hours, show_summary: false });
    card.hass = makeHass({ [entity]: makeState("80", { forecast }) });
    const html = card.shadowRoot.innerHTML;
    assert.equal((html.match(/class="planner-cell(?: [^"]*)?"/g) || []).length, hours * 9);
    assert.match(html, /Clouds: Unknown/);
    assert.match(html, /Wind, fog or rain risk/);
    assert.match(html, /repeat\(var\(--planner-hours\),minmax\(0,1fr\)\)/);
    assert.doesNotMatch(html.slice(html.indexOf('<ha-card')), /<svg|intel-scroll/);
    assert.match(html, /font-size:\.72rem/);
  }
});

test("solar forecast distinguishes local activity from unknown viewing conditions", () => {
  const card=new bindings.SolarActivityCard();
  card.setConfig(bindings.SolarActivityCard.getStubConfig());
  card.hass=makeHass({"sensor.astronomy_space_suite_space_weather_forecast":makeState("Elevated",{
    aurora:{time:future,probability:30},kp:[{time:future,kp:6,kind:"predicted"}],
    solar:{days:[{m_class_probability:20,x_class_probability:5,radiation_probability:1}]},
    solar_cycle:[
      {month:"2026-09",sunspots:55,solar_flux_sfu:120},
      {month:"2026-10",sunspots:45,solar_flux_sfu:108},
    ],
  })});
  assert.match(card.shadowRoot.innerHTML,/Viewing conditions unknown/);
  assert.match(card.shadowRoot.innerHTML,/Dashed: forecast/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/plausibly observable/);
  assert.match(card.shadowRoot.innerHTML,/Monthly observations/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/Purple:|Blue:/);
});

test("satellite mode bounds selection and preserves default ISS mode", () => {
  const card=new bindings.IssTrackerCard();
  card.setConfig({});
  assert.equal(card._entityId(),"sensor.astronomy_space_suite_iss_position");
  card.setConfig({mode:"satellites",satellite_entities:Array.from({length:20},(_,i)=>`sensor.satellite_${i}`)});
  assert.equal(card._satelliteEntities().length,8);
  card._selectedSatellite="sensor.satellite_1";
  assert.equal(card._entityId(),"sensor.satellite_1");
  card.setConfig({});
  assert.equal(card._entityId(),"sensor.astronomy_space_suite_iss_position");
  assert.equal(bindings.renderSkyPath([{altitude:NaN,azimuth:Infinity}]),"");
  assert.equal(bindings.finiteValue(null,0,100),null);
});

test("satellite forecast explains an empty pass window and daylight visibility", () => {
  const card=new bindings.IssTrackerCard();
  const host={innerHTML:""};
  card.shadowRoot.querySelector=selector=>selector===".iss-pass"?host:null;
  card.setConfig({show_map:false});
  const attributes={latitude:10,longitude:20,timestamp:Date.now()/1000,passes:[]};
  card.hass=makeHass({"sensor.astronomy_space_suite_iss_position":makeState("10,20",attributes)});
  assert.match(host.innerHTML,/No passes above 10°/);
  card.hass=makeHass({"sensor.astronomy_space_suite_iss_position":makeState("10,20",{
    ...attributes,passes:[{start:future,peak:future,end,observer_dark:false,sunlit:true,max_elevation:30,sky_path:[]}],
  })});
  assert.match(host.innerHTML,/Daylight pass/);
});

test("satellite forecast toggles independently update unchanged data", () => {
  const card=new bindings.IssTrackerCard();
  const host={innerHTML:""};
  card.shadowRoot.querySelector=selector=>selector===".iss-pass"?host:null;
  const attributes={latitude:10,longitude:20,timestamp:Date.now()/1000,
    passes:[{start:future,end,max_elevation:30,sky_path:[]}],
    ground_track:[{latitude:10,longitude:20,time:future},{latitude:11,longitude:21,time:end}]};
  const hass=makeHass({"sensor.astronomy_space_suite_iss_position":makeState("10,20",attributes)});
  for(const [show_next_pass,show_ground_track] of [[true,true],[false,true],[true,false],[false,false],[true,true]]) {
    card.setConfig({show_map:false,show_next_pass,show_ground_track});
    card.hass=hass;
    assert.equal(host.innerHTML.includes("Next pass"),show_next_pass);
    assert.equal(host.innerHTML.includes("Predicted ground track"),show_ground_track);
    assert.equal(host.hidden,!show_next_pass&&!show_ground_track);
  }
  card.setConfig({show_map:false,show_next_pass:false});
  card.hass=makeHass({"sensor.astronomy_space_suite_iss_position":makeState("10,20",{...attributes,passes:[]})});
  assert.doesNotMatch(host.innerHTML,/No passes above/);
});

test("satellite selector clears in ISS mode and survives a rebuilt host", async () => {
  const card=new bindings.IssTrackerCard();
  const makeHost=()=>({innerHTML:"",querySelector(){return {addEventListener(){}};}});
  let selector=makeHost();
  card.shadowRoot.querySelector=id=>id===".iss-selector"?selector:null;
  const hass=makeHass({"sensor.astronomy_space_suite_iss_position":makeState("10,20",{latitude:10,longitude:20})});
  card.setConfig({show_map:false,mode:"satellites"});
  card.hass=hass;
  assert.match(selector.innerHTML,/Select satellite/);
  selector=makeHost();
  await card._render();
  assert.match(selector.innerHTML,/Select satellite/);
  card.setConfig({show_map:false,mode:"iss"});
  card.hass=hass;
  assert.equal(selector.innerHTML,"");
});

test("satellite editor migrates lists and supports bounded add/remove controls", () => {
  const editor=new bindings.IssTrackerCardEditor();
  const fields=new Map();
  editor.shadowRoot.getElementById=id=>{
    if(!fields.has(id)) fields.set(id,{listeners:{},addEventListener(type,handler){this.listeners[type]=handler;},querySelectorAll(){return [];}});
    return fields.get(id);
  };
  const events=[];
  editor.dispatchEvent=event=>events.push(event);
  const states=Object.fromEntries(Array.from({length:9},(_,i)=>[
    `sensor.satellite_${i}`,stateObject(`sensor.satellite_${i}`,"10,20",{norad_id:100+i,friendly_name:`Satellite ${i}`})
  ]));
  editor.setConfig({satellite_entities:"sensor.satellite_0, sensor.satellite_0"});
  editor.hass=makeHass(states);
  assert.deepEqual(editor._config.satellite_entities,["sensor.satellite_0"]);
  assert.doesNotMatch(editor.shadowRoot.innerHTML,/comma separated/);
  assert.match(editor.shadowRoot.innerHTML,/ha-entity-picker id="satellite_to_add"/);
  assert.match(editor.shadowRoot.innerHTML,/Show next pass|Show predicted ground path/);
  const picker=fields.get("satellite_to_add");
  const initialFilter=picker.entityFilter;
  editor._syncSatellites();
  assert.equal(picker.entityFilter,initialFilter);
  assert.equal(picker.entityFilter(states["sensor.satellite_0"]),false);
  assert.equal(picker.entityFilter(states["sensor.satellite_1"]),true);
  picker.listeners["value-changed"]({detail:{value:"sensor.satellite_1"}});
  fields.get("add_satellite").listeners.click();
  assert.deepEqual(editor._config.satellite_entities,["sensor.satellite_0","sensor.satellite_1"]);
  assert.equal(picker.value,"");
  assert.equal(events.at(-1).detail.config.satellite_entities.length,2);
  assert.notEqual(picker.entityFilter,initialFilter);
  assert.equal(picker.entityFilter(states["sensor.satellite_1"]),false);
  for(let i=2;i<9;i++) {
    picker.listeners["value-changed"]({detail:{value:`sensor.satellite_${i}`}});
    fields.get("add_satellite").listeners.click();
  }
  assert.equal(editor._config.satellite_entities.length,7);
  assert.equal(picker.disabled,true);
  assert.equal(fields.get("add_satellite").disabled,true);
  editor._removeSatellite("sensor.satellite_0");
  assert.equal(editor._config.satellite_entities.length,6);
  assert.equal(picker.disabled,false);
  assert.equal(picker.entityFilter(states["sensor.satellite_0"]),true);
  fields.get("show_next_pass").listeners.change({target:{checked:false}});
  fields.get("show_ground_track").listeners.change({target:{checked:false}});
  assert.equal(events.at(-1).detail.config.show_next_pass,false);
  assert.equal(events.at(-1).detail.config.show_ground_track,false);
});
