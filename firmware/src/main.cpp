#include <Arduino.h>
#include <atomic>
#include <Wire.h>
#include <Adafruit_BME280.h>
#include <Adafruit_BMP280.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <ArduinoJson.h>
#include <WiFi.h>
#include <mqtt_client.h>
#include <time.h>
#include "config.h"
using namespace Config;

Adafruit_BMP280 bmp;
Adafruit_BME280 bme;
bool isBme=false;
float barometerHumidity=NAN;
OneWire rackWire(RACK_TEMP_PIN), inletWire(INLET_TEMP_PIN);
DallasTemperature rackProbe(&rackWire), inletProbe(&inletWire);
HardwareSerial pms(1);
struct Readings {
 float bmpTemperature=NAN, pressure=NAN, rack=NAN, inlet=NAN;
 float lux=NAN, voltage=NAN, shuntMv=NAN, current=NAN, power=NAN;
 float co2=NAN, co2Temp=NAN, co2Humidity=NAN, pm1=NAN, pm25=NAN, pm10=NAN;
 double energyWh=0;
 uint32_t rackAt=0,inletAt=0,bmpAt=0,inaAt=0,lightAt=0,co2At=0,pmAt=0;
 uint32_t doorCount=0,vibrationCount=0,pmBadFrames=0,sensorErrors=0;
 int waterMv=0;
 bool doorOpen=false,motion=false,vibration=false,wet=false;
} r;
bool bmpFound=false,bhFound=false,inaFound=false,scdFound=false;
uint8_t bmpAddress=0x76;uint32_t pmsStarted=0;
bool manual=false;
uint32_t sampleSequence=0, trialStarted=0, trialSession=0;
char trialOwner[33]={};
int fan=0,manualFan=0,appliedFan=0;
uint32_t pirPulses=0,fanTestStarted=0;
bool fanTest=false,pwmReady=false;
uint32_t fanStarted=0,doorStarted=0,lastMotion=0;
uint32_t vibrationTimes[32]={0};uint8_t vibrationIndex=0;
uint32_t bmpLastProbe=0, pirHighSince=0, pirStarted=0;
const char* bmpStatus="Starting";
const char* pirStatus="Warming up";
bool pirHigh=false, pirReady=false, pirWarmed=false;
char bootId[20];
struct Message {char data[2304];};QueueHandle_t telemetryQueue=nullptr;
struct ControlMessage {char data[384];};
QueueHandle_t commandQueue=nullptr, ackQueue=nullptr;
std::atomic<uint32_t> commandSession{0};
std::atomic<bool> mqttReady{false};
extern const char mqttRootCa[] asm("_binary_include_mqtt_root_ca_pem_start");

bool heaterOn=false;
uint32_t heaterStarted=0;
const char* heaterReason="off";
char recentCommands[16][65]={};
uint8_t recentCommandIndex=0;

void setHeater(bool on, const char* reason) {
 heaterOn=on;
 heaterReason=reason;
 digitalWrite(HEATER_RELAY_PIN, HEATER_RELAY_ACTIVE_LOW ? !on : on);
}


