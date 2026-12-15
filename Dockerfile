# ---- Stage 1: build the React frontend ----
FROM node:22-slim AS frontend-build
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: FastAPI app serving the compiled frontend ----
# Mirrors the repo layout (repo/backend/app, repo/frontend/dist) so
# backend/app/main.py's relative path to frontend/dist resolves the same
# way in Docker as it does in local development.
FROM python:3.14-slim AS backend

WORKDIR /app/backend
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY --from=frontend-build /src/frontend/dist /app/frontend/dist

ENV APP_ENV=production
EXPOSE 8000

# Render/Railway provide PORT; default to 8000 for local `docker run`.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
