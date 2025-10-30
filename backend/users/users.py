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
            .select("user_id, username, role, department, team, email")
            .execute()
        )

        if not response.data:
            return jsonify([]), 200

        users = response.data

        return jsonify(users), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/create_user", methods=["POST"])
def create_user():
    try:
        data = request.get_json()

        # Validate required fields
        required_fields = ["email", "username", "role", "department", "team"]
        for field in required_fields:
            if field not in data or not data[field]:
                return jsonify({"error": f"Missing required field: {field}"}), 400

        email = data["email"].strip()
        username = data["username"].strip()
        role = data["role"].strip()
        department = data["department"].strip()
        team = data["team"].strip()

        # Validate role
        valid_roles = ["Staff", "HR", "Manager"]
        if role not in valid_roles:
            return jsonify({"error": f"Invalid role. Must be one of {valid_roles}"}), 400

        # Validate email format (basic check)
        if "@" not in email:
            return jsonify({"error": "Invalid email format"}), 400

        # Check if email already exists in auth
        try:
            auth_users = supabase.auth.admin.list_users()
            if any(u.email == email for u in auth_users):
                return jsonify({"error": "Email already exists"}), 409
        except Exception as e:
            return jsonify({"error": f"Failed to check email: {str(e)}"}), 500

        # Check if username already exists in user_profiles
        existing_user = (
            supabase.table("user_profiles")
            .select("user_id")
            .eq("username", username)
            .execute()
        )
        if existing_user.data:
            return jsonify({"error": "Username already exists"}), 409

        # Use default temporary password
        temp_password = "spm123"

        # Create user in Supabase Auth
        try:
            auth_response = supabase.auth.admin.create_user({
                "email": email,
                "password": temp_password,
                "email_confirm": True,  # Auto-confirm email
            })
            user_id = auth_response.user.id
        except Exception as e:
            error_msg = str(e)
            if "already registered" in error_msg.lower():
                return jsonify({"error": "Email already registered"}), 409
            return jsonify({"error": f"Failed to create auth user: {error_msg}"}), 500

        # Insert into user_profiles table
        try:
            profile_response = (
                supabase.table("user_profiles")
                .insert({
                    "user_id": user_id,
                    "username": username,
                    "role": role,
                    "department": department,
                    "team": team,
                    "email": email,
                })
                .execute()
            )
        except Exception as e:
            # Rollback: Delete the auth user if profile creation fails
            try:
                supabase.auth.admin.delete_user(user_id)
            except:
                pass  # Log this separately if needed
            return jsonify({"error": f"Failed to create user profile: {str(e)}"}), 500

        return jsonify({
            "user_id": user_id,
            "email": email,
            "username": username,
            "temp_password": temp_password
    }), 201

    except Exception as e:
        return jsonify({"error": f"Unexpected error: {str(e)}"}), 500


if __name__ == "__main__":
    app.run(port=5710)  # pragma: no cover
