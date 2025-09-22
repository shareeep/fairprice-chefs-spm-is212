"""
Compatibility launcher for Projects backend.

The Projects backend is organized under backend/projects.
This shim imports and runs the real app from projects.app so existing
commands like `python backend/app.py` or PYTHONPATH=./backend still work.
"""

import os

try:
    from projects.app import create_app  # type: ignore
except ModuleNotFoundError as e:
    raise SystemExit(
        "Unable to import projects.app. Ensure your PYTHONPATH includes the "
        "backend directory (e.g., set PYTHONPATH=%CD%\\backend on Windows CMD)."
    ) from e


if __name__ == "__main__":
    port = int(os.getenv("API_PORT", "5000"))
    app = create_app()
    app.run(host="0.0.0.0", port=port, debug=os.getenv("FLASK_DEBUG", "True") == "True")