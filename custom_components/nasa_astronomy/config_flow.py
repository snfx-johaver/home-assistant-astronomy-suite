"""Config flow for Astronomy Space Suite."""
from __future__ import annotations

from datetime import datetime
from importlib import import_module
from typing import Any

import aiohttp
import voluptuous as vol

from homeassistant.config_entries import ConfigFlow, OptionsFlow, ConfigEntry
from homeassistant.const import CONF_API_KEY
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import DOMAIN, CONF_ROCKET_API_KEY, NEOWS_URL

ALL_BODIES = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune"]


def _ephemeris_schema(current: dict, hass) -> vol.Schema:
    """Build the ephemeris configuration schema."""
    bodies = current.get("bodies", {})
    return vol.Schema(
        {
            vol.Optional("enabled", default=current.get("enabled", True)): bool,
            vol.Optional("latitude", default=current.get("latitude", hass.config.latitude)): vol.Coerce(float),
            vol.Optional("longitude", default=current.get("longitude", hass.config.longitude)): vol.Coerce(float),
            vol.Optional("elevation", default=current.get("elevation", hass.config.elevation or 0)): vol.Coerce(float),
            vol.Optional("update_interval", default=current.get("update_interval", 3600)): vol.All(int, vol.Range(min=300, max=86400)),
            vol.Optional("body_sun", default=bodies.get("sun", True)): bool,
            vol.Optional("body_moon", default=bodies.get("moon", True)): bool,
            vol.Optional("body_mercury", default=bodies.get("mercury", True)): bool,
            vol.Optional("body_venus", default=bodies.get("venus", True)): bool,
            vol.Optional("body_mars", default=bodies.get("mars", True)): bool,
            vol.Optional("body_jupiter", default=bodies.get("jupiter", True)): bool,
            vol.Optional("body_saturn", default=bodies.get("saturn", True)): bool,
            vol.Optional("body_uranus", default=bodies.get("uranus", True)): bool,
            vol.Optional("body_neptune", default=bodies.get("neptune", True)): bool,
        }
    )


def _parse_ephemeris_input(user_input: dict, hass) -> dict:
    """Parse ephemeris form input into config structure."""
    return {
        "enabled": user_input.get("enabled", True),
        "latitude": user_input.get("latitude", hass.config.latitude),
        "longitude": user_input.get("longitude", hass.config.longitude),
        "elevation": user_input.get("elevation", 0),
        "update_interval": user_input.get("update_interval", 3600),
        "bodies": {b: user_input.get(f"body_{b}", True) for b in ALL_BODIES},
    }


def _deepsky_schema(current: dict) -> vol.Schema:
    """Build the deep-sky configuration schema."""
    return vol.Schema(
        {
            vol.Optional("enabled", default=current.get("enabled", True)): bool,
            vol.Optional("min_altitude", default=current.get("min_altitude", 15)): vol.All(int, vol.Range(min=0, max=60)),
            vol.Optional("max_objects", default=current.get("max_objects", 30)): vol.All(int, vol.Range(min=5, max=30)),
        }
    )


def _parse_deepsky_input(user_input: dict) -> dict:
    """Parse deep-sky form input into config structure."""
    return {
        "enabled": user_input.get("enabled", True),
        "min_altitude": user_input.get("min_altitude", 15),
        "max_objects": user_input.get("max_objects", 30),
    }


class NasaAstronomyConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for Astronomy Space Suite."""

    VERSION = 2

    def __init__(self) -> None:
        self._data: dict[str, Any] = {}

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Get the options flow for this handler."""
        return AstronomyOptionsFlow(config_entry)

    async def async_step_user(self, user_input: dict[str, Any] | None = None):
        """Step 1: API Keys."""
        errors: dict[str, str] = {}

        if user_input is not None:
            nasa_key = user_input[CONF_API_KEY].strip()
            rocket_key = user_input.get(CONF_ROCKET_API_KEY, "").strip()

            await self.async_set_unique_id(nasa_key)
            self._abort_if_unique_id_configured()

            valid = await self._test_nasa_key(nasa_key)
            if valid is False:
                errors["base"] = "invalid_auth"
            else:
                self._data = {
                    CONF_API_KEY: nasa_key,
                    CONF_ROCKET_API_KEY: rocket_key,
                }
                return await self.async_step_ephemeris()

        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_API_KEY): str,
                    vol.Optional(CONF_ROCKET_API_KEY, default=""): str,
                }
            ),
            errors=errors,
            description_placeholders={
                "nasa_url": "https://api.nasa.gov/",
                "rocket_url": "https://rocketlaunch.live/",
            },
        )

    async def async_step_ephemeris(self, user_input: dict[str, Any] | None = None):
        """Step 2: Ephemeris configuration."""
        if user_input is not None:
            ephemeris_config = _parse_ephemeris_input(user_input, self.hass)
            self._data["_ephemeris"] = ephemeris_config
            return await self.async_step_deepsky()

        schema = _ephemeris_schema({}, self.hass)
        return self.async_show_form(step_id="ephemeris", data_schema=schema)

    async def async_step_deepsky(self, user_input: dict[str, Any] | None = None):
        """Step 3: Deep-sky configuration."""
        if user_input is not None:
            deepsky_config = _parse_deepsky_input(user_input)
            ephemeris_config = self._data.pop("_ephemeris", {})
            return self.async_create_entry(
                title="Astronomy Space Suite",
                data=self._data,
                options={"ephemeris": ephemeris_config, "deepsky": deepsky_config},
            )

        schema = _deepsky_schema({})
        return self.async_show_form(step_id="deepsky", data_schema=schema)

    async def _test_nasa_key(self, api_key: str) -> bool | None:
        """Test if the NASA API key is valid."""
        session = async_get_clientsession(self.hass)
        timeout = aiohttp.ClientTimeout(total=10)
        today = datetime.now().strftime("%Y-%m-%d")
        try:
            async with session.get(
                NEOWS_URL,
                params={
                    "api_key": api_key,
                    "start_date": today,
                    "end_date": today,
                },
                timeout=timeout,
            ) as resp:
                if resp.status == 200:
                    return True
                if resp.status in (401, 403):
                    return False
                return None
        except Exception:
            return None


