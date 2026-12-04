// esp32_clasificador.ino · kit Wi-Jean para ESP32 (SIN PROBAR EN PLACA)
//
// Captura un cuadro, recorta el mismo cuadrado que el sitio, lo reduce a 96×96,
// lo pasa a la red y entrega tres probabilidades: orgánico, inorgánico y vacío.
// La entrada es uint8 de 0 a 255: la normalización ya está dentro del modelo,
// así que aquí no se repite.
//
// Necesita:
//   · Paquete de placas «esp32» de Espressif 2.0.x (ver LEEME.md)
//   · Biblioteca TensorFlowLite_ESP32 1.0.0 (Library Manager)
//   · modelo.h en esta misma carpeta (lo genera exportar.ipynb)
//   · PSRAM activada y esquema de particiones «Huge APP»

#include <Arduino.h>
#include "esp_camera.h"
#include <TensorFlowLite_ESP32.h>
#include "tensorflow/lite/micro/all_ops_resolver.h"
#include "tensorflow/lite/micro/micro_error_reporter.h"
#include "tensorflow/lite/micro/micro_interpreter.h"
#include "tensorflow/lite/schema/schema_generated.h"

#include "config.h"
#include "modelo.h"  // const unsigned char modelo_int8_tflite[]; unsigned int modelo_int8_tflite_len;

static const char* ETIQUETAS[3] = {"organico", "inorganico", "vacio"};

namespace {
tflite::ErrorReporter* reportero = nullptr;
const tflite::Model* modelo = nullptr;
tflite::MicroInterpreter* interprete = nullptr;
TfLiteTensor* entrada = nullptr;
TfLiteTensor* salida = nullptr;
uint8_t* areaTensores = nullptr;
uint8_t imagen[LADO_ENTRADA * LADO_ENTRADA * 3];  // RGB888 ya recortado y reducido
}  // namespace

// ─────────────────────────────────────────────────────────────
// Cambia esta función para encender un LED, mover un servo o lo
// que quieras construir con el resultado.
// clase: 0 orgánico, 1 inorgánico, 2 vacío. prob: las tres probabilidades.
// ─────────────────────────────────────────────────────────────
void alResultado(int clase, const float prob[3]) {
  Serial.printf("%-10s  o %.2f  i %.2f  v %.2f\n", ETIQUETAS[clase], prob[0], prob[1], prob[2]);
}

bool iniciarCamara() {
  camera_config_t c = {};
  c.ledc_channel = LEDC_CHANNEL_0;
  c.ledc_timer = LEDC_TIMER_0;
  c.pin_d0 = Y2_GPIO_NUM;
  c.pin_d1 = Y3_GPIO_NUM;
  c.pin_d2 = Y4_GPIO_NUM;
  c.pin_d3 = Y5_GPIO_NUM;
  c.pin_d4 = Y6_GPIO_NUM;
  c.pin_d5 = Y7_GPIO_NUM;
  c.pin_d6 = Y8_GPIO_NUM;
  c.pin_d7 = Y9_GPIO_NUM;
  c.pin_xclk = XCLK_GPIO_NUM;
  c.pin_pclk = PCLK_GPIO_NUM;
  c.pin_vsync = VSYNC_GPIO_NUM;
  c.pin_href = HREF_GPIO_NUM;
  c.pin_sccb_sda = SIOD_GPIO_NUM;
  c.pin_sccb_scl = SIOC_GPIO_NUM;
  c.pin_pwdn = PWDN_GPIO_NUM;
  c.pin_reset = RESET_GPIO_NUM;
  c.xclk_freq_hz = 20000000;
  c.pixel_format = PIXFORMAT_RGB565;  // sin JPEG: se leen los píxeles directo
  c.frame_size = FRAMESIZE_QVGA;      // 320×240
  c.fb_count = 1;
  c.fb_location = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM;
  c.grab_mode = CAMERA_GRAB_LATEST;
  return esp_camera_init(&c) == ESP_OK;
}

