FROM python:3.11-slim

WORKDIR /app

# Install system dependencies and configure DNS (consistent with other services)
RUN apt-get update && apt-get install -y \
    gcc \
    curl \
    dnsutils \
    && rm -rf /var/lib/apt/lists/*

# Configure alternative DNS for better resolution
RUN echo "nameserver 8.8.8.8" > /etc/resolv.conf.backup \
    && echo "nameserver 1.1.1.1" >> /etc/resolv.conf.backup

# Copy requirements first for better caching
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create non-root user
RUN useradd --create-home --shell /bin/bash app \
    && chown -R app:app /app
USER app

# Expose the port the app runs on
EXPOSE 5704

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:5704/health || exit 1

# Run with gunicorn
CMD ["gunicorn", "--bind", "0.0.0.0:5704", "--workers", "1", "--threads", "2", "--timeout", "120", "reports:app"]