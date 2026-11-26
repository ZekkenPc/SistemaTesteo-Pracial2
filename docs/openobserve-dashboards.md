# Dashboards y alertas en OpenObserve (RF-05 y RF-06)

Entra a `http://IP_EC2:5080`, ve a **Dashboards → Add dashboard** y crea los paneles con el editor SQL
(botón "Custom SQL"). Los nombres de los streams de métricas pueden variar un poco según la versión de
OpenObserve: confírmalos en **Streams → Metrics** y ajusta las consultas si hace falta.

## Dashboard "Infraestructura EC2" (stream tipo *Metrics*)

| Panel | Stream | Consulta de ejemplo |
|---|---|---|
| CPU (%) | `system_cpu_utilization` | `SELECT histogram(_timestamp) AS t, avg(value)*100 AS cpu FROM "system_cpu_utilization" WHERE state != 'idle' GROUP BY t ORDER BY t` |
| RAM (%) | `system_memory_utilization` | `SELECT histogram(_timestamp) AS t, avg(value)*100 AS ram FROM "system_memory_utilization" WHERE state = 'used' GROUP BY t ORDER BY t` |
| Ancho de banda (bytes/s) | `system_network_bandwidth` | `SELECT histogram(_timestamp) AS t, direction, avg(value) AS bytes_s FROM "system_network_bandwidth" GROUP BY t, direction ORDER BY t` |
| Temperatura (°C) | `system_temperature` | `SELECT histogram(_timestamp) AS t, sensor, avg(value) AS celsius FROM "system_temperature" GROUP BY t, sensor ORDER BY t` |
| Sensores disponibles | `system_temperature_sensors_available` | `SELECT histogram(_timestamp) AS t, avg(value) AS disponible FROM "system_temperature_sensors_available" GROUP BY t ORDER BY t` |

**Sobre la temperatura:** las instancias EC2 son máquinas virtuales y normalmente no exponen sensores
térmicos (`/sys/class/thermal` y `/sys/class/hwmon` vacíos). Si no hay sensores, el panel de temperatura
quedará sin datos y el panel "Sensores disponibles" mostrará 0: eso es la evidencia para el reporte.
En una máquina con sensores (por ejemplo una laptop con Linux) el mismo contenedor sí emite datos.

## Dashboard "Aplicación"

| Panel | Stream | Consulta de ejemplo |
|---|---|---|
| Peticiones por endpoint | `app_http_requests` | `SELECT histogram(_timestamp) AS t, route, max(value) AS total FROM "app_http_requests" GROUP BY t, route ORDER BY t` |
| Errores HTTP (>=400) | `app_http_requests` | `SELECT histogram(_timestamp) AS t, route, status_code, max(value) AS total FROM "app_http_requests" WHERE status_code >= 400 GROUP BY t, route, status_code ORDER BY t` |
| Latencia por endpoint | `app_http_duration_sum` / `app_http_duration_count` | Promedio = sum / count por `route` (los histogramas se guardan con esos sufijos) |
| Logs de la API | stream *Logs* `default` | `SELECT _timestamp, severity, body FROM "default" WHERE service_name = 'users-api' ORDER BY _timestamp DESC` |
| Trazas | menú **Traces** | Filtra por `service_name = users-api` |

## Dashboard "CI/CD" (stream tipo *Logs*: `ci_cd_events`)

| Panel | Consulta |
|---|---|
| Últimas ejecuciones | `SELECT _timestamp, event_type, status, branch, commit, actor FROM "ci_cd_events" ORDER BY _timestamp DESC LIMIT 20` |
| Éxitos vs fallos | `SELECT status, count(*) AS total FROM "ci_cd_events" GROUP BY status` |
| Despliegues | `SELECT _timestamp, status, commit, actor FROM "ci_cd_events" WHERE event_type = 'deployment' ORDER BY _timestamp DESC` |

## Alertas (RF-06), en **Alerts → Add alert**

1. **Pruebas fallidas:** stream `ci_cd_events` (logs), condición `status = 'failure'`, ventana de 5 minutos, umbral `>= 1`.
2. **CPU alta:** stream `system_cpu_utilization`, promedio > 0.8 durante 5 minutos.
3. **RAM alta:** stream `system_memory_utilization`, estado `used` > 0.85.
4. **Errores 5xx en la API:** stream `app_http_requests`, `status_code >= 500`, umbral `>= 1`.

Cada alerta necesita un *destination* (por ejemplo un webhook o correo) en **Alerts → Destinations**. Para la
demostración basta con crear la alerta y mostrarla configurada, y disparar una (por ejemplo, un commit con error).
