# Proyecto Parcial 2: CI/CD, pruebas automatizadas y observabilidad

Aplicación de **Login + CRUD de usuarios** (React + Express + PostgreSQL) con pruebas Playwright,
despliegue automático a AWS EC2 con GitHub Actions y observabilidad con OpenTelemetry + OpenObserve.

```
Navegador → Nginx (frontend, :80) → API Express → PostgreSQL
                                        │ OTLP
host (CPU/RAM/red) ─ hostmetrics ─▶ OTel Collector ─▶ OpenObserve (:5080)
host-extras (temperatura, ancho de banda) ─▶
GitHub Actions ─ eventos de pruebas y despliegue (HTTP/JSON) ─▶ OpenObserve
```

## Ejecutar en local
```bash
./scripts/make-env.sh          # crea .env y calcula OO_AUTH
docker compose up -d --build   # app en http://localhost, OpenObserve en http://localhost:5080
cd e2e && npm install && npx playwright install chromium && npx playwright test
```
Credenciales por defecto de la app: `admin@example.com` / `Admin123!` (se pueden cambiar en `.env`).

## Estructura
- `backend/` API (login JWT, CRUD de usuarios, instrumentación OpenTelemetry)
- `frontend/` interfaz React + Vite servida por Nginx
- `e2e/` pruebas Playwright (API e interfaz)
- `otel/` configuración del Collector y sidecar de temperatura y ancho de banda
- `.github/workflows/ci-cd.yml` pipeline
- `docs/openobserve-dashboards.md` consultas para dashboards y alertas
