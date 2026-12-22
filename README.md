# RackLab

An ESP32-S3 monitors a data center rack, controls a fan locally and sends readings to a bilingual web dashboard over MQTT. The dashboard supports remote commands, CSV logs and nine bench experiments.

- [Project report](docs/Project-Report.md) covers the design, experimental methods, measured results and limitations. [Download the PDF](docs/Project-Report.pdf).
- [Team guide](docs/Team-Guide.pdf) covers the hardware, control algorithms, test results and 72-function register. The original project folder names in the guide correspond to `firmware/` and `dashboard/` here.
- [Firmware](firmware/src/main.cpp) uses PlatformIO, Arduino and FreeRTOS.
- [Dashboard](dashboard/index.html) runs as static HTML, CSS and JavaScript. The team hosted it on CasaOS with Mosquitto and Cloudflare Tunnel.

## Quick start

Use PlatformIO Core, Node.js 22 or newer and Python 3 for local preview. From the repository root in PowerShell, create the local configuration files once.

```powershell
Copy-Item firmware/include/secrets.example.h firmware/include/secrets.h
Copy-Item dashboard/config.example.js dashboard/config.js
node --test tests/*.test.mjs
```

Run tests with the supplied example settings. The dashboard test uses a mocked WebSocket. No physical rack or live broker is required.

### Broker and access

Configure an authenticated MQTT broker with a secure WebSocket endpoint. Both examples use port 443 and the /mqtt path. Set the host, credentials and base topic for your installation in the two ignored files. Enter Wi-Fi settings only in secrets.h. Verify that firmware/include/mqtt-root-ca.pem trusts your endpoint and replace it with the appropriate public CA certificate if needed.

| Topic suffix | Publisher | Subscriber |
| --- | --- | --- |
| /telemetry | ESP32 | Dashboard |
| /command | Dashboard | ESP32 |
| /ack | ESP32 | Dashboard |

The default base topic is `racklab/rack01`. Use separate device and operator accounts with permissions limited to the required topics. Browser configuration is readable by visitors. Restrict access to the site and broker. Never place administrative credentials in the dashboard. Keep the heater disconnected during initial setup.

### Build and run

```powershell
pio run -d firmware
python -m http.server 8090 --bind 127.0.0.1 --directory dashboard
```

Open http://127.0.0.1:8090 in a browser. For deployment, serve only the contents of dashboard/ including your local config.js. Never publish the repository root as the website.

After verifying wiring, supply ratings, relay polarity and thresholds, upload with `pio run -d firmware -t upload`. The serial monitor uses 115200 baud. Firmware settings live in [config.h](firmware/include/config.h).

## Hardware reference

| Function | ESP32-S3 GPIO |
| --- | --- |
| BME280 or BMP280, SCD41, BH1750, INA226 | SDA 8, SCL 9 |
| Rack DS18B20 | 4 |
| Door, vibration, PIR | 10, 11, 13 |
| Analog water probe | 1 |
| PMS5003 UART | ESP RX 15, ESP TX 7 |
| Fan MOSFET driver | 17 |
| PTC heater relay | 16, active low |

The INA226 configuration assumes an R010 shunt. Fan duty is a command, not an RPM reading. The heater is a supervised bench load. The prototype requires independent protection and calibration before use around production equipment.

## Bench results

The dashboard received 874 of 903 updates and 30 of 30 command replies in separate trials. Automatic cooling reduced the measured rack temperature by about 4 °C in 66 seconds. At 35% fan duty the monitored circuit drew 19.47% less power than at full duty. This comparison uses two fixed settings. Current readings showed 19.06% mean absolute percentage error against a reference meter.
