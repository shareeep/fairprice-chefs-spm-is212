import os
import logging
import sys
from datetime import datetime

from dotenv import find_dotenv, load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS

# Configure logging to work with Gunicorn
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(name)s: %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout)
    ]
)
logger = logging.getLogger(__name__)

# Local imports
# utils.db: init_db(app) sets up Mongo client and stores in app context
# routes.projects: projects_bp registers /api/projects endpoints
def create_app() -> Flask:
    # Load .env from nearest path (e.g., backend/.env) even if CWD differs
    load_dotenv(find_dotenv())

    app = Flask(__name__)
    app.config["JSON_SORT_KEYS"] = False
    
    # Configure Flask logger to use our logging setup
    app.logger.handlers = logger.handlers
    app.logger.setLevel(logging.INFO)
    
    logger.info("🚀 Starting Projects Service")

    # CORS (allow frontend dev)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # Init DB
    # (JWT auth is enforced per-route via decorators in auth_helper.py)
    from routes.projects import projects_bp  # type: ignore
    from utils.db import init_db  # type: ignore

    # Allow tests to provide their own mock DB without connecting to real Mongo
    testing_env = os.getenv("FLASK_TESTING", "false").lower() == "true"
    use_mock_db = os.getenv("USE_MOCK_DB", "0") == "1"
    is_testing = app.config.get("TESTING", False) or testing_env or use_mock_db

    if not is_testing:
        init_db(app)
    else:
        # Tests will assign app.mongo_db themselves
        app.mongo_db = None

    # Note: JWT auth is enforced per-route via decorators in auth_helper.py

    # Blueprints
    app.register_blueprint(projects_bp, url_prefix="/api/projects")

    # Health endpoint
    @app.get("/health")
    def health():
        return (
            jsonify(
                {
                    "status": "ok",
                    "service": "projects-api",
                    "time": datetime.utcnow().isoformat() + "Z",
                }
            ),
            200,
        )

    # Database connectivity health check
    @app.get("/health/db")
    def health_db():
        try:
            # Import here to avoid circulars at module import time
            from utils.db import get_db  # type: ignore

            db = get_db()
            # MongoDB ping command
            result = db.command("ping")
            return (
                jsonify(
                    {
                        "status": "ok",
                        "db": "connected",
                        "ping": result.get("ok", 0) == 1,
                        "time": datetime.utcnow().isoformat() + "Z",
                    }
                ),
                200,
            )
        except Exception as e:
            return (
                jsonify(
                    {
                        "status": "error",
                        "db": "unreachable",
                        "error": str(e),
                        "time": datetime.utcnow().isoformat() + "Z",
                    }
                ),
                500,
            )

    # Error handlers (consistent API error envelope)
    @app.errorhandler(400)
    def bad_request(e):
        return (
            jsonify({"error": {"code": "BAD_REQUEST", "message": str(e)}}),
            400,
        )

    @app.errorhandler(401)
    def unauthorized(e):
        return (
            jsonify(
                {
                    "error": {
                        "code": "UNAUTHORIZED",
                        "message": "Authentication required",
                    }
                }
            ),
            401,
        )

    @app.errorhandler(403)
    def forbidden(e):
        return (
            jsonify(
                {"error": {"code": "FORBIDDEN", "message": "Insufficient permissions"}}
            ),
            403,
        )

    @app.errorhandler(404)
    def not_found(e):
        return (
            jsonify({"error": {"code": "NOT_FOUND", "message": "Resource not found"}}),
            404,
        )

    @app.errorhandler(409)
    def conflict(e):
        return (
            jsonify({"error": {"code": "CONFLICT", "message": str(e)}}),
            409,
        )

    @app.errorhandler(500)
    def server_error(e):
        return (
            jsonify(
                {
                    "error": {
                        "code": "INTERNAL_SERVER_ERROR",
                        "message": "Unexpected error",
                    }
                }
            ),
            500,
        )

    return app


if __name__ == "__main__":
    # Local dev runner (Docker will use gunicorn)
    port = int(os.getenv("API_PORT", "5000"))
    app = create_app()
    app.run(host="0.0.0.0", port=port, debug=os.getenv("FLASK_DEBUG", "True") == "True")
