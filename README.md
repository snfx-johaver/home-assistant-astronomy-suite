# 🔭 Home Assistant Astronomy Space Suite (ASS)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=snfx-johaver&repository=home-assistant-astronomy-suite&category=integration)

**Your sky. Your location. Your next chance to look.**

Astronomy Space Suite turns Home Assistant into your mission control for
observing conditions, sky events, the Moon, space weather, satellites and NASA
imagery. Know when to look up — and when the clouds have other plans.

Yes, I know what the acronym spells — and no, I'm not changing it.
The universe has a sense of humor, and so do I 🍑🚀

It adds its own entities and card resources without replacing your dashboards.

<p align="center">
  <img src="docs/images/dashboard-overview.webp" alt="Live Astronomy Space Suite dashboard on the author's Home Assistant" width="100%">
</p>

<p align="center"><sub>Real screenshots from the author's Home Assistant, captured on 28 November 2026. No sample data or mockups.</sub></p>

## New in 2.0

- **New card — Observation Planner:** see darkness, clouds and Moon interference
  together, compare three observing styles, and find your best viewing window.
- **Upgraded — Night Sky Highlights:** browse upcoming showers, seasons,
  oppositions, elongations and close full Moons alongside existing eclipses.
- **Upgraded — Lunar card:** check exact phase times, distance, apparent size,
  the next rise/transit/set and a 24-hour altitude curve.
- **Upgraded — Solar Activity:** follow NOAA forecasts, flare probabilities,
  storm scales, local aurora guidance and monthly solar trends.
- **Upgraded — ISS Tracker:** switch between selected spacecraft, see the next
  pass and predicted ground path, and toggle those panels independently.
  Add satellites with an entity dropdown and **Add** button; remove them one
  at a time.
- **New optional sensors:** observing score/status, best viewing window,
  celestial events, space-weather outlook and selected satellite positions.

**Upgrading from 1.x?** Update through HACS, restart Home Assistant, then refresh
your browser. Existing entity IDs, card types, NASA keys and saved dashboards
remain compatible. Comma-separated satellite card YAML still works.
Enable the optional forecasts and satellites in the integration's **Configure**
menu. They remain off by default.

