# Production image for CMS API server
# Railway: set Root Directory to "Server"
FROM node:20-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production

# Install Python and venv for model.py (embedding encryption)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    python3-pip \
    python-is-python3 \
    && rm -rf /var/lib/apt/lists/*

# Create venv and install Python deps (numpy, ntplib) so they are always on the path
COPY requirements.txt ./
RUN python3 -m venv /app/venv && /app/venv/bin/pip install --no-cache-dir -r requirements.txt
ENV PYTHON_PATH=/app/venv/bin/python3

# Install Node dependencies
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

# App source
COPY . .

# Run as non-root (node user exists in official image)
RUN chown -R node:node /app
USER node

EXPOSE 4000

# Railway uses startCommand from railway.toml; this is the default for local docker run
CMD ["node", "src/index.js"]