// Recorta el cuadrado y lo reduce a 96×96 promediando áreas (parecido al
// suavizado de alta calidad del navegador). El búfer RGB565 viene en big-endian.
void recortarYReducir(const camera_fb_t* fb) {
  const int w = fb->width, h = fb->height;
  const float corto = (w < h ? w : h);
  const float lado = RECORTE_LADO * corto;
  float x0 = RECORTE_CX * w - lado / 2, y0 = RECORTE_CY * h - lado / 2;
  if (x0 < 0) x0 = 0;
  if (y0 < 0) y0 = 0;
  if (x0 + lado > w) x0 = w - lado;
  if (y0 + lado > h) y0 = h - lado;
  const float paso = lado / LADO_ENTRADA;

  for (int oy = 0; oy < LADO_ENTRADA; oy++) {
    const int sy0 = (int)(y0 + oy * paso), sy1 = max(sy0 + 1, (int)(y0 + (oy + 1) * paso));
    for (int ox = 0; ox < LADO_ENTRADA; ox++) {
      const int sx0 = (int)(x0 + ox * paso), sx1 = max(sx0 + 1, (int)(x0 + (ox + 1) * paso));
      uint32_t r = 0, g = 0, b = 0, n = 0;
      for (int sy = sy0; sy < sy1 && sy < h; sy++) {
        for (int sx = sx0; sx < sx1 && sx < w; sx++) {
          const int i = (sy * w + sx) * 2;
          const uint16_t p = (fb->buf[i] << 8) | fb->buf[i + 1];
          r += ((p >> 11) & 0x1F) * 255 / 31;
          g += ((p >> 5) & 0x3F) * 255 / 63;
          b += (p & 0x1F) * 255 / 31;
          n++;
        }
      }
      uint8_t* d = &imagen[(oy * LADO_ENTRADA + ox) * 3];
      d[0] = r / n;
      d[1] = g / n;
      d[2] = b / n;
    }
  }
}

// Copia la imagen al tensor de entrada según su tipo (uint8 en el plan).
void llenarEntrada() {
  const int total = LADO_ENTRADA * LADO_ENTRADA * 3;
  if (entrada->type == kTfLiteUInt8) {
    memcpy(entrada->data.uint8, imagen, total);
  } else if (entrada->type == kTfLiteInt8) {
    for (int i = 0; i < total; i++) entrada->data.int8[i] = (int8_t)((int)imagen[i] - 128);
  } else {  // float32 con la normalización dentro del modelo
    for (int i = 0; i < total; i++) entrada->data.f[i] = imagen[i];
  }
}

float leerSalida(int i) {
  if (salida->type == kTfLiteUInt8) return (salida->data.uint8[i] - salida->params.zero_point) * salida->params.scale;
  if (salida->type == kTfLiteInt8) return (salida->data.int8[i] - salida->params.zero_point) * salida->params.scale;
  return salida->data.f[i];
}

void detener(const char* motivo) {
  Serial.printf("ERROR: %s\n", motivo);
  while (true) delay(1000);
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\nWi-Jean · clasificador ESP32 (sin probar en placa)");

  if (!psramFound()) Serial.println("Aviso: no hay PSRAM; el área de tensores probablemente no cabe.");
  if (!iniciarCamara()) detener("no arrancó la cámara. Revisa la placa y los pines en config.h");

  static tflite::MicroErrorReporter errores;
  reportero = &errores;
  modelo = tflite::GetModel(modelo_int8_tflite);
  if (modelo->version() != TFLITE_SCHEMA_VERSION) detener("la versión del modelo no coincide con la biblioteca");

  const size_t bytes = AREA_TENSORES_KB * 1024;
  areaTensores = (uint8_t*)(psramFound() ? heap_caps_malloc(bytes, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT) : malloc(bytes));
  if (!areaTensores) detener("no hay memoria para el área de tensores");

  static tflite::AllOpsResolver resolvedor;
  static tflite::MicroInterpreter interp(modelo, resolvedor, areaTensores, bytes, reportero);
  interprete = &interp;
  if (interprete->AllocateTensors() != kTfLiteOk) detener("AllocateTensors falló: sube AREA_TENSORES_KB");

  entrada = interprete->input(0);
  salida = interprete->output(0);
  Serial.printf("Entrada %dx%dx%d, tipo %d · área usada: %u KB de %u KB\n", entrada->dims->data[1], entrada->dims->data[2],
                entrada->dims->data[3], entrada->type, (unsigned)(interprete->arena_used_bytes() / 1024),
                (unsigned)AREA_TENSORES_KB);
}

void loop() {
  static uint32_t ultimo = 0;
  if (millis() - ultimo < PERIODO_MS) return;
  ultimo = millis();

  camera_fb_t* fb = esp_camera_fb_get();
  if (!fb) {
    Serial.println("Sin cuadro de la cámara");
    return;
  }
  recortarYReducir(fb);
  esp_camera_fb_return(fb);

  llenarEntrada();
  const uint32_t t0 = millis();
  if (interprete->Invoke() != kTfLiteOk) {
    Serial.println("Invoke falló");
    return;
  }
  const uint32_t ms = millis() - t0;

  float prob[3];
  int mejor = 0;
  for (int i = 0; i < 3; i++) {
    prob[i] = leerSalida(i);
    if (prob[i] > prob[mejor]) mejor = i;
  }
  Serial.printf("[%u ms] ", (unsigned)ms);
  alResultado(mejor, prob);
}