See [the full release notes](CHANGELOG.md#200---2026-11-28).

---

## ✨ Features

### 🛰️ Sensors (17+ NASA + 120+ Ephemeris + 121 Deep-Sky)
| Sensor | Source | Auth |
|--------|--------|------|
| Astronomy Picture of the Day (APOD) | NASA Science | None |
| Near Earth Objects (count, closest, fastest, largest) | NASA NeoWs | API key |
| Coronal Mass Ejections (7-day) | NASA DONKI | API key |
| Solar Flares (7-day) | NASA DONKI | API key |
| Geomagnetic Storms (30-day) | NASA DONKI | API key |
| Earth Events (EONET) | NASA | None |
| Tech Transfer Patents | NASA | API key |
| Rocket Launch 1–5 | RocketLaunch.Live | Optional |
| ISS Position (lat/lon) | Where The ISS At + CelesTrak/SGP4 fallback | None |
| Planetary KP Index (aurora) | NOAA SWPC | None |
| **Ephemeris: Sun** (alt, az, RA, dec, twilight times) | Local calc | None |
| **Ephemeris: Moon** (alt, az, phase, illumination) | Local calc | None |
| **Ephemeris: Planets** (Mercury–Neptune positions) | Local calc | None |
| **Sky Conditions** (twilight phase, sidereal time, day length) | Local calc | None |
| **Deep-Sky Objects** (30 DSOs × 4 sensors each + Best Tonight) | Local calc | None |

### 📷 Cameras (8)
| Camera | Source | Auth |
|--------|--------|------|
| APOD Image | NASA Science | None |
| EPIC Earth (full-disk natural color) | NASA | None |
| GOES-19 Earth (Americas) | NOAA | None |
| GOES-18 Earth (Pacific) | NOAA | None |
| Himawari-8 Earth (Asia/Pacific) | NICT Japan | None |
| Meteosat-12 Earth (Europe/Africa GeoColour RGB) | EUMETSAT / NASA | None |
| SDO Sun (171Å corona, extreme UV) | NASA | None |
| SOHO Sun (LASCO C3 coronagraph) | ESA/NASA | None |

The GOES-19 camera retains the legacy entity ID
`camera.astronomy_space_suite_goes_16_earth` for dashboard compatibility.

### 🃏 Custom Lovelace Cards (16)
All cards are prefixed **"ASS"** in the card picker for easy discovery.

<p align="center">
  <img src="docs/images/observing-dashboard.webp" alt="Observation Planner with live darkness, cloud and Moon conditions from the author's Home Assistant" width="100%">
</p>

| Card | In 2.0 | What it helps you see |
|------|--------|----------------------|
| [Observation Planner](#ass-observation-planner) | **New** | Conditions, observing styles and the best clear window |
| [Night Sky Highlights](#ass-night-sky-highlights) | **Upgraded** | Tonight's planets, upcoming events and local eclipses |
| [Lunar](#ass-lunar-card) | **Upgraded** | Moon phase, distance, altitude and next viewing times |
| [Solar Activity](#ass-solar-activity-card) | **Upgraded** | Live Sun, storms, NOAA forecasts and aurora guidance |
| [ISS Tracker / selected satellites](#ass-iss-tracker-card) | **Upgraded** | Live position, history, next pass and predicted path |
| [APOD](#ass-apod-card) | Existing | NASA's picture of the day and its story |
| [NEO Threat](#ass-neo-threat-card) | Existing | Today's asteroid close approaches |
| [Sun Horizon](#ass-sun-horizon-card) | Existing | The Sun's daily arc and daylight |
| [Solar System](#ass-solar-system-card) | Existing | Calculated positions of all eight planets |
| [Rocket Launches](#ass-rocket-launch-card) | Existing | Upcoming missions and countdowns |
| [Earth Observation](#ass-earth-observation-card) | Existing | Earth and Sun imagery from several spacecraft |
| [Night Sky Highlights 2](#ass-night-sky-highlights-2-card) | Existing | Compact, auto-detected sky and space highlights |
| [Deep Sky Tonight](#ass-deep-sky-tonight-table) | Existing | Sortable targets for tonight |
| [Sky Map](#ass-sky-map-polar-projection) | Existing | Where objects sit above your horizon |
| [Horizon Panorama](#ass-horizon-panorama) | Existing | The sky around you in one 360° strip |
| [3D Sky Dome](#ass-3d-sky-dome) | Existing | A rotatable dome of the local sky |

### 🛡️ Isolation Guarantees
- ✅ All entity IDs namespaced under `astronomy_space_suite_` / `nasa_astronomy_`
- ✅ Custom cards use unique Shadow DOM elements (no global CSS)
- ✅ Does not replace other dashboards or unrelated resources
- ✅ Cards JS auto-deployed and auto-registered on setup
- ✅ Separate integration domain — no shared state

### New in 2.0.2: bearings, clocks and a roomier forecast

- Sky Map's east/west labels now match the plotted bearings. Jupiter stayed
  put; the compass got its act together.
- Lunar cards use the suite's Moon data by default. No extra Moon integration.
- The Observation Planner fits the whole forecast without sideways scrolling
  or inflatable fonts.
- All card times follow Home Assistant's clock and time-zone preferences.
- Sunrise, noon and sunset sit below the Horizon graphic, not on top of it.

### 🧩 New in 2.0.1: smaller cards, same sky

Want just eclipses beside your weather card? Add **Night Sky Highlights**, open
its visual editor and leave **Show upcoming eclipses** on. Switch off Moon,
top objects, all planets and celestial events. No new card to learn; same rocket,
smaller cockpit.

Add the same card again with different sections enabled. The existing full-card
layouts stay on by default.

| Card | Sections you can switch independently |
|------|---------------------------------------|
| Observation Planner | Score and best window, hourly conditions, targets |
| Night Sky Highlights | Moon, top objects, all planets, celestial events, eclipses |
| Lunar | Moon visual, illumination, next phases, distance and apsides, altitude chart, rise/transit/set, apparent size, moonlight impact |
| Solar Activity | Forecast chart, flare/radiation probabilities, storm scales, aurora guidance, solar trend, event counts, event timeline, Kp gauge, live Sun cameras |
| ISS Tracker | Map, trail, predicted path, next pass, coordinates, update time, livestream button |
| Night Sky Highlights 2 | Highest planet, best deep-sky target, near-Earth objects, ISS position, geomagnetic activity, solar flares |
| NEO Threat | Statistics, close-approach list; velocity and diameter within the list |
| Solar System | Orrery, statistics; individual planets, labels and orbits |

The deep-sky titles now match the suite's compact icon headers. Finger dragging
keeps hold of the 3D Sky Dome, and forecast panels no longer have a double inset.
Version **2.0.1** was previewed in the author's Home Assistant before release.

---

## 📦 Installation

### Via HACS (Recommended)

1. Open HACS in your Home Assistant
2. Click the button above, or manually add as a custom repository:
   - URL: `https://github.com/snfx-johaver/home-assistant-astronomy-suite`
   - Category: **Integration**
3. Click **Download**
4. **Restart Home Assistant**
5. Go to **Settings → Devices & Services → Add Integration**
6. Search for **Astronomy Space Suite**
7. Enter your NASA API key (get one free at [api.nasa.gov](https://api.nasa.gov/))
8. Optionally enter your RocketLaunch.Live API key (or leave blank for free tier)
9. Configure Ephemeris (enabled by default — uses your HA location)
10. Configure Deep-Sky Objects (enabled by default — 30 curated DSO targets)

**That's it!** The integration automatically:
- Deploys both card bundles (`astronomy-cards.js` + `deepsky-cards.js`) to your `www/` folder
- Registers both bundles as Lovelace resources
- Creates all sensors, cameras, and deep-sky entities

No manual file copying. No YAML editing. Just install, restart, configure.

### Set up the new observing features

Find your next clear window, see what is worth watching, and plan satellite
passes from home. Version **2.0.0** extends the existing cards rather than
replacing Best Tonight, the horizon, sky maps or eclipse sensors.

In **Settings → Devices & Services → Astronomy Space Suite → Configure**:
enable **Observing conditions**, **Space-weather forecast**, or **Satellite
passes** independently. They are off by default. **Celestial events** is local
and enabled by default when ephemeris is enabled. All new calculations use the
configured ephemeris location and elevation. Changing options reloads and
invalidates the location-dependent caches.

| Capability | Source and cadence | Fallback |
|---|---|---|
| Events and lunar intelligence | Existing Astronomy Engine; events cached daily, Moon on ephemeris cadence | No internet needed |
| Observing forecast | One Open-Meteo request/hour; local evaluation every 15 min | Last successful forecast for up to 6 hours |
| Kp and NOAA scales | NOAA SWPC hourly, shared by the NASA coordinator | Up to 6 hours |
| Flare/radiation probabilities | NOAA SWPC every 3 hours | Up to 12 hours; old issuance rejected |
| Local aurora outlook | NOAA OVATION every 30 min; nearest geographic cell | At most 2 hours |
| Sunspots and solar flux | NOAA monthly observations, retrieved daily | Up to 7 days |
| Selected satellites | CelesTrak OMM every 12 hours; existing ISS two-hour cadence retained | Valid elements stored locally; never older than 7 days |

Open-Meteo is the only new weather provider: no key, overlapping weather
services or separate integration required. Its free endpoint is for
non-commercial use and its weather data is **CC BY 4.0**; commercial users
must check [Open-Meteo's terms](https://open-meteo.com/en/terms). NOAA is the
authoritative space-weather source. CelesTrak remains the single orbital
source; OMM is used instead of introducing a separate TLE download pipeline.
NASA and RocketLaunch.Live calls and keys are unchanged.

Requests have explicit timeouts, share in-flight work, back off after failures
and rate limits, and validate responses before replacing caches. Optional
providers fail independently; unavailable forecast hours stay unknown. Cached
forecasts are labelled, and diagnostics report age and exception type without
keys or observer coordinates. Weather and NOAA caches are in memory; only
satellite orbital elements persist across restarts.

#### Planner, event and satellite cards

```yaml
type: custom:observation-planner-card
entity: sensor.astronomy_space_suite_observing_score
mode: stargazing # deep_sky or astrophotography
hours: 48 # 24–48
show_targets: true
glass_mode: false
```

The ribbon shows darkness, cloud layers, seeing/clarity estimates and
moonlight. A clear window is highlighted; Best Tonight's existing target
coordinates are evaluated inside that window (up to five targets). The plotted target
peaks follow the general stargazing window, not a separately
optimized imaging sequence. The complete forecast fits the card width;
hour labels thin out on narrow cards, while text stays the same size.

```yaml
type: custom:night-sky-highlights-card
events_entity: sensor.astronomy_space_suite_next_celestial_event
show_events: true
show_eclipses: true
```

```yaml
type: custom:astro-lunar-card
moon_entity: sensor.moon_phase # existing setting remains valid
intelligence_entity: sensor.nasa_astronomy_ephemeris_moon_illumination_pct
```

The Moon card can use the suite's illumination entity alone when the optional
Home Assistant Moon integration is absent. Calculated phase times replace the
legacy approximate phase countdown when intelligence is available. Its distance
gauge and 24-hour altitude arc use local calculations, not decorative positions.

```yaml
type: custom:solar-activity-card
cme_entity: sensor.astronomy_space_suite_coronal_mass_ejections
flare_entity: sensor.astronomy_space_suite_solar_flares
storm_entity: sensor.astronomy_space_suite_geomagnetic_storms
kp_entity: sensor.astronomy_space_suite_planetary_kp_index
forecast_entity: sensor.astronomy_space_suite_space_weather_forecast
observing_entity: sensor.astronomy_space_suite_observing_score
```

For satellite passes select NORAD IDs in options, for example
`25544,20580,48274` (ISS, Hubble, Tiangong). At most **eight** may be selected;
there is no default constellation or browser-side position API.

```yaml
type: custom:iss-tracker-card
entity: sensor.astronomy_space_suite_iss_position
mode: satellites # default: iss
satellite_entities:
  - sensor.astronomy_space_suite_satellite_20580
  - sensor.astronomy_space_suite_satellite_48274
show_next_pass: true
show_ground_track: true
show_stream_button: false
```

The existing native map, history and resize behavior are preserved. The
selected satellite's next pass is drawn in a north-up horizon plot, with a
bounded predicted ground track using the bundled map.
Toggle these independently with `show_next_pass` and `show_ground_track`;
both default to enabled. The editor provides a satellite entity dropdown,
an **Add** button and removable selections, with eight spacecraft maximum
including the primary ISS entity. Existing comma-separated YAML remains supported.

<details>
<summary>Sensor reference, scoring and prediction limits</summary>

#### Entities and accuracy

| Entity suffix under `sensor.astronomy_space_suite_` | State / attributes |
|---|---|
| `next_celestial_event` | Next event title; at most 48 events, shared eclipse references, peak/start/end, local geometry |
| `next_meteor_shower` | Next shower title; one detailed event |
| `observing_score` | Current 0–100 score; at most 48 hourly evaluations, three mode scores, windows and up to five targets |
| `observing_status` | GO, MARGINAL or NO-GO; unavailable without sufficient forecast |
| `best_observing_window` | UTC start timestamp string; start/end and limiting factor attributes |
| `space_weather_forecast` | Quiet/Elevated outlook; bounded Kp series, 3-day probabilities, NOAA scales, monthly solar trend and aurora |
| `satellite_<NORAD ID>` | Position for selected non-ISS satellites only; at most 6 passes, 30 sky-path samples/pass and 60 ground-track points |

Existing unique IDs, domain, card resource URLs, API keys and entity IDs are
unchanged. ISS gets pass attributes rather than a duplicate position entity.
Moon secondary values live on the existing
`sensor.nasa_astronomy_ephemeris_moon_illumination_pct`: `age_days`,
`distance_km`, `angular_diameter_arcmin`, `phases`, `perigee`, `apogee`,
`rise_time`, `transit_time`, `set_time`, `moonlight_impact` and a 25-point
`sky_path`. Shower events include an estimated best local hour near their
nominal peak, based on darkness, radiant altitude and Moon interference;
weather is not included in that shower-hour estimate.

The quality model is a **heuristic**, rounded to steps of five, not a scientific
seeing measurement or calibrated probability. Weighted penalties for
clouds/moonlight/seeing/clarity/wind are **45/10/10/20/15%** for stargazing,
**40/25/5/20/10%** for deep sky, and **40/15/15/15/15%** for imaging.
Seeing estimate = clamp(100 − 3 × wind − 2 × gust excess, 0, 100), with wind
in m/s. Clarity estimate = clamp(100 − 0.5 × high cloud − humidity excess
above 60% − 0.3 × fog risk, 0, 100). Fog risk increases linearly as the
temperature/dew-point spread falls from 3°C to 0°C, only above 85% humidity.
Moonlight penalty is illumination × positive sine of Moon altitude.

Sun above −12°, rain probability ≥50%, gusts ≥15 m/s, or fog risk ≥80
veto observing. Scores are capped at 40 outside astronomical darkness
(Sun below −18°). GO starts at 70; MARGINAL at 40. The best window is the
longest consecutive GO span, with average score breaking ties. Boundaries are
hourly, not minute-accurate weather predictions. Visibility is retained in
forecast attributes but is not treated as a measured transparency value.

Events search 18 calendar months. Seasons, oppositions and elongations use
Astronomy Engine. Meteor peaks use the [IMO Working List](https://www.imo.net/resources/calendar/)
nominal solar longitudes; times, radiant drift and hourly rates are approximate.
Ideal zenithal rates are **not local meteor counts**. A close full Moon is
explicitly defined as geocentric distance ≤360,000 km at full phase.
Event peak visibility is geometric, not a promise of good viewing; terrain,
weather and obstructions are not included.

Satellite passes cover 24 hours above 10° with one-minute sampling and a
cylindrical Earth-shadow estimate. “Possible” means observer darkness and
sunlit spacecraft, **not guaranteed naked-eye brightness**. Clipped search
windows are marked. Earth oblateness is included in observer geometry; the
TEME/equinox-of-date approximation is not suitable for precision tracking.
NOAA aurora guidance uses the nearest OVATION cell, not Kp alone. Clear skies,
darkness and moonlight refine the displayed outlook only when weather data is
available; no viewing probability is fabricated. Solar-cycle trends are
monthly means, not today's measured sunspot count. CME-arrival prediction,
terrain masks, measured seeing and constellation boundaries are not added.

All stored times are timezone-aware UTC. Cards display the Home Assistant time
zone; windows crossing midnight or DST transitions retain their true elapsed
duration. Polar day/no usable darkness yields no GO window.

#### Automation example

```yaml
alias: Clear observing window
triggers:
  - trigger: numeric_state
    entity_id: sensor.astronomy_space_suite_observing_score
    above: 69
conditions:
  - condition: template
    value_template: "{{ not state_attr('sensor.astronomy_space_suite_observing_score', 'stale') }}"
actions:
  - action: persistent_notification.create
    data:
      title: Good skies tonight
      message: "{{ state_attr('sensor.astronomy_space_suite_observing_score', 'limiting_factor') }}"
```

No external project source was copied. Local calculations use the existing
MIT-licensed Astronomy Engine and SGP4 dependencies; meteor-calendar data and
provider documentation are attributed above.

</details>

### Manual Installation (Advanced)

If you don't use HACS:
1. Download the [latest release](https://github.com/snfx-johaver/home-assistant-astronomy-suite/releases)
2. Copy the `custom_components/nasa_astronomy/` folder to your HA config directory
3. Restart Home Assistant
4. Add the integration via Settings → Devices & Services

The integration handles everything else (card deployment + resource registration) automatically on first setup.

---

## 🃏 Card Configuration Examples

All cards are configurable via the visual editor (no YAML needed). Just add a card and search for "ASS".

### ASS Observation Planner

**New in 2.0.** Choose stargazing, deep-sky viewing or astrophotography and
compare the next 24–48 hours. The ribbon combines darkness, cloud layers,
estimated seeing/clarity and Moon interference. A highlighted window shows
when conditions look best, with up to five existing Best Tonight targets and
their peak times. Seeing and quality are estimates, not measurements.

Enable **Observing conditions** in integration options. The whole forecast
fits without sideways scrolling. Wider cards show more time labels, not
bigger fonts. Hover over a coloured cell for its hourly value.

Check the forecast before making coffee at 2 a.m.

```yaml
type: custom:observation-planner-card
entity: sensor.astronomy_space_suite_observing_score
mode: stargazing # deep_sky or astrophotography
hours: 48
show_targets: true
```

### ASS Night Sky Highlights

**Upgraded in 2.0.** See which planets deserve attention tonight, then browse
upcoming showers, seasons, oppositions, elongations and close full Moons.
Existing eclipse illustrations show local visibility and peak times.
Filter the event ribbon or expand eclipse details without leaving the card.

Local calculations use your ephemeris location. Meteor rates are idealised;
weather and obstructions can still affect what you see.

```yaml
type: custom:night-sky-highlights-card
events_entity: sensor.astronomy_space_suite_next_celestial_event
show_events: true
show_eclipses: true
```

### ASS Sun Horizon Card

Follow the Sun's daily arc, sunrise, solar noon and sunset in one horizon
view. It uses Home Assistant's built-in Sun entity. Set a title in the editor
and use the same optional glass appearance as the other suite cards.

Sunrise, noon and sunset sit below the graphic, not over
the horizon. Across the suite, times follow your Home Assistant profile's
clock format: 12-hour, 24-hour, language or system default. Timestamp displays
also follow your profile's local or server time zone. No separate card setting
is needed.

```yaml
type: custom:astro-horizon-card
sun_entity: sun.sun
title: Sun Horizon
```

### ASS Lunar Card

**Upgraded in 2.0.** See the current Moon phase and illumination, the next
four phase times, distance, age and apparent size. Its altitude curve helps
you plan around Moon rise, transit and set; the distance gauge marks the
near/far ends of the displayed range.

Use the suite's illumination sensor for the new calculations. The existing
Home Assistant Moon integration remains optional; no `sensor.moon_phase`
is needed. New cards use the suite's illumination entity by default. An
existing Moon phase entity can still be selected in the editor.
Dates and times follow
your Home Assistant time zone and 12/24-hour preference.

```yaml
type: custom:astro-lunar-card
intelligence_entity: sensor.nasa_astronomy_ephemeris_moon_illumination_pct
```

### ASS APOD Card

See NASA's picture or video of the day, its title and the story behind it.
Use the editor to show or hide the explanation and copyright credit.
Video entries link to the original media.

```yaml
type: custom:apod-card
entity: sensor.astronomy_space_suite_apod
show_explanation: true
show_copyright: true
```

### ASS NEO Threat Card

Compare today's asteroid flybys by distance, size or speed. The card's NASA
hazard flag is **not an impact prediction**. Choose the number of rows and
sort order, or show only objects carrying that flag.

```yaml
type: custom:neo-threat-card
entity: sensor.astronomy_space_suite_neo_count_today
largest_entity: sensor.astronomy_space_suite_largest_neo
max_items: 10
sort_by: distance # distance (default), date, diameter, or velocity
show_hazardous_only: false
```

The feed includes **Earth close approaches on the current UTC calendar day**
(00:00 through 23:59 UTC), not every known NEO or a rolling 24-hour forecast.
The card displays the actual fetched date and UTC approach times, so a saved
or older response is not mistaken for today's feed.
By default it shows the **five closest approaches**, ordered by ascending miss
distance. Change `max_items` (1-20), choose a sort order in the visual editor,
or enable `show_hazardous_only` to filter before sorting and limiting the list.
Counts and largest/fastest/closest statistics cover the full filtered day's
feed, not just the visible rows.

NASA's flag reflects orbital proximity and estimated size, not today's flyby
ranking. The layout uses two statistic columns on narrow cards and four when
space permits.

### ASS Solar Activity Card

**Upgraded in 2.0.** See recent flares, solar eruptions and geomagnetic storms
beside live Sun images. The optional NOAA outlook adds recent/forecast Kp,
flare and radiation probabilities, storm scales, local aurora guidance and a
monthly sunspot/radio-flux chart. Unknown viewing conditions stay unknown.
Choose which activity sections and Sun images to show in the editor.

![Live NOAA outlook and solar activity on the author's Home Assistant](docs/images/live-space-weather.webp)

```yaml
type: custom:solar-activity-card
cme_entity: sensor.astronomy_space_suite_coronal_mass_ejections
flare_entity: sensor.astronomy_space_suite_solar_flares
storm_entity: sensor.astronomy_space_suite_geomagnetic_storms
kp_entity: sensor.astronomy_space_suite_planetary_kp_index
forecast_entity: sensor.astronomy_space_suite_space_weather_forecast
observing_entity: sensor.astronomy_space_suite_observing_score
sdo_entity: camera.astronomy_space_suite_sdo_sun
soho_entity: camera.astronomy_space_suite_soho_sun
```

### ASS Solar System Card

Explore the Sun and all eight planets in a calculated, interactive orrery.
Toggle planets and orbit lines, and zoom to inspect the inner system.
Displayed AU distances remain calculated values even when orbit spacing is
compressed.

Yes, Uranus is included. Let's all try to be grown-ups about it.

![Live solar-system orrery on the author's Home Assistant](docs/images/live-solar-system.webp)

```yaml
type: custom:solar-system-card
title: Solar System
show_jupiter: true
show_saturn: true
show_uranus: true
show_neptune: true
show_orbits: true
```

All eight planets are supported. Enable Jupiter, Saturn, Uranus and Neptune in
the visual editor or YAML; these remain off by default to preserve existing
inner-system cards. When Uranus or Neptune is shown, orbital radii use
square-root compression so the inner planets remain readable. The card labels
this **not to scale**; AU values remain actual calculated heliocentric distances.

### ASS Rocket Launch Card

Follow the next five launch missions with countdowns, providers, pads and
available weather/media links. Choose how many missions to show and whether
to include countdowns, weather and tags. Pick a launch sensor in the editor;
numbered sensors in the same series are shown together. Unannounced times stay TBD.

If launch data is unavailable, check the Home Assistant logs for
`RocketLaunch.Live`. If sensors are missing, choose a launch sensor in the
editor or check the legacy `entity_prefix` in YAML.
Both the standard launch payload and the observed `response`-wrapped payload
are supported; malformed launch data is reported in the logs.

```yaml
type: custom:rocket-launch-card
launch_entity: sensor.astronomy_space_suite_rocket_launch_1
max_launches: 5
show_countdown: true
```

### ASS ISS Tracker Card

**Upgraded in 2.0.** Track the ISS on Home Assistant's native map, keep its
history trail, or switch to selected spacecraft such as Hubble and Tiangong.
The north-up pass plot shows where to look; the predicted ground path shows
where the spacecraft is headed. Neither guarantees naked-eye visibility.

In the editor, choose **Selected satellites**, pick an available satellite,
then press **Add**. Remove a selection with its close button. The primary ISS
entity counts toward the eight-spacecraft limit. Toggle **Show next pass**
and **Show predicted ground path** separately from the map and history trail.

![Live ISS pass and predicted ground path on the author's Home Assistant](docs/images/live-satellites.webp)

![Satellite dropdown, Add button and removable selections in the live editor](docs/images/live-satellite-editor.webp)

```yaml
type: custom:iss-tracker-card
entity: sensor.astronomy_space_suite_iss_position
show_map: true
show_trail: true
show_next_pass: true
show_ground_track: true
trail_hours: 6
map_zoom: 0
show_stream_button: true
glass_mode: false
```

The map uses Home Assistant's native map renderer and keeps the last known
position visible during a temporary upstream outage. Existing storage-mode
dashboards keep their saved settings; enable `show_trail` on the live card (or
import the bundled dashboard template) to display the history trail.

### ASS Earth Observation Card

Switch between full-disc Earth images from EPIC, GOES, Himawari and Meteosat,
or the Sun from SDO and SOHO. Choose a starting view and which sources to
include. Images retain their original proportions; cached frames keep a
temporary source outage from blanking the card.

```yaml
type: custom:earth-observation-card
default_view: goes18 # epic, goes, goes18, himawari, meteosat, sdo, or soho
epic_entity: camera.astronomy_space_suite_epic_earth
goes_entity: camera.astronomy_space_suite_goes_16_earth
goes18_entity: camera.astronomy_space_suite_goes_18_earth
himawari_entity: camera.astronomy_space_suite_himawari_8_earth
meteosat_entity: camera.astronomy_space_suite_meteosat_12_earth
sdo_entity: camera.astronomy_space_suite_sdo_sun
soho_entity: camera.astronomy_space_suite_soho_sun
```

### ASS Night Sky Highlights 2 Card

Use this compact tile grid for a quick look at visible planets, the best
deep-sky target, asteroid flybys, the ISS and solar activity. It discovers
the suite's entities automatically. This existing card is separate from the
upgraded event-focused Night Sky Highlights card.

```yaml
type: custom:night-sky-highlights-2-card
title: Night Sky Highlights 2
```
No entity configuration needed — auto-detects all Astronomy Space Suite sensors.

### ASS Deep Sky Tonight Table

Compare visible galaxies, nebulae and star clusters. Sort by viewing score,
brightness or altitude, set a magnitude limit, and hide the magnitude column
when you want a simpler list. Targets come from your configured deep-sky
catalogue.

```yaml
type: custom:dso-tonight-table-card
title: Deep Sky Tonight
entity: sensor.nasa_astronomy_deepsky_best_tonight
show_magnitude: true
sort_by: score # score, magnitude, or altitude
max_magnitude: 10 # optional
glass_mode: false
```

### Optional Glass Appearance

The current card appearance remains the default. Set `glass_mode: true` on any
Astronomy Space Suite custom card to opt in per card. Glass mode makes the card
and embedded native-map surfaces transparent while applying backdrop blur;
`glass_mode: false` retains Home Assistant's normal solid card surface. Themes
can customize the global glass treatment with `--astronomy-card-background`,
`--astronomy-card-backdrop-filter`, `--astronomy-card-border`, and
`--astronomy-card-box-shadow`.

### ASS Sky Map (Polar Projection)

See compass direction and altitude together on a north-up sky map:
east is right, west is left, matching the optional house map. Object
labels stay readable when targets are close together. An optional dark or
satellite basemap can give the horizon plot local context.

```yaml
type: custom:dso-yard-map-card
title: Sky Map
show_house_map: true
map_style: satellite # dark (default) or satellite
map_latitude: 52.37 # optional; blank uses Home Assistant's location
map_longitude: 4.89 # optional; blank uses Home Assistant's location
map_zoom: 18 # 14-20
```

The map overlay is optional and remains disabled by default. Existing
configurations continue to use the keyless CARTO dark basemap. Set
`map_style: satellite` to use keyless Esri World Imagery; the card displays the
required provider attribution directly on every enabled map overlay. Latitude,
longitude, and zoom values are clamped to valid Web Mercator tile limits, and
no API key is exposed or required.

### ASS Horizon Panorama

Scan the full horizon from north through east, south and west. This 360°
strip places visible targets by direction and altitude, with labels moved
apart when they would overlap. It uses the same local targets as the other
deep-sky views.

```yaml
type: custom:dso-panorama-card
title: Horizon Panorama
```

### ASS 3D Sky Dome

Drag to rotate the sky above your location and inspect planets and deep-sky
objects in context. The dome is an interactive view of calculated positions,
not a separate target catalogue.

```yaml
type: custom:dso-dome-card
title: 3D Sky Dome
```

### Comprehensive Dashboard Example

The bundled [`lovelace/astronomy-dashboard.yaml`](lovelace/astronomy-dashboard.yaml)
is a production-ready, separate YAML dashboard. Import it as a new dashboard;
it does not add global CSS, modify resources outside the integration's two
owned card bundles, or alter an existing user dashboard.

The example uses responsive Home Assistant sections and eight focused views:
Overview, Observing, Solar System, Space Weather, Near Earth, ISS and Earth,
Launches and NASA, and Entity Coverage. It includes every one of the 16 custom
cards, including the Sky Map and interactive 3D Sky Dome, and explicitly
surfaces the existing entities plus the new local summaries and selected
optional forecast/satellite entities:

| Platform | Entity count | Dashboard handling |
|----------|-------------:|--------------------|
| Core NASA/space sensors | 17 | Summary and topic views plus Entity Coverage |
| Cameras | 8 | APOD, Earth observation, and live Sun presentations |
| Ephemeris sensors | 123 | Observing, Solar System, and Entity Coverage |
| Deep-sky sensors | 121 | Dynamic sky cards plus explicit Entity Coverage |
| Update entities | 0 | The integration does not provide an update platform |

Ephemeris bodies and deep-sky objects are configurable. If one is disabled, its
standard entity row shows unavailable while the custom cards omit missing data,
so the dashboard remains valid. The Horizon card uses Home Assistant's built-in `sun.sun`. The Lunar card can
use `sensor.moon_phase` or the suite's illumination entity. All Astronomy Suite
entity IDs in the example come from this integration.

---

## 🏗️ Architecture

```
home-assistant-astronomy-suite/
├── custom_components/nasa_astronomy/
│   ├── __init__.py            # Auto-deploys cards, registers resources
│   ├── manifest.json          # HA integration manifest
│   ├── config_flow.py         # Config flow (API keys + Ephemeris + Deep-Sky)
│   ├── coordinator.py         # Concurrent data fetching (asyncio.gather)
│   ├── sensor.py              # 17+ sensor entities
│   ├── sensor_ephemeris.py    # 120+ local ephemeris sensors
│   ├── sensor_deepsky.py      # 121 deep-sky object sensors
│   ├── camera.py              # 8 camera entities
│   ├── const.py               # URLs and constants
│   ├── strings.json           # UI strings
│   ├── astronomy-cards.js     # Main card bundle (auto-deployed to www/)
│   ├── deepsky-cards.js       # Deep-sky card bundle (auto-deployed to www/)
│   ├── world-map.png          # ISS tracker base map
│   ├── providers/             # Astronomy, weather, NOAA and satellite data
│   └── translations/en.json   # English translations
├── www/community/astronomy-cards/
│   ├── astronomy-cards.js     # Card source (development copy)
│   └── deepsky-cards.js       # Deep-sky cards source (development copy)
├── lovelace/
│   └── astronomy-dashboard.yaml  # Example dashboard
├── hacs.json                  # HACS metadata
└── README.md
```

---

## 📡 Data Sources

| Source | URL | Auth | Update |
|--------|-----|------|--------|
| NASA APOD | science.nasa.gov/wp-json/wp/v2/apod-basic | None | 10 min |
| NASA NeoWs | api.nasa.gov/neo/rest/v1/feed | API key | 10 min |
| NASA DONKI | api.nasa.gov/DONKI/ | API key | 10 min |
| NASA EONET | eonet.gsfc.nasa.gov/api/v3 | None | 10 min |
| NASA EPIC | epic.gsfc.nasa.gov/api/natural | None | 10 min |
| RocketLaunch.Live | fdo.rocketlaunch.live | Optional | 10 min |
| ISS Position | api.wheretheiss.at + cached CelesTrak/SGP4 fallback | None | 10 min |
| NOAA SWPC KP | services.swpc.noaa.gov | None | 10 min |
| GOES-19/18 | cdn.star.nesdis.noaa.gov | None | Camera |
| Himawari-8 | himawari8.nict.go.jp | None | Camera |
| Meteosat-12 GeoColour | view.eumetsat.int/geoserver/wms | None | 10 min |
| NASA SDO | sdo.gsfc.nasa.gov | None | Camera |
| ESA/NASA SOHO | soho.nascom.nasa.gov | None | Camera |
| Deep-Sky Objects | Local calculation (no API) | None | 5 min |
| Ephemeris | Local calculation (no API) | None | Configurable |

Sky positions are calculated locally. They are intended for observing plans,
not precision telescope control. Sun and planetary coordinates are expressed at the
equinox of date; lunar coordinates are already of date. Planetary visibility
requires the object above the horizon and the Sun below -12 degrees. Windows
are UTC clock times; an end earlier than the start means the window crosses
midnight. If there are two separate overlaps, the longest is reported.

Meteosat-12 keeps serving the last successfully downloaded image when EUMETSAT
is unreachable or returns an invalid response, and retries every ten minutes.
Refresh failures are logged at debug level while a cached image is available;
warnings are emitted only when no image has been cached yet. The image cache
is in memory and does not survive an integration reload or Home Assistant restart.

ISS positions use the HTTPS Where The ISS At endpoint first. The integration
also refreshes CelesTrak orbital elements no more than once every two hours and
can propagate the ISS position locally with SGP4 when the primary service is
unavailable. Open Notify remains only as a final compatibility fallback, and
the last valid position is retained briefly with `stale: true` if every
provider fails.

---

## 🔑 API Keys

| Key | Required | Where to get it |
|-----|----------|----------------|
| NASA API Key | ✅ Yes | [api.nasa.gov](https://api.nasa.gov/) — free, instant |
| RocketLaunch.Live | ❌ Optional | [rocketlaunch.live](https://www.rocketlaunch.live/) — free tier works without key |

---

## 📋 Required Home Assistant Integrations

These built-in integrations add context to the example dashboard:

| Integration | Purpose | Link |
|-------------|---------|------|
| **Sun** | Sun position for horizon card | [Sun integration](https://www.home-assistant.io/integrations/sun/) |
| **Moon** | Optional phase source; suite lunar intelligence works without it | [Moon integration](https://www.home-assistant.io/integrations/moon/) |
| **Season** | Season sensor for dashboard context | [Season integration](https://www.home-assistant.io/integrations/season/) |

Optional but recommended:
| Integration | Purpose | Link |
|-------------|---------|------|
| **Aurora** | Aurora KP forecast (supplements NOAA KP sensor) | [Aurora integration](https://www.home-assistant.io/integrations/aurora/) |

These are standard HA integrations — just enable them in Settings → Devices & Services if not already active.

---

## Eclipses on Night Sky Highlights

`night-sky-highlights-card` shows upcoming solar and lunar eclipses automatically.
No Home Assistant automations or extra API keys are needed. With ephemeris enabled,
the integration uses [Astronomy Engine](https://github.com/cosinekitty/astronomy)
to calculate events for your Home Assistant latitude, longitude and elevation
(or your ephemeris location overrides).

The search looks **18 calendar months ahead**, returning up to **three locally
visible events per type**. Predictions are cached until the next UTC day or an
event's local visibility ends. Events wholly below the geometric horizon are
excluded, including lunar eclipses; weather, terrain and atmospheric refraction
are not considered. An event can be partly visible even if its peak is below the
horizon, which the card explicitly labels.

The card uses schematic eclipse illustrations, coverage badges and compact
peak/duration labels. Expand **Details** for the above-horizon interval and
total/annular phase times. Illustrations are not exact sky geometry.
Lunar durations include the penumbral phases; penumbral eclipses
have 0% *umbral* obscuration but still produce subtle shading. Times are displayed
in your Home Assistant time zone. **Use certified eclipse glasses or proper solar
filters when observing the Sun.**

Two sensors provide counts and an `events` attribute with UTC timestamps and
location/search metadata:

- `sensor.nasa_astronomy_ephemeris_eclipses_solar`
- `sensor.nasa_astronomy_ephemeris_eclipses_lunar`

A count of zero means no locally visible events in the search window, not a
calculation failure. Eclipse display is enabled by default and can be hidden
using the visual editor or YAML:

```yaml
type: custom:night-sky-highlights-card
show_eclipses: true
```

After updating the integration, restart Home Assistant to register the new
sensors and refresh your browser to load the updated card. The separate
`night-sky-highlights-2-card` is unchanged.

---

## 🐛 Troubleshooting

**Cards not showing in picker?** → Hard refresh browser (Ctrl+Shift+R). Check DevTools console for JS errors. Verify resources at Settings → Dashboards → ⋮ → Resources.

**Slow dashboard or card picker?** → ASS cards use description-only tiles in the
card picker, avoiding simultaneous camera downloads, map setup, and sky rendering
for every card. Selecting a card still opens its normal live editing preview.
Dashboard cards skip redraws when only unrelated entities change; deep-sky views
share entity discovery, and editors avoid duplicate updates and echoed-config
rebuilds. Actual image download times still depend on the upstream provider.

To reproduce the local rendering speed test, serve the repository root with
Python (including the `.mjs` MIME mapping needed on Windows):

```shell
python -c "import http.server; http.server.SimpleHTTPRequestHandler.extensions_map['.mjs']='text/javascript'; http.server.ThreadingHTTPServer(('127.0.0.1',18437),http.server.SimpleHTTPRequestHandler).serve_forever()"
```

Open `http://127.0.0.1:18437/tests/card-performance.html` and select **Run
benchmark**. It covers all 16 cards and editors with 10,000 unrelated entities
and 100 deep-sky objects, measuring initial render, unrelated updates, editor
config echoes, and picker preview work. This synthetic browser test does not
include Home Assistant's frontend, real entity-picker costs, or network loading.
An optional `bundleRoot` query parameter can point to locally served older
bundles for comparison.

**"Custom element doesn't exist"?** → Go to Settings → Dashboards → ⋮ → Resources and verify both are listed:
- `/local/community/astronomy-cards/astronomy-cards.js` (module)
- `/local/community/astronomy-cards/deepsky-cards.js` (module)

**Integration not loading?** Check the Home Assistant logs for the failing
service or setup step. A temporary source outage does not mean all features
are unavailable.

**Sensors unavailable?** Check that the feature is enabled in **Configure**.
If a source is temporarily offline, the integration retries at that feature's
normal interval and uses a valid cached result where available.

**Ephemeris sensors disappeared with an `import astronomy` error?** If the
traceback points into another custom integration (for example,
`solar_forecast_ml/astronomy`), Python has resolved the shared package name to
that integration instead of Astronomy Engine. Update Astronomy Space Suite to
the latest version containing the isolated Astronomy Engine loader and restart
Home Assistant. This loader uses the declared `astronomy-engine` dependency
without changing the other integration's imports.

**Deep-sky sensors unavailable?** → Reconfigure the integration (Settings → Devices & Services → Astronomy Space Suite → Configure) and ensure "Deep-Sky Objects" is enabled.

---

## 📜 License

MIT

---

## Release history

See [CHANGELOG.md](CHANGELOG.md) for the complete release history.
