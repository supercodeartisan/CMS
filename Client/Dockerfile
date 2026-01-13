# Build stage
FROM node:20-alpine AS builder

# API URL is baked into the bundle at build time (Vite). Set when building for production.
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
RUN npm run build

# Production stage: serve static files
FROM node:20-alpine

WORKDIR /app

RUN npm install -g serve@14

COPY --from=builder /app/dist ./dist

# Railway sets PORT at runtime
EXPOSE 3001

CMD ["sh", "-c", "serve -s dist -l ${PORT:-3001}"]