bool ping(uint8_t address){Wire.beginTransmission(address);return Wire.endTransmission()==0;}
bool command8(uint8_t address,uint8_t command){Wire.beginTransmission(address);Wire.write(command);return Wire.endTransmission()==0;}
bool command16(uint8_t address,uint16_t command){Wire.beginTransmission(address);Wire.write(command>>8);Wire.write(command&255);return Wire.endTransmission()==0;}
bool writeRegister(uint8_t address,uint8_t reg,uint16_t value){Wire.beginTransmission(address);Wire.write(reg);Wire.write(value>>8);Wire.write(value&255);return Wire.endTransmission()==0;}
bool readRegister(uint8_t address,uint8_t reg,uint16_t &value){Wire.beginTransmission(address);Wire.write(reg);if(Wire.endTransmission(false)!=0)return false;if(Wire.requestFrom(address,uint8_t(2))!=2)return false;value=(Wire.read()<<8)|Wire.read();return true;}
uint8_t crc8(const uint8_t* data,size_t count){uint8_t crc=0xff;for(size_t i=0;i<count;i++){crc^=data[i];for(int b=0;b<8;b++)crc=(crc&0x80)?uint8_t((crc<<1)^0x31):uint8_t(crc<<1);}return crc;}
bool scdRead(uint16_t command,uint16_t* words,uint8_t count){
 if(!command16(SCD4X_ADDRESS,command))return false;delay(2);
 uint8_t bytes=count*3;if(Wire.requestFrom(SCD4X_ADDRESS,bytes)!=bytes)return false;
 for(int i=0;i<count;i++){uint8_t data[2]={uint8_t(Wire.read()),uint8_t(Wire.read())};uint8_t checksum=Wire.read();if(crc8(data,2)!=checksum)return false;words[i]=(data[0]<<8)|data[1];}return true;
}
bool fresh(uint32_t at,uint32_t maximum){return at!=0&&uint32_t(millis()-at)<=maximum;}
bool temperatureOK(){return fresh(r.rackAt,TEMP_STALE_MS)&&isfinite(r.rack);}
void readPms(){
 // PMS5003 active-mode UART frame: 0x42 0x4D, length 28, total 32 bytes.
 static uint8_t frame[32];static size_t pos=0;static uint32_t lastByte=0;
 if(pos&&millis()-lastByte>200)pos=0;
 for(int budget=0;pms.available()&&budget<256;budget++){
  uint8_t b=pms.read();lastByte=millis();
  if(pos==0){if(b==0x42)frame[pos++]=b;continue;}
  if(pos==1&&b!=0x4d){pos=(b==0x42)?1:0;continue;}
  frame[pos++]=b;
  if(pos==4&&(frame[2]!=0||frame[3]!=28)){pos=0;r.pmBadFrames++;continue;}
  if(pos<32)continue;pos=0;uint16_t sum=0;for(int i=0;i<30;i++)sum+=frame[i];
  if(sum!=uint16_t((frame[30]<<8)|frame[31])||frame[29]!=0){r.pmBadFrames++;continue;}
  if(millis()-pmsStarted<30000)continue; // Plantower fan stabilization interval.
  // Atmospheric values, not CF=1 factory values. Units: micrograms/m^3.
  r.pm1=(frame[10]<<8)|frame[11];r.pm25=(frame[12]<<8)|frame[13];r.pm10=(frame[14]<<8)|frame[15];r.pmAt=millis();
 }
}
void startPmsActive(){ // E1 active reporting and E4 wake commands, including checksums.
 const uint8_t wake[]={0x42,0x4d,0xe4,0,1,1,0x74};
 const uint8_t active[]={0x42,0x4d,0xe1,0,1,1,0x71};
 pms.write(wake,sizeof wake);pms.write(active,sizeof active);pmsStarted=millis();
}
void sampleTemperatures(){
 float t=rackProbe.getTempCByIndex(0);
 if(isfinite(t)&&t>=-55&&t<=125&&t!=DEVICE_DISCONNECTED_C){r.rack=t;r.rackAt=millis();}else{r.rack=NAN;r.rackAt=0;r.sensorErrors++;}
 rackProbe.requestTemperatures();
 if(USE_INLET_PROBE){t=inletProbe.getTempCByIndex(0);if(isfinite(t)&&t>=-55&&t<=125&&t!=DEVICE_DISCONNECTED_C){r.inlet=t;r.inletAt=millis();}else{r.inlet=NAN;r.inletAt=0;r.sensorErrors++;}inletProbe.requestTemperatures();}
}
void discoverBmp() {
 bmpFound=false;
 bmpLastProbe=millis();
 bmpStatus="No response at 0x76 or 0x77";
 for (uint8_t address : {0x76, 0x77}) {
  if (!ping(address)) continue;
  Wire.beginTransmission(address);
  Wire.write(0xD0);
  if (Wire.endTransmission(false)!=0 || Wire.requestFrom(address,uint8_t(1))!=1) {
   bmpStatus="Chip ID read failed";
   continue;
  }
  uint8_t id=Wire.read();
  Serial.printf("Barometer at 0x%02X: chip ID 0x%02X\n",address,id);
  if (id!=0x60 && id!=0x56 && id!=0x57 && id!=0x58) {
   bmpStatus="Unsupported barometer ID";
   continue;
  }
  isBme=(id==0x60);
  const bool initialized=isBme ? bme.begin(address,&Wire) : bmp.begin(address,id);
  if (!initialized) {bmpStatus="Initialization failed";continue;}
  bmpFound=true;
  bmpAddress=address;
  bmpStatus="Waiting for first sample";
  break;
 }
}