class AstronomyOptionsFlow(OptionsFlow):
    """Handle options for Astronomy Space Suite."""

    def __init__(self, config_entry: ConfigEntry) -> None:
        self._config_entry = config_entry

    async def async_step_init(self, user_input: dict[str, Any] | None = None):
        """Show the main options menu."""
        return self.async_show_menu(
            step_id="init",
            menu_options=["api_keys", "ephemeris", "deepsky", "observing", "celestial_events", "space_weather_forecast", "satellites"],
        )

    async def async_step_api_keys(self, user_input: dict[str, Any] | None = None):
        """Configure API keys."""
        if user_input is not None:
            nasa_key = user_input.get(CONF_API_KEY, "").strip()
            rocket_key = user_input.get(CONF_ROCKET_API_KEY, "").strip()
            # Update the config entry data
            self.hass.config_entries.async_update_entry(
                self._config_entry,
                data={
                    **self._config_entry.data,
                    CONF_API_KEY: nasa_key,
                    CONF_ROCKET_API_KEY: rocket_key,
                },
            )
            return self.async_create_entry(title="", data=self._config_entry.options)

        current_nasa = self._config_entry.data.get(CONF_API_KEY, "")
        current_rocket = self._config_entry.data.get(CONF_ROCKET_API_KEY, "")
        schema = vol.Schema(
            {
                vol.Required(CONF_API_KEY, default=current_nasa): str,
                vol.Optional(CONF_ROCKET_API_KEY, default=current_rocket): str,
            }
        )
        return self.async_show_form(step_id="api_keys", data_schema=schema)

    async def async_step_ephemeris(self, user_input: dict[str, Any] | None = None):
        """Configure ephemeris provider."""
        current = self._config_entry.options.get("ephemeris", {})

        if user_input is not None:
            ephemeris_config = _parse_ephemeris_input(user_input, self.hass)
            new_options = {**self._config_entry.options, "ephemeris": ephemeris_config}
            return self.async_create_entry(title="", data=new_options)

        schema = _ephemeris_schema(current, self.hass)
        return self.async_show_form(step_id="ephemeris", data_schema=schema)

    async def async_step_deepsky(self, user_input: dict[str, Any] | None = None):
        """Configure deep-sky objects."""
        current = self._config_entry.options.get("deepsky", {})

        if user_input is not None:
            deepsky_config = _parse_deepsky_input(user_input)
            new_options = {**self._config_entry.options, "deepsky": deepsky_config}
            return self.async_create_entry(title="", data=new_options)

        schema = _deepsky_schema(current)
        return self.async_show_form(step_id="deepsky", data_schema=schema)

    async def _feature(self, section, user_input, default=False):
        if user_input is not None:
            return self.async_create_entry(title="", data={**self._config_entry.options, section: {"enabled": user_input["enabled"]}})
        current = self._config_entry.options.get(section, {})
        return self.async_show_form(step_id=section, data_schema=vol.Schema({
            vol.Optional("enabled", default=current.get("enabled", default)): bool,
        }))

    async def async_step_observing(self, user_input=None):
        return await self._feature("observing", user_input)

    async def async_step_celestial_events(self, user_input=None):
        return await self._feature("celestial_events", user_input, True)

    async def async_step_space_weather_forecast(self, user_input=None):
        return await self._feature("space_weather_forecast", user_input)

    async def async_step_satellites(self, user_input=None):
        current = self._config_entry.options.get("satellites", {})
        errors = {}
        if user_input is not None:
            await self.hass.async_add_executor_job(import_module, ".astronomy_engine", __package__)
            from .satellites import selected_ids

            try:
                ids = selected_ids([value.strip() for value in user_input["norad_ids"].split(",") if value.strip()])
                return self.async_create_entry(title="", data={
                    **self._config_entry.options, "satellites": {"enabled": user_input["enabled"], "norad_ids": ids},
                })
            except (ValueError, TypeError, OverflowError):
                errors["base"] = "invalid_satellites"
        return self.async_show_form(step_id="satellites", errors=errors, data_schema=vol.Schema({
            vol.Optional("enabled", default=current.get("enabled", False)): bool,
            vol.Optional("norad_ids", default=",".join(str(value) for value in current.get("norad_ids", [25544]))): str,
        }))
