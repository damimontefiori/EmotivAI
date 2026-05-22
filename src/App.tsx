import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as faceapi from "face-api.js";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  FileVideo,
  RefreshCw,
  ScanFace,
  Sparkles,
  Square,
  Upload
} from "lucide-react";
import {
  apiEmotionKeys,
  ApiInterpretation,
  emptyLocalProbabilities,
  emotionMeta,
  formatPercent,
  localEmotionKeys,
  LocalEmotionKey,
  ProbabilityMap
} from "./emotions";
import { analyzeFacialSignals, Rect, SignalZone } from "./faceSignals";

type Mode = "local" | "api";

type LocalResult = {
  dominant: LocalEmotionKey;
  confidence: number;
  probabilities: ProbabilityMap;
  signals: SignalZone[];
  updatedAt: number;
};

type ApiHealth = {
  ok: boolean;
  model: string;
  hasApiKey: boolean;
};

// Opciones del modelo Tiny Face Detector: balancean velocidad y sensibilidad.
const detectorOptions = new faceapi.TinyFaceDetectorOptions({
  inputSize: 224,
  scoreThreshold: 0.45
});

const toneColors: Record<SignalZone["tone"], string> = {
  teal: "#119b87",
  amber: "#d99021",
  coral: "#d55342",
  violet: "#8e5cc2",
  gray: "#697386"
};

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const detectingRef = useRef(false);
  const apiLoadingRef = useRef(false);

  const [mode, setMode] = useState<Mode>("local");
  const [modelsReady, setModelsReady] = useState(false);
  const [modelStatus, setModelStatus] = useState("Cargando modelos locales");
  const [error, setError] = useState("");
  const [hasMedia, setHasMedia] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [sourceLabel, setSourceLabel] = useState("Sin fuente");
  const [localResult, setLocalResult] = useState<LocalResult | null>(null);
  const [apiAuto, setApiAuto] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiResult, setApiResult] = useState<ApiInterpretation | null>(null);
  const [apiError, setApiError] = useState("");
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [lastFrame, setLastFrame] = useState("");

  const dominantLocal = localResult ? emotionMeta[localResult.dominant] : null;
  const headline = useMemo(() => {
    if (mode === "api" && apiResult) {
      return {
        label: capitalize(apiResult.dominantEmotion),
        confidence: apiResult.confidence,
        color: "#8e5cc2"
      };
    }
    if (dominantLocal) {
      return {
        label: dominantLocal.label,
        confidence: localResult?.confidence ?? 0,
        color: dominantLocal.color
      };
    }
    return { label: "Sin rostro", confidence: 0, color: "#697386" };
  }, [apiResult, dominantLocal, localResult?.confidence, mode]);

  useEffect(() => {
    let cancelled = false;

    async function loadModels() {
      try {
        setModelStatus("Cargando modelos locales");
        await Promise.all([
          // Modelo 1: detecta el rostro y devuelve el bounding box.
          faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
          // Modelo 2: estima 68 landmarks faciales sobre el rostro detectado.
          faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
          // Modelo 3: clasifica la expresión facial en 7 categorías.
          faceapi.nets.faceExpressionNet.loadFromUri("/models")
        ]);
        if (!cancelled) {
          setModelsReady(true);
          setModelStatus("Modelos locales listos");
        }
      } catch (loadError) {
        if (!cancelled) {
          setModelStatus("Modelos no disponibles");
          setError(
            `No pude cargar los modelos de face-api.js. Ejecutá "npm run models" y recargá la app. ${
              loadError instanceof Error ? loadError.message : ""
            }`
          );
        }
      }
    }

    loadModels();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    fetch("/api/health")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ApiHealth | null) => {
        if (data) setApiHealth(data);
      })
      .catch(() => {
        setApiHealth(null);
      });
  }, []);

  const clearOverlay = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    context?.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const stopAllSources = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }

    const video = videoRef.current;
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.srcObject = null;
      video.load();
    }

    setHasMedia(false);
    setCameraActive(false);
    setSourceLabel("Sin fuente");
    setLocalResult(null);
    setApiResult(null);
    setLastFrame("");
    clearOverlay();
  }, [clearOverlay]);

  const startCamera = useCallback(async () => {
    setError("");
    setApiError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Este navegador no expone getUserMedia. Probá en Chrome, Edge o Firefox sobre localhost.");
      return;
    }

    try {
      stopAllSources();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setHasMedia(true);
      setCameraActive(true);
      setSourceLabel("Cámara web");
    } catch (cameraError) {
      setError(cameraError instanceof Error ? cameraError.message : "No se pudo iniciar la cámara.");
      stopAllSources();
    }
  }, [stopAllSources]);

  const handleVideoFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setError("");
      setApiError("");
      stopAllSources();

      const url = URL.createObjectURL(file);
      videoUrlRef.current = url;
      const video = videoRef.current;
      if (!video) return;

      video.src = url;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      try {
        await video.play();
        setHasMedia(true);
        setCameraActive(false);
        setSourceLabel(file.name);
      } catch {
        setHasMedia(true);
        setCameraActive(false);
        setSourceLabel(file.name);
      }
    },
    [stopAllSources]
  );

  const runLocalDetection = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !modelsReady || video.readyState < 2 || video.paused || video.ended) return;

    const drawing = prepareCanvas(canvas, video);
    if (!drawing) return;
    const { context, width, height } = drawing;
    const metrics = getRenderedVideoMetrics(video, width, height);
    context.clearRect(0, 0, width, height);

    const detection = await faceapi
      // 1) Tiny Face Detector: busca un rostro en el frame actual.
      .detectSingleFace(video, detectorOptions)
      // 2) Face Landmark 68 Tiny Net: calcula puntos clave del rostro detectado.
      .withFaceLandmarks(true)
      // 3) Face Expression Net: calcula probabilidades por expresión facial.
      .withFaceExpressions();

    if (!detection) {
      setLocalResult(null);
      return;
    }

    const resized = faceapi.resizeResults(detection, { width: metrics.width, height: metrics.height });
    const box = offsetRect(toRect(resized.detection.box), metrics.offsetX, metrics.offsetY);
    const probabilities = normalizeExpressions(resized.expressions as unknown as Record<string, number>);
    // La emoción dominante es la categoría con mayor probabilidad.
    const [dominant, confidence] = getDominant(probabilities);
    const landmarkPoints = resized.landmarks.positions.map((point) => ({
      x: point.x + metrics.offsetX,
      y: point.y + metrics.offsetY
    }));
    // Estas señales didácticas no vienen del clasificador: las calculamos con geometría de landmarks.
    const signals = analyzeFacialSignals(landmarkPoints, box);

    drawSignalZones(context, signals, width, height);
    drawFaceBox(context, box, `${emotionMeta[dominant].label} ${formatPercent(confidence)}`, emotionMeta[dominant].color);

    setLocalResult({
      dominant,
      confidence,
      probabilities,
      signals,
      updatedAt: Date.now()
    });
  }, [modelsReady]);

  useEffect(() => {
    if (!modelsReady) return;

    let frame = 0;
    let lastRun = 0;
    const tick = async (time: number) => {
      if (time - lastRun > 180 && !detectingRef.current) {
        detectingRef.current = true;
        try {
          await runLocalDetection();
        } finally {
          lastRun = time;
          detectingRef.current = false;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [modelsReady, runLocalDetection]);

  const captureForApi = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || apiLoadingRef.current) return;

    setApiError("");
    setApiLoading(true);
    apiLoadingRef.current = true;

    try {
      const imageDataUrl = captureFrame(video);
      setLastFrame(imageDataUrl);
      const response = await fetch("/api/analyze-frame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl })
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error ?? "La API no pudo interpretar el frame.");
      }
      setApiResult(payload as ApiInterpretation);
    } catch (apiCaptureError) {
      setApiError(apiCaptureError instanceof Error ? apiCaptureError.message : "Error inesperado en modo API.");
    } finally {
      setApiLoading(false);
      apiLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (mode !== "api" || !apiAuto || !hasMedia) return;
    const interval = window.setInterval(() => {
      void captureForApi();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [apiAuto, captureForApi, hasMedia, mode]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Computación Afectiva</p>
          <h1>EmotivAI Demo</h1>
        </div>
        <div className="status-cluster" aria-live="polite">
          <span className={`status-pill ${modelsReady ? "ok" : "muted"}`}>
            <ScanFace size={16} />
            {modelStatus}
          </span>
          <span className="status-pill muted">{sourceLabel}</span>
        </div>
      </header>

      <section className="ethics-banner">
        <AlertTriangle size={18} />
        <strong>Advertencia ética:</strong> la emoción detectada es una inferencia probabilística, no una verdad psicológica.
      </section>

      <section className="workspace">
        <div className="stage-panel">
          <div className="stage-toolbar">
            <div className="mode-switch" aria-label="Selector de modo">
              <button className={mode === "local" ? "active" : ""} onClick={() => setMode("local")} type="button">
                <ScanFace size={17} />
                Local
              </button>
              <button className={mode === "api" ? "active" : ""} onClick={() => setMode("api")} type="button">
                <Sparkles size={17} />
                API generativa
              </button>
            </div>
            <div className="dominant-chip" style={{ borderColor: headline.color }}>
              <span style={{ background: headline.color }} />
              <b>{headline.label}</b>
              <small>{formatPercent(headline.confidence)}</small>
            </div>
          </div>

          <div className="video-stage">
            <video ref={videoRef} className="video-feed" muted playsInline controls={!cameraActive && hasMedia} />
            <canvas ref={canvasRef} className="overlay-canvas" />
            {!hasMedia && (
              <div className="empty-stage">
                <Camera size={44} />
                <p>Iniciá la cámara o cargá un video con un rostro.</p>
              </div>
            )}
          </div>

          <div className="transport">
            {cameraActive ? (
              <button className="primary danger" onClick={stopAllSources} title="Detener cámara" type="button">
                <CameraOff size={18} />
                Detener cámara
              </button>
            ) : (
              <button className="primary" onClick={startCamera} title="Iniciar cámara" type="button">
                <Camera size={18} />
                Iniciar cámara
              </button>
            )}
            <button className="secondary" onClick={() => fileInputRef.current?.click()} title="Cargar video" type="button">
              <Upload size={18} />
              Cargar video
            </button>
            <input
              ref={fileInputRef}
              className="visually-hidden"
              type="file"
              accept="video/*"
              onChange={(event) => {
                void handleVideoFile(event.target.files?.[0] ?? null);
                event.currentTarget.value = "";
              }}
            />
            <button className="secondary" onClick={stopAllSources} disabled={!hasMedia} title="Limpiar fuente" type="button">
              <Square size={18} />
              Limpiar
            </button>
          </div>

          {error && <p className="error-line">{error}</p>}
        </div>

        <aside className="insight-panel">
          <section className="panel-section">
            <div className="section-title">
              <FileVideo size={18} />
              <h2>Resultado local</h2>
            </div>
            {localResult ? (
              <>
                <div className="result-summary">
                  <strong>{emotionMeta[localResult.dominant].label}</strong>
                  <span>{formatPercent(localResult.confidence)}</span>
                </div>
                <ProbabilityBars probabilities={localResult.probabilities} />
              </>
            ) : (
              <p className="muted-copy">Esperando un rostro detectable.</p>
            )}
          </section>

          <section className="panel-section">
            <div className="section-title">
              <ScanFace size={18} />
              <h2>Señales visuales</h2>
            </div>
            {localResult?.signals.length ? (
              <div className="signal-list">
                {localResult.signals.map((signal) => (
                  <span key={signal.key} style={{ borderColor: toneColors[signal.tone] }}>
                    {signal.label}
                  </span>
                ))}
              </div>
            ) : (
              <p className="muted-copy">Las etiquetas se calculan desde landmarks faciales.</p>
            )}
          </section>

          <section className={`panel-section api-section ${mode === "api" ? "enabled" : ""}`}>
            <div className="section-title">
              <Sparkles size={18} />
              <h2>Modo API generativa</h2>
            </div>
            <div className="api-controls">
              <button className="secondary" onClick={() => void captureForApi()} disabled={!hasMedia || apiLoading} type="button">
                {apiLoading ? <RefreshCw className="spin" size={18} /> : <Sparkles size={18} />}
                Capturar frame
              </button>
              <label className="toggle">
                <input checked={apiAuto} onChange={(event) => setApiAuto(event.target.checked)} type="checkbox" />
                <span>Auto 5 s</span>
              </label>
            </div>
            {apiHealth && (
              <p className="api-health">
                Modelo: <b>{apiHealth.model}</b> · Key: <b>{apiHealth.hasApiKey ? "configurada" : "pendiente"}</b>
              </p>
            )}
            {apiError && <p className="error-line">{apiError}</p>}
            {lastFrame && <img className="frame-preview" src={lastFrame} alt="Último frame enviado a la API" />}
            {apiResult ? (
              <div className="api-result">
                <div className="result-summary">
                  <strong>{capitalize(apiResult.dominantEmotion)}</strong>
                  <span>{formatPercent(apiResult.confidence)}</span>
                </div>
                <ApiBars result={apiResult} />
                <p>{apiResult.explanation}</p>
                {apiResult.visualSignals.length > 0 && (
                  <div className="signal-list compact">
                    {apiResult.visualSignals.map((signal) => (
                      <span key={signal}>{signal}</span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="muted-copy">Disponible con `.env` configurado. La captura se procesa en el backend local.</p>
            )}
          </section>
        </aside>
      </section>
    </main>
  );
}

function ProbabilityBars({ probabilities }: { probabilities: ProbabilityMap }) {
  return (
    <div className="bars">
      {localEmotionKeys.map((key) => (
        <div className="bar-row" key={key}>
          <span>{emotionMeta[key].label}</span>
          <div className="bar-track">
            <i style={{ width: formatPercent(probabilities[key]), background: emotionMeta[key].color }} />
          </div>
          <b>{formatPercent(probabilities[key])}</b>
        </div>
      ))}
    </div>
  );
}

function ApiBars({ result }: { result: ApiInterpretation }) {
  return (
    <div className="bars">
      {apiEmotionKeys.map((key) => (
        <div className="bar-row" key={key}>
          <span>{capitalize(key)}</span>
          <div className="bar-track">
            <i style={{ width: formatPercent(result.probabilities[key]), background: "#8e5cc2" }} />
          </div>
          <b>{formatPercent(result.probabilities[key])}</b>
        </div>
      ))}
    </div>
  );
}

function prepareCanvas(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
  const width = video.clientWidth;
  const height = video.clientHeight;
  if (!width || !height) return null;

  const pixelRatio = window.devicePixelRatio || 1;
  const nextWidth = Math.round(width * pixelRatio);
  const nextHeight = Math.round(height * pixelRatio);
  if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
    canvas.width = nextWidth;
    canvas.height = nextHeight;
  }
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const context = canvas.getContext("2d");
  if (!context) return null;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  return { context, width, height };
}

function normalizeExpressions(expressions: Record<string, number>): ProbabilityMap {
  const probabilities = emptyLocalProbabilities();
  for (const key of localEmotionKeys) {
    probabilities[key] = Number.isFinite(expressions[key]) ? expressions[key] : 0;
  }
  return probabilities;
}

function getDominant(probabilities: ProbabilityMap): [LocalEmotionKey, number] {
  return localEmotionKeys.reduce<[LocalEmotionKey, number]>(
    (best, key) => (probabilities[key] > best[1] ? [key, probabilities[key]] : best),
    ["neutral", 0]
  );
}

function toRect(box: { x: number; y: number; width: number; height: number }): Rect {
  return {
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height
  };
}

function offsetRect(rect: Rect, offsetX: number, offsetY: number): Rect {
  return {
    x: rect.x + offsetX,
    y: rect.y + offsetY,
    width: rect.width,
    height: rect.height
  };
}

function getRenderedVideoMetrics(video: HTMLVideoElement, containerWidth: number, containerHeight: number) {
  const videoWidth = video.videoWidth || containerWidth;
  const videoHeight = video.videoHeight || containerHeight;
  const videoRatio = videoWidth / Math.max(videoHeight, 1);
  const containerRatio = containerWidth / Math.max(containerHeight, 1);

  if (containerRatio > videoRatio) {
    const height = containerHeight;
    const width = height * videoRatio;
    return {
      width,
      height,
      offsetX: (containerWidth - width) / 2,
      offsetY: 0
    };
  }

  const width = containerWidth;
  const height = width / Math.max(videoRatio, 0.01);
  return {
    width,
    height,
    offsetX: 0,
    offsetY: (containerHeight - height) / 2
  };
}

function drawFaceBox(context: CanvasRenderingContext2D, box: Rect, label: string, color: string) {
  context.save();
  context.lineWidth = 3;
  context.strokeStyle = color;
  roundedRect(context, box.x, box.y, box.width, box.height, 12);
  context.stroke();

  context.font = "700 15px Inter, system-ui, sans-serif";
  const paddingX = 10;
  const labelWidth = context.measureText(label).width + paddingX * 2;
  const labelHeight = 30;
  const labelY = Math.max(8, box.y - labelHeight - 8);
  context.fillStyle = color;
  roundedRect(context, box.x, labelY, labelWidth, labelHeight, 8);
  context.fill();
  context.fillStyle = "#ffffff";
  context.fillText(label, box.x + paddingX, labelY + 20);
  context.restore();
}

function drawSignalZones(context: CanvasRenderingContext2D, signals: SignalZone[], width: number, height: number) {
  context.save();
  context.font = "650 12px Inter, system-ui, sans-serif";
  signals.forEach((signal, index) => {
    const color = toneColors[signal.tone];
    const rect = clampRect(signal.rect, width, height);
    context.strokeStyle = color;
    context.fillStyle = hexToRgba(color, 0.11);
    context.lineWidth = 2;
    roundedRect(context, rect.x, rect.y, rect.width, rect.height, 8);
    context.fill();
    context.stroke();

    const label = signal.label;
    const labelWidth = Math.min(context.measureText(label).width + 12, width - 16);
    const labelX = Math.min(Math.max(8, rect.x), width - labelWidth - 8);
    const offset = index % 2 === 0 ? -24 : rect.height + 6;
    const labelY = Math.min(Math.max(8, rect.y + offset), height - 24);
    context.fillStyle = hexToRgba(color, 0.96);
    roundedRect(context, labelX, labelY, labelWidth, 22, 7);
    context.fill();
    context.fillStyle = "#ffffff";
    context.fillText(label, labelX + 6, labelY + 15);
  });
  context.restore();
}

function captureFrame(video: HTMLVideoElement) {
  const canvas = document.createElement("canvas");
  const maxWidth = 900;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No se pudo crear el frame para la API.");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function clampRect(rect: Rect, width: number, height: number): Rect {
  const x = Math.max(4, Math.min(width - 8, rect.x));
  const y = Math.max(4, Math.min(height - 8, rect.y));
  return {
    x,
    y,
    width: Math.max(12, Math.min(rect.width, width - x - 4)),
    height: Math.max(12, Math.min(rect.height, height - y - 4))
  };
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.lineTo(x + width - safeRadius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  context.lineTo(x + width, y + height - safeRadius);
  context.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  context.lineTo(x + safeRadius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  context.lineTo(x, y + safeRadius);
  context.quadraticCurveTo(x, y, x + safeRadius, y);
  context.closePath();
}

function hexToRgba(hex: string, alpha: number) {
  const clean = hex.replace("#", "");
  const value = Number.parseInt(clean, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function capitalize(value: string) {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}