void sampleBmp() {
 if (!bmpFound && millis()-bmpLastProbe>=5000) discoverBmp();
 if (!bmpFound) return;
 if (ping(bmpAddress)) {
  float pressure=(isBme ? bme.readPressure() : bmp.readPressure())/100.0f;
  float temperature=isBme ? bme.readTemperature() : bmp.readTemperature();
  float humidity=isBme ? bme.readHumidity() : NAN;
  barometerHumidity=(humidity>=0 && humidity<=100) ? humidity : NAN;
  if (isfinite(temperature) && isfinite(pressure) && pressure>=300 && pressure<=1100) {
   r.pressure=pressure;
   r.bmpTemperature=temperature;
   r.bmpAt=millis();
   if(isBme) bmpStatus=bmpAddress==0x76?"BME280 at 0x76":"BME280 at 0x77";
   else bmpStatus=bmpAddress==0x76?"BMP280 at 0x76":"BMP280 at 0x77";
   return;
  }
  bmpStatus="Invalid barometer sample";
 } else bmpStatus="Barometer disconnected";
 r.bmpAt=0;
 r.sensorErrors++;
 bmpFound=false;
 bmpLastProbe=millis();
}

void sampleI2c(){
 sampleBmp();
 if(bhFound&&Wire.requestFrom(BH1750_ADDRESS,uint8_t(2))==2){uint16_t raw=(Wire.read()<<8)|Wire.read();r.lux=raw/1.2f;r.lightAt=millis();}
 if(inaFound){uint16_t bus,shunt;if(readRegister(INA226_ADDRESS,2,bus)&&readRegister(INA226_ADDRESS,1,shunt)){
  r.voltage=bus*.00125f;r.shuntMv=int16_t(shunt)*.0025f;
  if(abs(int16_t(shunt))>=32760){r.current=NAN;r.power=NAN;r.inaAt=0;r.sensorErrors++;}
  else{r.current=SHUNT_OHMS>0?r.shuntMv*.001f/SHUNT_OHMS:NAN;r.power=r.voltage*r.current;r.inaAt=millis();}
 }else {r.inaAt=0;r.current=NAN;r.power=NAN;r.sensorErrors++;}}
 if(scdFound){uint16_t ready;if(scdRead(0xe4b8,&ready,1)&&(ready&0x07ff)){uint16_t words[3];if(scdRead(0xec05,words,3)&&words[0]!=0){r.co2=words[0];r.co2Temp=-45+175*words[1]/65535.0f;r.co2Humidity=100*words[2]/65535.0f;r.co2At=millis();}else r.sensorErrors++;}}
}
struct Debounced {int pin;bool stable=true,previous=true;uint32_t changed=0;
 explicit Debounced(int p):pin(p){}
 bool read(){bool v=digitalRead(pin);if(v!=previous){previous=v;changed=millis();}if(millis()-changed>=30)stable=v;return stable;}
};Debounced doorInput{DOOR_PIN}, pirInput{PIR_PIN};

