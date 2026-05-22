# EmotivAI Demo

Demo local para una clase de Computación Afectiva. Usa cámara web o un video cargado por el usuario, detecta un rostro con `face-api.js`, estima emociones faciales y dibuja overlays didácticos sobre zonas faciales.

> Advertencia ética: la emoción detectada es una inferencia probabilística, no una verdad psicológica.

## Requisitos

- Node.js 18 o superior.
- Navegador moderno con permiso de cámara.
- Para cámara web, abrir desde `localhost` o HTTPS.

## Instalación

```bash
npm install
```

El `postinstall` descarga automáticamente los modelos mínimos de `face-api.js` en `public/models`:

- `tiny_face_detector_model`
- `face_landmark_68_tiny_model`
- `face_expression_model`

Si la descarga falla, ejecutá:

```bash
npm run models
```

## Ejecutar

```bash
npm run dev
```

Abrí la URL que muestra Vite, normalmente:

```text
http://127.0.0.1:5173
```

## Modo local

El modo local corre en el navegador:

- Detecta el rostro en tiempo real.
- Muestra bounding box, emoción dominante y confianza.
- Muestra barras para alegría, tristeza, enojo, sorpresa, miedo, disgusto y neutral.
- Dibuja etiquetas sobre cejas, ojos, párpados, boca, comisuras, mejillas y mandíbula.

Las etiquetas de zonas faciales son señales visuales estimadas a partir de landmarks faciales; no son mediciones clínicas.

## Modo API generativa

El frontend no recibe la API key. El frame se captura en el navegador y se manda al backend local `server/index.ts`, que lee la key desde `.env`.

1. Copiá `.env.example` a `.env`.
2. Completá:

```bash
OPENAI_API_KEY=tu_clave
OPENAI_MODEL=gpt-5.4
```

Opcionalmente podés definir una API compatible:

```bash
OPENAI_BASE_URL=https://api.openai.com/v1
```

En la app, elegí `API generativa` y usá `Capturar frame` o activá `Auto 5 s`. La respuesta devuelve una interpretación explicativa y probabilística del frame.

## Privacidad y límites

- En modo local, el video se procesa en el navegador.
- En modo API, cada frame capturado se envía al backend local y luego a la API configurada.
- La inferencia facial puede fallar por iluminación, pose, oclusiones, sesgos del modelo y diferencias culturales.
- No usar esta demo para evaluación psicológica, vigilancia, selección de personas ni decisiones de alto impacto.

## Solución de problemas

- `Modelos no disponibles`: ejecutá `npm run models`.
- Si npm falla por certificados en una red con proxy (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`), probá `npm install --strict-ssl=false` solo para esa instalación o configurá el certificado de tu institución en Node/npm.
- `Falta OPENAI_API_KEY`: revisá el archivo `.env` y reiniciá `npm run dev`.
- La cámara no inicia: verificá permisos del navegador y que estés en `localhost`.
- No detecta rostro: mejorá iluminación, acercá el rostro o probá otro video.
=======
# EmotivAI
>>>>>>> 80ca5a54d0347ff1f5ede7e4d2c67c8b342e8f50
# EmotivAI Demo

Demo local para una clase de Computación Afectiva. Usa cámara web o un video cargado por el usuario, detecta un rostro con `face-api.js`, estima emociones faciales y dibuja overlays didácticos sobre zonas faciales.

> Advertencia ética: la emoción detectada es una inferencia probabilística, no una verdad psicológica.

## Requisitos

- Node.js 18 o superior.
- Navegador moderno con permiso de cámara.
- Para cámara web, abrir desde `localhost` o HTTPS.

## Instalación

```bash
npm install
```

El `postinstall` descarga automáticamente los modelos mínimos de `face-api.js` en `public/models`:

- `tiny_face_detector_model`
- `face_landmark_68_tiny_model`
- `face_expression_model`

Si la descarga falla, ejecutá:

```bash
npm run models
```

## Ejecutar

```bash
npm run dev
```

Abrí la URL que muestra Vite, normalmente:

```text
http://127.0.0.1:5173
```

## Modo local

El modo local corre en el navegador:

- Detecta el rostro en tiempo real.
- Muestra bounding box, emoción dominante y confianza.
- Muestra barras para alegría, tristeza, enojo, sorpresa, miedo, disgusto y neutral.
- Dibuja etiquetas sobre cejas, ojos, párpados, boca, comisuras, mejillas y mandíbula.

Las etiquetas de zonas faciales son señales visuales estimadas a partir de landmarks faciales; no son mediciones clínicas.

## Modo API generativa

El frontend no recibe la API key. El frame se captura en el navegador y se manda al backend local `server/index.ts`, que lee la key desde `.env`.

1. Copiá `.env.example` a `.env`.
2. Completá:

```bash
OPENAI_API_KEY=tu_clave
OPENAI_MODEL=gpt-5.4
```

Opcionalmente podés definir una API compatible:

```bash
OPENAI_BASE_URL=https://api.openai.com/v1
```

En la app, elegí `API generativa` y usá `Capturar frame` o activá `Auto 5 s`. La respuesta devuelve una interpretación explicativa y probabilística del frame.

## Privacidad y límites

- En modo local, el video se procesa en el navegador.
- En modo API, cada frame capturado se envía al backend local y luego a la API configurada.
- La inferencia facial puede fallar por iluminación, pose, oclusiones, sesgos del modelo y diferencias culturales.
- No usar esta demo para evaluación psicológica, vigilancia, selección de personas ni decisiones de alto impacto.

## Solución de problemas

- `Modelos no disponibles`: ejecutá `npm run models`.
- Si npm falla por certificados en una red con proxy (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`), probá `npm install --strict-ssl=false` solo para esa instalación o configurá el certificado de tu institución en Node/npm.
- `Falta OPENAI_API_KEY`: revisá el archivo `.env` y reiniciá `npm run dev`.
- La cámara no inicia: verificá permisos del navegador y que estés en `localhost`.
- No detecta rostro: mejorá iluminación, acercá el rostro o probá otro video.
