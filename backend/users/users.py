from flask import Flask, jsonify, request
from flask_cors import CORS
from supabase import create_client, Client
import os
from dotenv import load_dotenv

app = Flask(__name__)
CORS(app)
load_dotenv()
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

@app.route('/get_user/<user_id>', methods=['GET'])
def get_user(user_id):
    try:
        response = supabase.table("user_profiles").select(
            "username, role, department, team"
        ).eq("user_id", user_id).execute()

        if not response.data or len(response.data) == 0:
            return jsonify({"error": "User not found"}), 404

        return jsonify(response.data[0])
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(port=5710) 