void samplePir() {
 const uint32_t now=millis();
 const bool high=pirInput.read();
 if (high && !pirHigh) pirHighSince=now;
 if (!high) pirHighSince=0;
 pirHigh=high;
 if (!pirWarmed && now-pirStarted>=PIR_WARMUP_MS) pirWarmed=true;
 // Arm on an observed idle level after startup. A continuous HIGH is ambiguous.
 if (pirWarmed && !high) pirReady=true;
 const bool motion=pirWarmed && pirReady && high;
 if (motion && !r.motion) {
  lastMotion=now;
  pirPulses++;
 }
 pirStatus=!pirWarmed?"Warming up":!pirReady?"Waiting for idle":motion?"Detected":"Clear";
 r.motion=motion;
}
void sampleEvents(){
 bool door=doorInput.read()==DOOR_OPEN_HIGH;
 if(door&&!r.doorOpen){r.doorCount++;doorStarted=millis();}r.doorOpen=door;
 samplePir();
 // Vibration modules can emit very short pulses; poll every 5 ms.
 bool vibration=digitalRead(VIBRATION_PIN)==VIBRATION_ACTIVE_HIGH;
 static uint32_t lastVibration=0;
 if(vibration&&!r.vibration&&millis()-lastVibration>100){lastVibration=millis();r.vibrationCount++;vibrationTimes[vibrationIndex++%32]=millis();}r.vibration=vibration;
 r.waterMv=analogReadMilliVolts(WATER_PIN);
 r.wet=r.waterMv>WATER_WET_MV;
}
void updateControl(){
 if(trialSession && (millis()-trialStarted>=15000 || trialSession!=commandSession.load() ||
    !temperatureOK() || r.rack>=38 || r.wet || heaterOn)){
  manual=false; trialSession=0;
 }
 if(heaterOn){
  if(!temperatureOK())setHeater(false,"temperature_missing");
  else if(r.wet)setHeater(false,"water");
  else if(r.rack>=HEATER_CUTOFF_C)setHeater(false,"temperature_limit");
  else if(millis()-heaterStarted>=HEATER_MAX_RUN_MS)setHeater(false,"timeout");
 }
 int target=manual?manualFan:fan;
 if(!temperatureOK()||r.rack>=FULL_COOLING_C)target=100;
 else if(!manual){if(r.rack>=FAN_SETPOINT_C)target=constrain(int(FAN_MIN_PERCENT+(r.rack-FAN_SETPOINT_C)*13),FAN_MIN_PERCENT,100);else if(r.rack<=FAN_SETPOINT_C-FAN_HYSTERESIS_C)target=0;}
 if (fanTest && millis()-fanTestStarted>=FAN_TEST_MS) fanTest=false;
 if(!manual&&fan>0&&target==0&&millis()-fanStarted<MIN_FAN_RUN_MS)target=fan;
 if(fan==0&&target>0)fanStarted=millis();fan=target;
 const bool starting=fan>0 && millis()-fanStarted<FAN_START_BOOST_MS;
 appliedFan=ENABLE_FAN_OUTPUT && pwmReady ? ((fanTest||starting)?100:fan) : 0;
 if (pwmReady) ledcWrite(0,map(appliedFan,0,100,0,255));
}
void handleCommand(const char* line, bool remote=false){
 StaticJsonDocument<512> j;
 const char* error=nullptr;
 if(deserializeJson(j,line))error="invalid_json";
 const char* id=j["id"].is<const char*>()?j["id"].as<const char*>():nullptr;
 if(!error && remote){
  const double deadline=j["expires_uptime"].as<double>();
  const double now=millis()/1000.0;
  if(!id || !strlen(id) || strlen(id)>64)error="invalid_id";
  else if(!j["boot"].is<const char*>() || strcmp(j["boot"],bootId)!=0 ||
          !j["session"].is<uint32_t>() || !commandSession ||
          j["session"].as<uint32_t>()!=commandSession)error="stale_session";
  else if(!j["expires_uptime"].is<double>() || !isfinite(deadline) ||
          deadline<now || deadline>now+15)error="expired_command";
  else{
   for(const auto& used:recentCommands)
    if(strcmp(used,id)==0){error="duplicate_command";break;}
  }
 }
 if(!error){
  if(remote){
   strlcpy(recentCommands[recentCommandIndex++%16],id,65);
  }
  if(j["cmd"]=="ping"){ /* Measure MQTT round trip without changing outputs. */ }
  else if(j["cmd"]=="trial" && remote){
   const char* owner=j["owner"] | "";
   const int duty=j["percent"].is<int>() ? j["percent"].as<int>() : -2;
   if(strlen(owner)!=32 || duty < -1 || duty>100)error="invalid_trial";
   else if(trialSession && strcmp(owner,trialOwner)!=0)error="trial_busy";
   else if(!trialSession && (manual || fanTest || j["renew"].as<bool>()))error="trial_inactive";
   else if(!temperatureOK() || r.rack>=38 || heaterOn || r.wet || !pwmReady || !ENABLE_FAN_OUTPUT)error="trial_unsafe";
   else{
    trialSession=j["session"].as<uint32_t>();trialStarted=millis();
    strlcpy(trialOwner,owner,sizeof trialOwner);
    manual=duty>=0; manualFan=manual?duty:0;
   }
  }
  else if(j["cmd"]=="end_trial" && remote){
   if(trialSession && strcmp(j["owner"] | "",trialOwner)==0){trialSession=0;manual=false;}
   else error="trial_inactive";
  }
  else if(j["cmd"]=="auto"){manual=false;fanTest=false;trialSession=0;}
  else if(trialSession && !(j["cmd"]=="heater" && j["on"].is<bool>() && !j["on"].as<bool>()))error="trial_busy";
  else if(j["cmd"]=="fan_test"){
   if(!ENABLE_FAN_OUTPUT||!pwmReady)error="pwm_unavailable";
   else{fanTestStarted=millis();fanTest=true;}
  }
  else if(j["cmd"]=="fan"&&j["percent"].is<int>()&&int(j["percent"])>=0&&int(j["percent"])<=100){
   manual=true;fanTest=false;manualFan=j["percent"];
  }
  else if(j["cmd"]=="heater"&&j["on"].is<bool>()){
   if(!j["on"].as<bool>())setHeater(false,"off");
   else if(!temperatureOK())error="temperature_missing";
   else if(r.wet)error="water";
   else if(r.rack>=HEATER_CUTOFF_C)error="temperature_limit";
   else if(!heaterOn){heaterStarted=millis();setHeater(true,"on");}
  }
  else error="unknown_or_invalid_command";
 }
 updateControl();
 StaticJsonDocument<384> ack;
 ack["type"]="ack";
 if(id)ack["id"]=id;
 else if(j["id"].is<uint32_t>())ack["id"]=j["id"];
 ack["boot"]=bootId;
 ack["ok"]=error==nullptr;
 ack["message"]=error?error:"applied";
 ack["heater_on"]=heaterOn;
 ack["fan_applied_percent"]=appliedFan;
 if(remote){
  ControlMessage response{};
  serializeJson(ack,response.data,sizeof response.data);
  xQueueSend(ackQueue,&response,0);
 }else{serializeJson(ack,Serial);Serial.println();}
}
void readSerial(){static char line[256];static size_t pos=0;static bool overflow=false;while(Serial.available()){char c=Serial.read();if(c=='\r')continue;if(c=='\n'){if(!overflow&&pos){line[pos]=0;handleCommand(line);}else if(overflow)Serial.println("{\"type\":\"ack\",\"ok\":false,\"message\":\"line_too_long\"}");pos=0;overflow=false;}else if(pos<sizeof(line)-1)line[pos++]=c;else overflow=true;}}
void telemetry(){
 StaticJsonDocument<2304> j;j["source"]="hardware";
 j["seq"]=++sampleSequence;
 j["trial_owner"]=trialSession?trialOwner:"";
 j["command_session"]=commandSession.load();
 j["mqtt_controls"]=commandSession!=0;
 j["heater_on"]=heaterOn;
 j["heater_reason"]=heaterReason;
 j["heater_remaining_s"]=heaterOn?(HEATER_MAX_RUN_MS-(millis()-heaterStarted))/1000:0;
 j["heater_relay_pin"]=HEATER_RELAY_PIN;j["boot"]=bootId;j["uptime"]=millis()/1000.0;
 // Stale or unavailable readings are JSON null, never zero or invented data.
 j["ambient"]=fresh(r.co2At,15000)?r.co2Temp:NAN;
 j["humidity"]=fresh(r.co2At,15000)?r.co2Humidity:NAN;
 j["pressure"]=fresh(r.bmpAt,5000)?r.pressure:NAN;
 j["bmp_temperature"]=fresh(r.bmpAt,5000)?r.bmpTemperature:NAN;
 j["bmp_status"]=bmpStatus;
 j["barometer_humidity"]=fresh(r.bmpAt,5000)?barometerHumidity:NAN;
 j["power_monitor_enabled"]=ENABLE_POWER_MONITOR;
 j["pir_status"]=pirStatus;
 j["pir_pin_high"]=pirHigh;
 j["pir_high_s"]=pirHigh?(millis()-pirHighSince)/1000.0:0;
 j["pir_pulses"]=pirPulses;
 j["outlet"]=temperatureOK()?r.rack:NAN;j["inlet"]=fresh(r.inletAt,TEMP_STALE_MS)?r.inlet:NAN;j["lux"]=fresh(r.lightAt,5000)?r.lux:NAN;
 j["co2"]=fresh(r.co2At,15000)?r.co2:NAN;j["scd_temperature"]=fresh(r.co2At,15000)?r.co2Temp:NAN;j["scd_humidity"]=fresh(r.co2At,15000)?r.co2Humidity:NAN;
 j["pm1"]=fresh(r.pmAt,15000)?r.pm1:NAN;j["pm"]=fresh(r.pmAt,15000)?r.pm25:NAN;j["pm10"]=fresh(r.pmAt,15000)?r.pm10:NAN;
 j["voltage"]=fresh(r.inaAt,3000)?r.voltage:NAN;j["shunt_mv"]=fresh(r.inaAt,3000)?r.shuntMv:NAN;j["current"]=fresh(r.inaAt,3000)?r.current:NAN;j["power"]=fresh(r.inaAt,3000)?r.power:NAN;j["energy"]=ENABLE_POWER_MONITOR&&SHUNT_OHMS>0?r.energyWh:NAN;
 j["door"]=r.doorOpen;j["doorCount"]=r.doorCount;j["doorDuration"]=r.doorOpen?(millis()-doorStarted)/1000.0:0;if(pirReady)j["motion"]=r.motion;else j["motion"]=nullptr;j["last_motion_uptime_s"]=lastMotion/1000.0;
 int burst=0;for(uint32_t t:vibrationTimes)if(t&&millis()-t<=10000)burst++;j["vibration"]=r.vibration;j["vibrationCount"]=r.vibrationCount;j["vibrationBurst"]=burst;
 j["water_mv"]=r.waterMv;j["water_calibrated"]=true;j["water"]=r.wet;
 j["fan_request_percent"]=fan;
 j["fan_applied_percent"]=appliedFan;
 j["fan_manual_target"]=manual?manualFan:-1;
 j["fan_pwm_hz"]=pwmReady?ledcReadFreq(0):0;
 j["fan_pwm_counts"]=pwmReady?ledcRead(0):0;
 j["fan_pwm_ready"]=pwmReady;
 j["fan_test"]=fanTest;
 j["fan_output_enabled"]=ENABLE_FAN_OUTPUT;j["mode"]=manual?"manual":"auto";
 j["sensorFault"]=!temperatureOK();j["sensor_errors"]=r.sensorErrors;j["pm_bad_frames"]=r.pmBadFrames;
 JsonArray alerts=j.createNestedArray("alerts");if(!temperatureOK())alerts.add("rack_temperature_missing");if(temperatureOK()&&r.rack>=FULL_COOLING_C)alerts.add("overtemperature");if(r.wet)alerts.add("water");if(r.doorOpen&&millis()-doorStarted>20000)alerts.add("door_open_20s");if(burst>=3)alerts.add("repeated_vibration");if(fresh(r.pmAt,15000)&&r.pm25>35)alerts.add("pm25_high");if(fresh(r.co2At,15000)&&r.co2>1200)alerts.add("co2_high");if(ENABLE_POWER_MONITOR&&SHUNT_OHMS<=0)alerts.add("configure_shunt");if(!fresh(r.co2At,15000)&&millis()>15000)alerts.add("scd41_stale");if(MAX_CURRENT_A>0&&fresh(r.inaAt,3000)&&fabsf(r.current)>MAX_CURRENT_A)alerts.add("overcurrent");
 Message m{};serializeJson(j,m.data,sizeof m.data);Serial.println(m.data);if(telemetryQueue)xQueueOverwrite(telemetryQueue,&m);
}
esp_err_t mqttEvent(esp_mqtt_event_handle_t event){
 // This callback owns the receive buffer; main loop owns commands and GPIO.
 static ControlMessage incoming{};
 static int received=0;
 static bool accepting=false;
 static int subscriptionId=-1;
 switch(event->event_id){
  case MQTT_EVENT_CONNECTED:
   mqttReady=false;
   commandSession=0;
   accepting=false;
   xQueueReset(commandQueue);
   xQueueReset(ackQueue);
   subscriptionId=esp_mqtt_client_subscribe(event->client,MQTT_TOPIC "/command",0);
   Serial.println("MQTT WSS connected; subscribing to commands.");
   break;
  case MQTT_EVENT_SUBSCRIBED:
   if(event->msg_id==subscriptionId){
    commandSession=esp_random()|1;
    mqttReady=true;
    Serial.println("MQTT WSS command subscription ready.");
   }
   break;
  case MQTT_EVENT_DISCONNECTED:
   mqttReady=false;
   commandSession=0;
   accepting=false;
   Serial.println("MQTT WSS disconnected; automatic reconnect enabled.");
   break;
  case MQTT_EVENT_ERROR:
   mqttReady=false;
   commandSession=0;
   if(event->error_handle){
    Serial.printf("MQTT error type=%d TLS=%d verify=%lu broker=%d\n",
     int(event->error_handle->error_type),
     int(event->error_handle->esp_tls_last_esp_err),
     (unsigned long)event->error_handle->esp_tls_cert_verify_flags,
     int(event->error_handle->connect_return_code));
   }
   break;
  case MQTT_EVENT_DATA:
   if(event->current_data_offset==0){
    received=0;
    incoming={};
    accepting=mqttReady && !event->retain &&
     event->topic_len==strlen(MQTT_TOPIC "/command") &&
     event->topic && memcmp(event->topic,MQTT_TOPIC "/command",event->topic_len)==0 &&
     event->total_data_len>0 && event->total_data_len<int(sizeof(incoming.data));
   }
   if(!accepting)break;
   if(event->retain || event->current_data_offset!=received || event->data_len<0 ||
      received+event->data_len>=int(sizeof(incoming.data))){
    accepting=false;
    break;
   }
   memcpy(incoming.data+received,event->data,event->data_len);
   received+=event->data_len;
   if(received==event->total_data_len){
    incoming.data[received]=0;
    xQueueSend(commandQueue,&incoming,0);
    accepting=false;
   }
   break;
  default:break;
 }
 return ESP_OK;
}
void networkTask(void*){
 WiFi.mode(WIFI_STA);
 WiFi.begin(WIFI_SSID,WIFI_PASSWORD);
 // Certificate date checks require real UTC time. This task never blocks cooling.
 configTime(0,0,"time.cloudflare.com","pool.ntp.org","time.google.com");
 esp_mqtt_client_handle_t mqtt=nullptr;
 char uri[256];
 snprintf(uri,sizeof(uri),"wss://%s:%d%s",MQTT_HOST,MQTT_PORT,MQTT_WS_PATH);
 char clientId[40];
 snprintf(clientId,sizeof(clientId),"rack-%s",bootId);
 uint32_t lastWifi=0,lastInit=0,lastTimeNotice=0;
 for(;;){
  const uint32_t now=millis();
  if(WiFi.status()!=WL_CONNECTED){
   mqttReady=false;
   commandSession=0;
   if(now-lastWifi>10000){lastWifi=now;WiFi.reconnect();}
  }else if(time(nullptr)<1700000000){
   if(now-lastTimeNotice>15000){
    lastTimeNotice=now;
    Serial.println("MQTT waiting for NTP time before TLS verification.");
   }
  }else if(!mqtt){
   if(now-lastInit>=5000){
    lastInit=now;
    esp_mqtt_client_config_t cfg{};
    cfg.uri=uri;
    cfg.username=MQTT_USER;
    cfg.password=MQTT_PASSWORD;
    cfg.client_id=clientId;
    cfg.cert_pem=mqttRootCa;
    cfg.event_handle=mqttEvent;
    cfg.buffer_size=4096;
    cfg.keepalive=30;
    cfg.reconnect_timeout_ms=5000;
    cfg.network_timeout_ms=10000;
    cfg.task_stack=6144;
    mqtt=esp_mqtt_client_init(&cfg);
    if(mqtt && esp_mqtt_client_start(mqtt)!=ESP_OK){
     esp_mqtt_client_destroy(mqtt);
     mqtt=nullptr;
     Serial.println("MQTT start failed; retrying.");
    }
   }
  }else if(mqttReady){
   ControlMessage response;
   while(xQueueReceive(ackQueue,&response,0)==pdTRUE)
    esp_mqtt_client_publish(mqtt,MQTT_TOPIC "/ack",response.data,0,0,false);
   Message message;
   if(xQueueReceive(telemetryQueue,&message,0)==pdTRUE)
    esp_mqtt_client_publish(mqtt,MQTT_TOPIC "/telemetry",message.data,0,0,false);
  }
  vTaskDelay(pdMS_TO_TICKS(20));
 }
}
void setup(){
 // Initialize the relay to OFF before enabling its output.
 digitalWrite(HEATER_RELAY_PIN,HEATER_RELAY_ACTIVE_LOW?HIGH:LOW);
 pinMode(HEATER_RELAY_PIN,OUTPUT);
 setHeater(false,"off");
 digitalWrite(FAN_PWM_PIN,LOW);pinMode(FAN_PWM_PIN,OUTPUT);
 pwmReady=ledcSetup(0,FAN_PWM_HZ,8)>0;
 if(pwmReady){ledcAttachPin(FAN_PWM_PIN,0);ledcWrite(0,0);}
 Serial.begin(115200);snprintf(bootId,sizeof bootId,"%08lx",(unsigned long)esp_random());
 pinMode(DOOR_PIN,INPUT_PULLUP);pinMode(PIR_PIN,INPUT_PULLDOWN);pirStarted=millis();pinMode(VIBRATION_PIN,INPUT_PULLUP);pinMode(WATER_PIN,INPUT);analogReadResolution(12);analogSetPinAttenuation(WATER_PIN,ADC_11db);
 delay(1100); // Allow SCD4x power-up before probing its I2C interface.
 Wire.begin(SDA_PIN,SCL_PIN);Wire.setClock(100000);Wire.setTimeOut(25);
 Serial.println("I2C scan (hex):");for(uint8_t a=1;a<127;a++)if(ping(a))Serial.printf("0x%02X\n",a);
 discoverBmp();
 bhFound=ping(BH1750_ADDRESS)&&command8(BH1750_ADDRESS,0x01)&&command8(BH1750_ADDRESS,0x10);
 uint16_t manufacturer=0,device=0;inaFound=ENABLE_POWER_MONITOR&&readRegister(INA226_ADDRESS,0xfe,manufacturer)&&readRegister(INA226_ADDRESS,0xff,device)&&manufacturer==0x5449&&(device&0xfff0)==0x2260;
 if(inaFound)inaFound=writeRegister(INA226_ADDRESS,0,0x4527); // 16 averages, continuous shunt+bus.
 scdFound=ping(SCD4X_ADDRESS);if(scdFound){command16(SCD4X_ADDRESS,0x3f86);delay(500);scdFound=command16(SCD4X_ADDRESS,0x21b1);}
 rackProbe.begin();rackProbe.setResolution(12);rackProbe.setWaitForConversion(false);rackProbe.requestTemperatures();
 if(USE_INLET_PROBE){inletProbe.begin();inletProbe.setResolution(12);inletProbe.setWaitForConversion(false);inletProbe.requestTemperatures();}
 doorInput.stable=doorInput.previous=digitalRead(DOOR_PIN);
 pms.begin(9600,SERIAL_8N1,PMS_RX_PIN,PMS_TX_PIN);startPmsActive();
 Serial.printf("Barometer=%d BH1750=%d INA226=%d SCD4x=%d DS18B20 count=%d\n",bmpFound,bhFound,inaFound,scdFound,rackProbe.getDeviceCount());
 if(ENABLE_MQTT&&strlen(WIFI_SSID)&&strlen(MQTT_HOST)){telemetryQueue=xQueueCreate(1,sizeof(Message));commandQueue=xQueueCreate(8,sizeof(ControlMessage));ackQueue=xQueueCreate(8,sizeof(ControlMessage));if(telemetryQueue&&commandQueue&&ackQueue)xTaskCreatePinnedToCore(networkTask,"mqtt",6144,nullptr,1,nullptr,0);}
 Serial.println("RackLab hardware firmware ready. Fan control uses the rack probe on GPIO4.");
}
void loop(){
 static uint32_t sensorAt=0,tempAt=millis(),reportAt=0,eventAt=0,energyAt=millis();uint32_t now=millis();
 readPms();readSerial();
 ControlMessage command;
 if(commandQueue && uxQueueSpacesAvailable(ackQueue)>0 &&
    xQueueReceive(commandQueue,&command,0)==pdTRUE)handleCommand(command.data,true);
 if(now-eventAt>=5){eventAt=now;sampleEvents();updateControl();}
 if(now-tempAt>=1000){tempAt=now;sampleTemperatures();updateControl();}
 if(now-sensorAt>=1000){sensorAt=now;sampleI2c();updateControl();}
 if(now-energyAt>=100){uint32_t dt=now-energyAt;energyAt=now;if(fresh(r.inaAt,3000)&&isfinite(r.power))r.energyWh+=r.power*dt/3600000.0;}
 if(now-reportAt>=TELEMETRY_MS){reportAt=now;telemetry();}delay(1);
}
