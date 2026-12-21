"""Astronomy Engine must not resolve to another integration's astronomy package."""
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path


class AstronomyImportTests(unittest.TestCase):
    def test_satellite_options_load_engine_off_event_loop(self):
        result = subprocess.run(
            [sys.executable, "-c", textwrap.dedent("""
                import asyncio
                import importlib.metadata
                import sys
                import threading
                from types import ModuleType, SimpleNamespace
                from unittest.mock import patch
                from harness import install_homeassistant_stubs, load_component_module

                install_homeassistant_stubs()
                config_entries = sys.modules["homeassistant.config_entries"]
                class ConfigFlow:
                    def __init_subclass__(cls, **kwargs):
                        super().__init_subclass__()
                config_entries.ConfigFlow = ConfigFlow
                config_entries.OptionsFlow = type("OptionsFlow", (), {})
                voluptuous = ModuleType("voluptuous")
                voluptuous.Schema = object
                sys.modules["voluptuous"] = voluptuous
                flow_module = load_component_module("config_flow")
                flow = flow_module.AstronomyOptionsFlow(SimpleNamespace(options={}))
                flow.async_create_entry = lambda **kwargs: kwargs
                async def run():
                    main_thread = threading.get_ident()
                    lookup_threads = []
                    original = importlib.metadata.distribution
                    def distribution(name):
                        lookup_threads.append(threading.get_ident())
                        return original(name)
                    async def executor(func, *args):
                        return await asyncio.to_thread(func, *args)
                    flow.hass = SimpleNamespace(async_add_executor_job=executor)
                    with patch.object(importlib.metadata, "distribution", side_effect=distribution):
                        result = await flow.async_step_satellites({"enabled": True, "norad_ids": "25544"})
                    assert result["data"]["satellites"]["norad_ids"] == [25544]
                    assert lookup_threads, "No distribution lookup was observed"
                    assert all(thread != main_thread for thread in lookup_threads), lookup_threads
                asyncio.run(run())
            """)],
            cwd=Path(__file__).resolve().parent,
            capture_output=True,
            text=True,
            timeout=60,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_sensor_setup_loads_engine_off_event_loop(self):
        result = subprocess.run(
            [sys.executable, "-c", textwrap.dedent("""
                import asyncio
                import importlib.metadata
                import sys
                import threading
                from types import ModuleType, SimpleNamespace
                from unittest.mock import AsyncMock, Mock, patch
                from harness import load_component_module

                platform = load_component_module("sensor")
                entry = SimpleNamespace(entry_id="entry", data={}, options={
                    "ephemeris": {"enabled": True, "bodies": {"moon": True}},
                    "celestial_events": {"enabled": False},
                    "deepsky": {"enabled": False},
                })
                async def run():
                    main_thread = threading.get_ident()
                    lookup_threads = []
                    original = importlib.metadata.distribution
                    def distribution(name):
                        lookup_threads.append(threading.get_ident())
                        return original(name)
                    async def executor(func, *args):
                        return await asyncio.to_thread(func, *args)
                    hass = SimpleNamespace(
                        async_add_executor_job=executor,
                        data={"nasa_astronomy": {"entry": {"coordinator": SimpleNamespace(data={})}}},
                        config=SimpleNamespace(latitude=52.3, longitude=4.9, elevation=0),
                    )
                    foreign = ModuleType("astronomy")
                    sys.modules["astronomy"] = foreign
                    add_entities = Mock()
                    coordinator = sys.modules["homeassistant.helpers.update_coordinator"].DataUpdateCoordinator
                    with patch.object(importlib.metadata, "distribution", side_effect=distribution), \\
                         patch.object(coordinator, "async_refresh", new=AsyncMock(), create=True):
                        await platform.async_setup_entry(hass, entry, add_entities)
                    assert lookup_threads, "No distribution lookup was observed"
                    assert all(thread != main_thread for thread in lookup_threads), lookup_threads
                    assert sys.modules["astronomy"] is foreign
                    assert any(
                        getattr(entity, "_body", None) == "moon"
                        for call in add_entities.call_args_list for entity in call.args[0]
                    ), "Moon ephemeris sensors were not registered"
                asyncio.run(run())
            """)],
            cwd=Path(__file__).resolve().parent,
            capture_output=True,
            text=True,
            timeout=60,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_conflicting_package_on_path_or_already_imported(self):
        for cached in (False, True):
            with self.subTest(cached=cached), tempfile.TemporaryDirectory() as tmp:
                package = Path(tmp) / "astronomy"
                package.mkdir()
                (package / "__init__.py").write_text(
                    "raise RuntimeError('Conflicting astronomy package imported')\n",
                    encoding="utf-8",
                )
                result = subprocess.run(
                    [sys.executable, "-c", textwrap.dedent("""
                        import asyncio
                        import sys
                        from datetime import datetime, timezone
                        from types import ModuleType, SimpleNamespace
                        from unittest.mock import AsyncMock, Mock, patch
                        from harness import load_component_module

                        sys.path.insert(0, sys.argv[1])
                        foreign = ModuleType("astronomy")
                        cached = sys.argv[2] == "True"
                        if cached:
                            sys.modules["astronomy"] = foreign
                        original_path = sys.path[:]
                        observing = load_component_module("observing")
                        satellites = load_component_module("satellites")
                        eclipses = load_component_module("eclipses", subpackage="providers")
                        sky = load_component_module("sky_intelligence", subpackage="providers")
                        sensors = load_component_module("sensor_ephemeris")
                        load_component_module("sensor_intelligence")
                        provider = load_component_module("openastronomy_ephemeris", subpackage="providers")

                        engine = observing.astronomy
                        assert hasattr(engine, "Observer"), "Wrong astronomy package"
                        assert satellites.astronomy is engine
                        assert eclipses.astronomy is engine
                        assert sky.astronomy is engine
                        assert sensors.AstronomyError is engine.Error
                        at = datetime(2026, 11, 27, tzinfo=timezone.utc)
                        observer = engine.Observer(52.3, 4.9, 0)
                        assert -90 <= sky.horizon_at(observer, engine.Body.Sun, at)["altitude"] <= 90
                        moon = provider.OpenAstronomyEphemerisProvider(
                            52.3, 4.9, 0, enabled_bodies={"moon": True}
                        ).get_ephemeris("moon")
                        assert 0 <= moon["illumination_pct"] <= 100

                        platform = load_component_module("sensor")
                        entry = SimpleNamespace(entry_id="entry", data={}, options={
                            "ephemeris": {"enabled": True, "bodies": {"moon": True}},
                            "celestial_events": {"enabled": False},
                            "deepsky": {"enabled": False},
                        })
                        hass = SimpleNamespace(
                            async_add_executor_job=lambda func, *args: asyncio.to_thread(func, *args),
                            data={"nasa_astronomy": {"entry": {"coordinator": SimpleNamespace(data={})}}},
                            config=SimpleNamespace(latitude=52.3, longitude=4.9, elevation=0),
                        )
                        add_entities = Mock()
                        with patch.object(sensors.EphemerisCoordinator, "async_refresh", new=AsyncMock(), create=True):
                            asyncio.run(platform.async_setup_entry(hass, entry, add_entities))
                        registered = [entity for call in add_entities.call_args_list for entity in call.args[0]]
                        assert any(
                            isinstance(entity, sensors.EphemerisSensor) and entity._body == "moon"
                            for entity in registered
                        ), "Sensor platform did not register ephemeris sensors"
                        assert sys.path == original_path
                        assert sys.modules.get("astronomy") is (foreign if cached else None)
                    """), tmp, str(cached)],
                    cwd=Path(__file__).resolve().parent,
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
