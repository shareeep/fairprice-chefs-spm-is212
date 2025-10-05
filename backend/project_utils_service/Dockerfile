# Use a lightweight Python base image
FROM python:3.11-slim

# Set work directory inside container
WORKDIR /app

# Install OS dependencies (optional, for MongoDB drivers)
RUN apt-get update && apt-get install -y \
    gcc build-essential && \
    rm -rf /var/lib/apt/lists/*

# Copy requirements and install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application code
COPY . .

# Expose the port the Flask app runs on
EXPOSE 5769

# Run the app
CMD ["python", "project_utils.py"]
