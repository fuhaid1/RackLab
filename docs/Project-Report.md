# RackLab project report

[Download the PDF](Project-Report.pdf)

## Smart data center rack power and cooling management

A room thermometer cannot show whether equipment inside a particular rack is heating up. RackLab measures temperature at the rack, adjusts a fan locally and lets an operator check the response from a web browser. We built and evaluated one physical prototype using an ESP32-S3, a two-wire fan and a set of environmental, electrical and physical sensors.

## Abstract

The project investigated whether one embedded controller could manage cooling independently while reporting conditions and responding to remote commands. We compared two cooling runs, measured circuit power at seven fan settings and tested communication, event detection and sensor agreement on 13 December 2026.

|Question|Main finding|
|---|---|
|How did temperature change?|In the first 66 seconds, temperature fell by about 4.00 °C under automatic control and 0.38 °C with the fan off.|
|How much power did the circuit draw?|At 35% fan duty the measured circuit drew 2.011 W, 19.47% below the 2.497 W full-duty reading.|
|Could the operator reach the rack?|All 30 test requests received replies. The browser received 96.79% of the expected updates in a separate 30-minute run.|
|Did physical events appear online?|The dashboard registered 40 of 40 recorded triggers within the five-second window.|

## Research context

Bakare and Abubaker [1] describe a multi-sensor indoor monitor using an ESP32-WROOM, Wi-Fi and MQTT. We applied that communication pattern to a rack and added local fan control, a remote command path with acknowledgements, circuit power measurements and repeatable browser tests. We evaluated the physical prototype against its own operating conditions.

> The strongest result is the observed cooling response. Establishing energy savings under an operating workload requires a longer comparison under matched conditions.

## System architecture

The controller reads sensors and drives the fan even when the browser is closed. A separate network task connects to the MQTT broker. This division keeps a delay in message delivery out of the local control decision.

### Physical inputs and outputs

|Component|Interface|Role in the prototype|
|---|---|---|
|DS18B20|GPIO 4|Rack temperature for the cooling loop.|
|SCD41, BME280 and BH1750|I²C on GPIO 8 and 9|Ambient temperature, humidity, CO₂, pressure and light. The firmware also supports a BMP280.|
|PMS5003|RX 15, TX 7|PM1, PM2.5 and PM10 particle concentrations.|
|INA226|Shared I²C|Bus and shunt voltages for electrical measurements.|
|Door, PIR, vibration and water|GPIO 10, 13, 11 and 1|Door state, movement, shock and wet conditions, respectively.|
|Fan and heater|GPIO 17 and 16|PWM output to a MOSFET fan driver and relay output to a supervised PTC test heater.|

### From the rack to the operator

The board sends JSON telemetry every two seconds. The Message Queuing Telemetry Transport (MQTT) protocol lets the device and browser publish messages to named topics. Mosquitto forwards the readings to a browser using MQTT over secure WebSockets. The project deployment used a CasaOS web server and Cloudflare Tunnel. The browser publishes requests on the command topic and matches each reply on the acknowledgement topic by request ID.

The Arabic and English interface provides an overview, raw readings, data logs and a testing page. It keeps up to 1,800 samples and 12 recent experiments locally. At uninterrupted two-second intervals the sample history covers about one hour. Operators can export CSV data before older records roll out.

> The website disables remote controls when readings are 8.5 seconds old. In automatic mode, the local controller continues using the rack probe during a network interruption.

## Control and detection algorithms

### Temperature feedback and hysteresis

Starting at 30 °C, automatic mode requests 35% fan duty plus 13 percentage points for each additional degree. Firmware discards the fractional part and caps duty at 100%. At 33 °C the request is 35 + 13 × 3 = 74%. At 35 °C the formula reaches full duty.

