export const ar = {
"Overview":"نظرة عامة","Advanced Data":"البيانات المتقدمة","Data logs":"سجل البيانات","General status":"الحالة العامة","Rack temperature":"درجة حرارة الرف","Carbon dioxide":"ثاني أكسيد الكربون","Fine particles":"الجسيمات الدقيقة","Cooling fan":"مروحة التبريد","Sensor readings":"قراءات المستشعرات","Latest device packet":"آخر حزمة بيانات","Download CSV":"تنزيل CSV","The latest 1,800 received samples are saved in this browser. Recording runs while this page is open.":"يُحفظ آخر ١٨٠٠ سجل في هذا المتصفح. يستمر التسجيل أثناء فتح الصفحة.","Time":"الوقت","Power":"القدرة","Alerts":"التنبيهات","RackLab · Rack monitoring":"RackLab · مراقبة الرف","Light mode":"الوضع الفاتح","Dark mode":"الوضع الداكن","Live":"مباشر","Waiting for data":"بانتظار البيانات","Stale readings":"القراءات قديمة","Connecting":"جارٍ الاتصال","Connection error":"خطأ في الاتصال","Disconnected • retrying":"انقطع الاتصال • إعادة المحاولة","Disconnected":"غير متصل","Broker rejected connection":"رفض الخادم الاتصال","Subscription rejected":"رُفض الاشتراك","Subscribed • waiting for device":"تم الاشتراك • بانتظار الجهاز","Ignored invalid message":"تم تجاهل رسالة غير صالحة","Operating normally":"يعمل بشكل طبيعي","Attention needed":"يتطلب الانتباه","Partial readings":"قراءات غير مكتملة","Waiting for rack":"بانتظار الرف","No active alerts":"لا توجد تنبيهات نشطة","Last sample":"آخر قراءة","Recorded samples":"عدد السجلات","Storage unavailable; export your samples before closing this page.":"التخزين غير متاح؛ نزّل السجلات قبل إغلاق الصفحة.","Door":"الباب","Water":"الماء","Motion":"الحركة","Open":"مفتوح","Closed":"مغلق","Detected":"تم الكشف","Clear":"لا توجد حركة","Dry":"جاف","HIGH":"مرتفع","LOW":"منخفض","Automatic":"تلقائي","Manual":"يدوي","Fan test":"اختبار المروحة","Voltage":"الجهد","Current":"التيار","Fan command":"أمر المروحة","Air temperature":"درجة حرارة الهواء","Humidity":"الرطوبة","Barometer temperature":"حرارة مستشعر الضغط","BME280 humidity":"رطوبة BME280","Light level":"شدة الإضاءة","Pressure":"الضغط","Shunt voltage":"جهد مقاومة القياس","Water probe":"مستشعر الماء","Vibration":"الاهتزاز","Vibration count":"عدد الاهتزازات","Door openings":"عدد مرات فتح الباب","Door duration":"مدة فتح الباب","Energy":"الطاقة","PIR signal":"إشارة الحركة","Waiting":"بانتظار القراءات","rack_temperature_missing":"قراءة حرارة الرف مفقودة","overtemperature":"ارتفاع درجة الحرارة","water":"تم كشف الماء","door_open_20s":"الباب مفتوح لأكثر من ٢٠ ثانية","repeated_vibration":"اهتزاز متكرر","pm25_high":"ارتفاع الجسيمات الدقيقة","co2_high":"ارتفاع ثاني أكسيد الكربون","configure_shunt":"اضبط مقاومة القياس","scd41_stale":"قراءات SCD41 قديمة","overcurrent":"ارتفاع التيار"
};

Object.assign(ar, {
"Manual fan duty":"نسبة تشغيل المروحة يدوياً",
"Apply fan speed":"تطبيق سرعة المروحة",
"PTC heater":"سخان PTC",
"Turn heater on":"تشغيل السخان",
"Turn heater off":"إيقاف السخان",
"On":"يعمل","Off":"متوقف","seconds remaining":"ثانية متبقية",
"Heater shuts off after 120 seconds, at 40 °C, on a water alarm, or when the rack temperature is unavailable.":"يتوقف السخان بعد ١٢٠ ثانية، أو عند ٤٠ درجة مئوية، أو عند كشف الماء، أو فقدان قراءة حرارة الرف.",
"Waiting for device confirmation":"بانتظار تأكيد الجهاز",
"Device accepted the command":"الجهاز وافق على الأمر",
"No confirmation received; check the reported state.":"لم يصل تأكيد؛ تحقق من حالة الجهاز المعروضة.",
"Update the ESP32 firmware to enable MQTT controls.":"حدّث برنامج ESP32 لتفعيل التحكم عبر MQTT.",
"Controls need a fresh MQTT reading.":"يتطلب التحكم قراءة MQTT حديثة.",
"temperature_missing":"قراءة الحرارة غير متاحة","temperature_limit":"تم بلوغ حد الحرارة",
"timeout":"انتهت مدة التشغيل","off":"متوقف","on":"يعمل",
"expired_command":"انتهت صلاحية الأمر","stale_session":"جلسة قديمة",
"duplicate_command":"أمر مكرر","pwm_unavailable":"خرج المروحة غير متاح",
"unknown_or_invalid_command":"أمر غير صالح","invalid_id":"معرّف غير صالح",
"Command could not be sent":"تعذر إرسال الأمر"
});
