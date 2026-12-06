"""Launch provider failures must be visible without leaking credentials."""

import asyncio
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
from harness import load_component_module  # noqa: E402

coordinator_module = load_component_module("coordinator")


class RocketProviderTests(unittest.IsolatedAsyncioTestCase):
    def coordinator(self, status=200, payload=None, error=None):
        coordinator = object.__new__(coordinator_module.NasaDataCoordinator)
        coordinator._rocket_api_key = "private-test-key"
        response = Mock(status=status)
        response.json = AsyncMock(return_value=payload, side_effect=error)
        context = Mock()
        context.__aenter__ = AsyncMock(return_value=response)
        context.__aexit__ = AsyncMock(return_value=False)
        coordinator._session = Mock()
        coordinator._session.get.return_value = context
        return coordinator

    async def test_valid_and_empty_results_are_preserved(self):
        for result in ([{"name": "Launch"}], []):
            for payload in ({"result": result}, {"response": {"result": result}}):
                with self.subTest(payload=payload):
                    coordinator = self.coordinator(payload=payload)
                    self.assertEqual(await coordinator._fetch_rocket_launches(), result)

    async def test_http_and_malformed_payloads_report_failure(self):
        for coordinator in (
            self.coordinator(status=429),
            self.coordinator(payload={"result": None}),
            self.coordinator(payload={"result": ["bad"]}),
            self.coordinator(payload={"response": {"result": ["bad"]}}),
            self.coordinator(payload={"response": {"result": None}}),
            self.coordinator(payload={"response": [{"name": "Launch"}]}),
            self.coordinator(payload={"result": None, "response": {"result": []}}),
            self.coordinator(error=ValueError("private-test-key")),
            self.coordinator(error=asyncio.TimeoutError()),
        ):
            with self.subTest(coordinator=coordinator):
                with self.assertLogs(coordinator_module._LOGGER, level="WARNING") as logs:
                    self.assertIsNone(await coordinator._fetch_rocket_launches())
                self.assertNotIn("private-test-key", " ".join(logs.output))
                self.assertIn("RocketLaunch.Live", " ".join(logs.output))

    async def test_invalid_response_logs_only_safe_shape_metadata(self):
        coordinator = self.coordinator(
            payload={
                "result": None, "valid_auth": False, "errors": ["private-test-key"],
                "message": "Too many requests: private-test-key",
                "private-test-key": "private-test-key",
            }
        )
        with self.assertLogs(coordinator_module._LOGGER, level="WARNING") as logs:
            self.assertIsNone(await coordinator._fetch_rocket_launches())
        message = " ".join(logs.output)
        self.assertIn("payload=dict, result=NoneType, valid_auth=False, errors_present=True", message)
        self.assertIn("known_fields=result,valid_auth,errors,message", message)
        self.assertIn("reason_categories=rate_limit", message)
        self.assertNotIn("private-test-key", message)