|Condition|Decision in the firmware|
|---|---|
|Probe invalid, older than 3.5 s, or rack at 40 °C or above|Force full fan duty even if the operator selected a lower manual setting.|
|Manual mode with a valid reading below 40 °C|Apply the operator’s requested duty from 0% to 100%.|
|Automatic mode between 28 °C and 30 °C|Hold the previous request. This prevents rapid switching around the start point.|
|Automatic mode at 28 °C or below|Stop once the fan has run for at least ten seconds.|

At 1 kHz, pulse-width modulation (PWM) sets the fraction of each millisecond that the driver supplies power. The output briefly reaches full duty for 0.8 seconds at startup. PWM duty describes the commanded switching time. The prototype has no tachometer to verify rotational speed. Heater operation ends on a wet signal, an invalid probe, 40 °C or a two-minute timeout.

### Event detection and data integrity

The firmware counts a door opening on the transition from closed to open. A separate timer raises an alert after 20 seconds. For vibration, it accepts rising edges more than 100 ms apart and checks a circular buffer for at least three events in ten seconds. The water probe reports wet above 800 mV.

A particle-frame checksum and SCD41 CRC-8 check detect damaged messages. Age limits prevent stale samples from being treated as current. The controller rejects retained commands and checks the session and recent request IDs before acting.

### Implementation scope

The team catalogued 72 functions across sensing, events, electrical monitoring, control, alerts, connectivity, the website and test tools [2]. The experiments below evaluate selected behaviors across these groups. The count includes distinct measurements and software operations.

## Cooling and power measurements

We compared equal elapsed times because the two runs began at slightly different temperatures and the passive run ended before the 25 °C target. Automatic values are estimates from the dashboard plots. The fan-off values come from its recorded samples.

|Mode|Start|After 66 s|Drop|
|---|---|---|---|
|Automatic|33.63 °C|29.63 °C|About 4.00 °C|
|Fan off|33.19 °C|32.81 °C|About 0.38 °C|

Automatic fan duty fell from approximately 82% to 35%. With the fan off, the rack first warmed to 34.25 °C. The difference in the two observed temperature drops was about 3.62 °C. A single pair of runs cannot establish how consistently that difference would recur.

### Power at seven fixed settings

For each duty setting, we averaged readings after the initial settling period. The fan sweep held each setting for 60 seconds and excluded the first five seconds. The INA226 measured the connected circuit, which still drew 1.715 W with the fan off. The last column assumes 24 hours at one setting.

|Fan duty|Mean power|Below full duty|Estimated Wh/day|
|---|---|---|---|
|0%|1.715 W|31.34%|41.15|
|20%|1.877 W|24.84%|45.05|
|35%|2.011 W|19.47%|48.27|
|50%|2.093 W|16.20%|50.23|
|65%|2.220 W|11.12%|53.27|
|80%|2.321 W|7.07%|55.70|
|100%|2.497 W|Baseline|59.93|

### Interpreting the comparison

At 35% duty, the reduction equals 100 × (1 − 2.01106 / 2.49724), or 19.47%. Multiplying the unrounded power difference by 24 hours gives 11.67 Wh per day. Automatic mode varies duty with temperature. Its total energy depends on the time at each setting and the heat load.

## Communication performance

We evaluated startup, command response and continuous delivery separately. Their timing starts and stops at different points, so they answer different operational questions.

|Measurement|Observation|Method|
|---|---|---|
|Startup|7 s average|Five boots timed to the first fresh website reading, as reported by the team.|
|Ping success|30 of 30|The browser sent a request and matched the ESP32 reply without changing any output.|
|Round trip|540.2 ms mean|Responses ranged from 358.7 to 635.7 ms. The 95th percentile was 628.3 ms.|
|Telemetry|874 of 903|Count distinct sequence numbers in a single boot over approximately 30 minutes.|

### Where updates went missing

The sequence spanned 123 through 1,025 inclusive, giving 903 expected messages. The 29 missing updates occurred in nine gaps. Seven gaps accounted for three missing messages each and two accounted for four each.

![Nine gaps in sequence order. Gaps 2 and 8 lasted about 10 seconds and crossed the 8.5-second threshold.](delivery-gaps.svg)

