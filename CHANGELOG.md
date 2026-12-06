# Changelog

## Unreleased

- Rocket launches accept both direct and `response`-wrapped provider JSON.
  Invalid responses are logged without exposing credentials.
- The Rocket Launch editor uses an entity picker while preserving legacy
  prefix configurations. Missing sensors and unavailable data have distinct
  messages, and all five sensors trigger updates.
- Example dashboards use selectable launch entities and explicitly configure
  the solar forecast inputs.

## 2.0.2 - 2026-12-05

- Sky Map's east/west labels now match the plotted bearings and north-up
  house map. No planets were moved in the making of this fix.
- New Lunar cards use the suite's Moon data without requiring a separate
  Moon integration. Existing phase-entity selections still work.
- The Observation Planner fits the full forecast without sideways scrolling.
  Text stays the same size when the card grows.

- All card times follow Home Assistant's 12/24-hour clock preference, including
  system and language defaults. Timestamp displays also respect the profile's
  local or server time zone.
- Horizon times sit below the sky graphic, keeping the Sun's arc and horizon
  visible on narrow cards. The duplicate sunset chip is removed.

## 2.0.1 - 2026-11-28

- Deep-sky cards now share the suite's compact titles and circular icons.
- The 3D Sky Dome keeps hold of finger drags, ignores extra fingers and
  finishes cleanly after cancellation or a data update.
- Grey panels use the same wider inset in Night Sky Highlights and satellite
  forecasts as in the Observation Planner.
- New editor switches let you reuse existing cards as smaller modules:
  eclipse-only highlights, Moon timings, one sky tile, a solar forecast,
  an observing score or the next satellite pass.
- Existing layouts remain the default. No new integration or card family.
- Previewed in the author's Home Assistant before release.

## 2.0.0 - 2026-11-28

### New

- **Observation Planner card:** compare stargazing, deep-sky viewing and imaging
  conditions across 48 hours. See darkness, clouds, Moon interference, clear
  windows and the best local targets together.
- **Optional forecast and event sensors:** build automations around observing
  score/status, viewing windows, upcoming events and space-weather outlooks.
- **Selected satellites:** add up to eight spacecraft, including the existing
  ISS, using cached orbital data and local pass calculations.

### Upgraded cards

- **Night Sky Highlights:** browse showers, seasons, oppositions, elongations
  and close full Moons. Existing local eclipse calculations are reused.
- **Lunar:** exact phase times, Moon age/distance/apparent size, nearest/farthest
  points and a 24-hour altitude curve with the next rise/transit/set.
- **Solar Activity:** NOAA Kp forecasts, flare/radiation probabilities, storm
  scales, local aurora guidance and monthly sunspot/radio-flux trends.
- **ISS Tracker:** switch spacecraft, preview the next pass and predicted
  ground path, and toggle those panels independently. The editor now has an
  entity dropdown, an Add button and removable selections.

### Easier setup and dependable data

- The README explains all 16 cards, clearly marks new/upgraded cards and uses
  screenshots from the author's live Home Assistant.
- Forecasts are optional. Failed requests retain validated cached data where
  available; missing data never becomes an optimistic viewing score.
- New forecast and lunar times respect Home Assistant's time zone and
  12/24-hour setting.
- Existing entity IDs, card names, map/history behaviour and saved dashboards
  remain compatible. Comma-separated satellite card YAML is still accepted.
- Update through HACS, restart Home Assistant and refresh your browser.

## 1.19.1

- Fix missing Uranus and Neptune in the solar-system orrery, including their
  visual-editor toggles and existing YAML options.
- Compress orbital spacing when either outer planet is displayed, keeping
  inner planets readable while preserving calculated AU distances.

## 1.19.0

- Add locally calculated solar and lunar eclipse sensors using Astronomy Engine,
  with an 18-month search window and local horizon visibility filtering.
- Add schematic eclipse graphics, coverage badges and compact timings to
  Night Sky Highlights, with expandable details and a visual-editor toggle.
- Cache eclipse predictions daily and after an event ends; no automations or
  additional API keys are required.

## 1.18.1

- Correct lunar perturbation signs, planetary orbital inclination and node
  rotations, and Sun/planet coordinates to the equinox of date.
- Calculate lunar illumination from the actual Moon-Sun separation and use
  consistent solar coordinates for the equation of time.
- Fix planetary visibility windows across midnight UTC, including
  circumpolar objects and polar daylight/darkness.
- Label the NEO feed's current UTC calendar-day range and approach times;
  explain NASA's potentially hazardous classification and list selection.
- Add NEO sorting options (closest, soonest, largest, fastest), align
  statistics with hazardous-only filtering, and improve narrow-card layouts.

## 1.18.0

- Replace unsupported `mdi:planet` and `mdi:galaxy` dashboard heading icons
  with `mdi:earth` and `mdi:star-four-points`.
- Keep Meteosat-12 refresh failures at debug level when a cached image can be
  served, while retaining warnings when no image is available.
- Include the exception type in Meteosat-12 network failure messages so
  timeouts no longer produce an empty error description.

## 1.17.0

- Fixed the Himawari-8/9 camera by resolving NICT's latest image timestamp
  dynamically and downloading the current full-disk PNG.
- Added PNG validation, ten-minute refresh, concurrent-download coalescing, and
  last-success fallback for the Himawari camera.

## 1.16.0

- Added the `camera.astronomy_space_suite_meteosat_12_earth` EUMETSAT
  Meteosat-12 Europe/Africa GeoColour RGB full-disc feed.
- Added asynchronous ten-minute refresh, PNG validation, concurrent-download
  coalescing, and last-success fallback for the Meteosat camera.
- Added optional `meteosat_entity` support to the Earth Observation card,
  including its editor, defaults, tab, attribution, and uncropped square view.
- Added Meteosat coverage to the comprehensive bundled dashboard and release
  regression suites.
