import os

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from supabase import Client, create_client


app = Flask(__name__)
CORS(app)
load_dotenv()
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


@app.route("/get_users", methods=["GET"])
def get_users():
    try:
        current_user_role = request.args.get("currentUserRole", "").strip()
        current_user_id = request.args.get("currentUserId", "").strip()

        response = (
            supabase.table("user_profiles")
            .select("user_id, username, role, department, team, email")
            .execute()
        )

        if not response.data:
            return jsonify([]), 200

        users = response.data

        if current_user_role.lower() == "staff":
            users = [u for u in users if u.get("role", "").lower() == "staff"]

        if current_user_id:
            users = [u for u in users if u.get("user_id") != current_user_id]

        return jsonify(users), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/get_user/<user_id>", methods=["GET"])
def get_user(user_id):
    try:
        response = (
            supabase.table("user_profiles")
            .select("username, role, department, team,email")
            .eq("user_id", user_id)
            .execute()
        )

        if not response.data or len(response.data) == 0:
            return jsonify({"error": "User not found"}), 404

        return jsonify(response.data[0])
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/get_all_users", methods=["GET"])
def get_all_users():
    try:
        response = (
            supabase.table("user_profiles")
            .select("user_id, username, role, department, team")
            .execute()
        )

        if not response.data:
            return jsonify([]), 200

        users = response.data

        return jsonify(users), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(port=5710)