The mean interval across all arrivals was 2.07 seconds. Gaps 2 and 8 exceeded the dashboard’s 8.5-second threshold. A sequence gap locates a break in the received stream, but does not identify which device or connection caused it.

> The 100% reply rate and 96.79% delivery rate describe separate tests. Neither establishes long-term service availability.

## Event detection and measurement error

Each event trial started when the operator armed the dashboard. The operator then triggered the input once. The time includes human reaction, firmware sampling and network delivery. We recorded ten attempts per input.

|Input|Detected|Mean time|Observed range|
|---|---|---|---|
|Vibration|10 / 10|1.32 s|0.37–3.45 s|
|Motion|10 / 10|2.88 s|1.90–3.71 s|
|Water|10 / 10|3.07 s|2.12–3.91 s|
|Door|10 / 10|3.13 s|1.97–4.46 s|

All 40 recorded triggers appeared within five seconds. Mean time across these attempts was 2.60 seconds. The water session was manually stopped after its ten recorded successes. A separate ten-minute observation of the undisturbed rack produced zero events on all four inputs. The observation period was too short to estimate a long-term false alarm rate.

### Agreement with reference instruments

We paired stable readings with simultaneous reference values. Mean absolute error averages the magnitude of each difference. Mean absolute percentage error divides each absolute error by its nonzero reference magnitude before averaging.

|Measurement|Pairs|Absolute error|Percentage error|
|---|---|---|---|
|Voltage|11|0.0076 V|0.0646%|
|Current|11|0.0244 A|19.0563%|
|Rack temperature|10|0.8425 °C|Reported in °C|

Humidity was displayed without an independent reference. The electrical calculation uses the 0.010-ohm shunt to convert voltage drop into current. Multiplication by bus voltage gives watts. The firmware accumulates watt-hours using the actual elapsed time between valid readings.

> The current comparison is the main limitation on the power estimates. The next calibration should test several known loads and report both signed bias and absolute error across the measurement range.

## Conclusions and future work

The prototype joined local cooling with a remote dashboard and a test system. In the observed runs, automatic control brought the temperature down more quickly over the first 66 seconds. The same interface exposed missing updates and measurable current error, giving the team specific issues to investigate.

### Next experiments

Repeat the passive and automatic cooling runs with matched starting conditions, ambient temperature and heat input. For energy comparisons, apply the same workload for equal durations under automatic and full-duty cooling. Compare watt-hours, peak temperature and time above 35 °C. Record actual fan speed alongside the requested duty.

Run longer network and quiet tests during ordinary activity. Capture timestamps at the board, broker and browser so that a delivery gap can be traced to a particular stage. The seven automated software tests cover message handling, dashboard behavior and calculations. Physical measurements require the bench equipment.

### AI-assisted maintenance

A future model could learn the expected temperature trend for a given ambient temperature, power draw and fan setting. If temperature keeps rising under high fan duty, it could flag the deviation and retrieve relevant checks from past repairs. A technician would confirm the cause. Evaluate the model against the current rules using false alarms, confirmed faults and time to diagnosis.

### Sources and reproducibility

[1] M. S. Bakare and K. Abubaker (2026). IoT-based indoor environmental monitoring system using multi-parameter sensing and ESP32-WROOM integration. Discover Electronics 3, article 6. https://doi.org/10.1007/s44291-026-00157-3

[2] RackLab source revision b947208. See [firmware/src/main.cpp](../firmware/src/main.cpp), [firmware/include/config.h](../firmware/include/config.h), [dashboard/testing.js](../dashboard/testing.js), [dashboard/analysis.js](../dashboard/analysis.js) and the feature inventory in [docs/Team-Guide.pdf](../docs/Team-Guide.pdf). Run `node --test tests/*.test.mjs` from the repository root.

[3] Team bench records, 13 December 2026. Delivery, ping, passive cooling and power sweep CSV exports, dashboard graphs, event and meter screenshots, and a five-trial startup summary. The repository contains the reported results. Raw device logs remain private.
