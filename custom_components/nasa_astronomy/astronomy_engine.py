"""Load the declared Astronomy Engine dependency without its shared import name."""
from __future__ import annotations

import sys
from importlib.metadata import distribution
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from types import ModuleType


def _load_engine() -> ModuleType:
    # Other custom integrations can shadow both sys.path and sys.modules["astronomy"].
    path = distribution("astronomy-engine").locate_file(
        Path("astronomy") / "__init__.py"
    )
    name = f"{__name__}._engine"
    spec = spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load astronomy-engine from {path}")
    module = module_from_spec(spec)
    sys.modules[name] = module
    try:
        spec.loader.exec_module(module)
    except BaseException:
        del sys.modules[name]
        raise
    return module


astronomy = _load_engine()
