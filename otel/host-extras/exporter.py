"""Envía por OTLP/HTTP (JSON) dos cosas que hostmetrics no entrega listas:
  - system.temperature (°C) por sensor, leyendo /sys. En EC2 normalmente no hay sensores.
  - system.network.bandwidth (bytes/s) por dirección, calculado desde /proc/net/dev.
Con network_mode: host, lee la red y los sensores del servidor, no del contenedor.
"""
import glob, json, os, socket, time, urllib.request

ENDPOINT = os.environ.get("OTLP_ENDPOINT", "http://localhost:4318/v1/metrics")
INTERVAL = 10
HOST = socket.gethostname()
SKIP = ("lo", "docker", "br-", "veth")


def read(path):
    with open(path) as f:
        return f.read().strip()


def temperatures():
    out = {}
    for tz in glob.glob("/sys/class/thermal/thermal_zone*"):
        try:
            out[f"{read(tz + '/type')}:{os.path.basename(tz)}"] = int(read(tz + "/temp")) / 1000
        except Exception:
            pass
    for h in glob.glob("/sys/class/hwmon/hwmon*"):
        try:
            name = read(h + "/name")
        except Exception:
            name = os.path.basename(h)
        for t in glob.glob(h + "/temp*_input"):
            try:
                out[f"{name}:{os.path.basename(t)}"] = int(read(t)) / 1000
            except Exception:
                pass
    return out


def net_bytes():
    rx = tx = 0
    with open("/proc/net/dev") as f:
        for line in list(f)[2:]:
            name, data = line.split(":", 1)
            name = name.strip()
            if name.startswith(SKIP):
                continue
            cols = data.split()
            rx += int(cols[0])
            tx += int(cols[8])
    return rx, tx


def attr(k, v):
    return {"key": k, "value": {"stringValue": v}}


def gauge(name, unit, points):
    return {"name": name, "unit": unit, "gauge": {"dataPoints": points}}


def point(value, now, attrs=()):
    return {"attributes": list(attrs), "timeUnixNano": str(now), "asDouble": float(value)}


def send(metrics):
    body = {
        "resourceMetrics": [{
            "resource": {"attributes": [attr("service.name", "host-extras"), attr("host.name", HOST)]},
            "scopeMetrics": [{"scope": {"name": "host-extras"}, "metrics": metrics}],
        }]
    }
    req = urllib.request.Request(ENDPOINT, json.dumps(body).encode(), {"Content-Type": "application/json"})
    urllib.request.urlopen(req, timeout=5).read()


def main():
    prev = None
    while True:
        now = time.time_ns()
        metrics = []
        rx, tx = net_bytes()
        if prev:
            dt = (now - prev[0]) / 1e9
            metrics.append(gauge("system.network.bandwidth", "By/s", [
                point((rx - prev[1]) / dt, now, [attr("direction", "receive")]),
                point((tx - prev[2]) / dt, now, [attr("direction", "transmit")]),
            ]))
        prev = (now, rx, tx)

        temps = temperatures()
        metrics.append(gauge("system.temperature.sensors_available", "1", [point(1 if temps else 0, now)]))
        if temps:
            metrics.append(gauge("system.temperature", "Cel", [point(v, now, [attr("sensor", k)]) for k, v in temps.items()]))
        try:
            send(metrics)
        except Exception as e:
            print("No se pudo enviar a OTLP:", e)
        time.sleep(INTERVAL)


if __name__ == "__main__":
    main()
