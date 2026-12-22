#pragma once
#include <Arduino.h>

namespace Config {
// GPIO NUMBERS, not connector position numbers. Board assumed: ESP32-S3-DevKitC-1.
constexpr int SDA_PIN=8, SCL_PIN=9;
constexpr int RACK_TEMP_PIN=4, INLET_TEMP_PIN=5;
constexpr int PIR_PIN=13, DOOR_PIN=10, VIBRATION_PIN=11, WATER_PIN=1;
constexpr int PMS_RX_PIN=15; // ESP RX <- PMS5003 TX (sensor connector pin 5)
constexpr int PMS_TX_PIN=7;  // ESP TX -> PMS5003 RX (sensor connector pin 4), optional
constexpr int FAN_PWM_PIN=17;
constexpr int HEATER_RELAY_PIN=16;
constexpr bool HEATER_RELAY_ACTIVE_LOW=true; // Change to false for an active-high relay.
constexpr uint32_t HEATER_MAX_RUN_MS=120000;
constexpr float HEATER_CUTOFF_C=40;
constexpr bool USE_INLET_PROBE=false; // Set true if a SECOND DS18B20 is installed.
constexpr uint8_t BH1750_ADDRESS=0x23, INA226_ADDRESS=0x40, SCD4X_ADDRESS=0x62;
constexpr bool DOOR_OPEN_HIGH=false;
constexpr bool VIBRATION_ACTIVE_HIGH=true;
constexpr int WATER_WET_MV=800; // Wet only when strictly above this voltage.
constexpr uint32_t PIR_WARMUP_MS=60000;
constexpr bool ENABLE_POWER_MONITOR=true; // INA226 bus voltage and shunt acquisition.
constexpr float SHUNT_OHMS=0.010f; // Installed INA226 resistor is marked R010.
constexpr float MAX_CURRENT_A=0.0f; // REQUIRED: lowest allowed current of load/wiring/shunt.

constexpr bool ENABLE_FAN_OUTPUT=true;
// Fan implementation: 2-wire DC fan with a suitable 3.3V-compatible MOSFET driver.
// Not a direct four-wire PC-fan PWM interface. Change output layer for that fan type.
constexpr uint32_t FAN_PWM_HZ=1000;
constexpr int FAN_MIN_PERCENT=35;
constexpr uint32_t FAN_START_BOOST_MS=800, FAN_TEST_MS=5000;
constexpr float FAN_SETPOINT_C=30, FAN_HYSTERESIS_C=2, FULL_COOLING_C=40;
constexpr uint32_t MIN_FAN_RUN_MS=10000;
constexpr uint32_t TELEMETRY_MS=2000, TEMP_STALE_MS=3500;
constexpr bool ENABLE_MQTT=true; // Telemetry and acknowledged control commands.
}

#if __has_include("secrets.h")
#include "secrets.h"
#else
#define WIFI_SSID ""
#define WIFI_PASSWORD ""
#define MQTT_HOST ""
#define MQTT_PORT 443
#define MQTT_USER ""
#define MQTT_PASSWORD ""
#define MQTT_TOPIC "racklab/rack01"
#endif

#ifndef MQTT_WS_PATH
#define MQTT_WS_PATH "/mqtt"
#endif
