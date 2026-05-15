import { createWriteStream, existsSync, mkdirSync } from "node:fs";
import https from "node:https";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const outDir = join(root, "public", "models");
const baseUrl = "https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights";

const files = [
  "tiny_face_detector_model-weights_manifest.json",
  "tiny_face_detector_model-shard1",
  "face_landmark_68_tiny_model-weights_manifest.json",
  "face_landmark_68_tiny_model-shard1",
  "face_expression_model-weights_manifest.json",
  "face_expression_model-shard1"
];

mkdirSync(outDir, { recursive: true });

for (const file of files) {
  const target = join(outDir, file);
  if (existsSync(target)) {
    console.log(`modelo ok: ${file}`);
    continue;
  }

  const url = `${baseUrl}/${file}`;
  console.log(`descargando ${file}`);
  try {
    await download(url, target, true);
  } catch (error) {
    if (isCertificateError(error)) {
      console.warn(`certificado no verificable para ${file}; reintentando descarga del modelo con TLS relajado`);
      await download(url, target, false);
      continue;
    }
    throw error;
  }
}

console.log("Modelos de face-api.js listos en public/models.");

function download(url, target, strictSsl) {
  const agent = new https.Agent({ rejectUnauthorized: strictSsl && process.env.NODE_TLS_REJECT_UNAUTHORIZED !== "0" });

  return new Promise((resolve, reject) => {
    https
      .get(url, { agent }, async (response) => {
        if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          try {
            await download(response.headers.location, target, strictSsl);
            resolve();
          } catch (error) {
            reject(error);
          }
          return;
        }

        if (response.statusCode !== 200) {
          reject(new Error(`No se pudo descargar ${url}: HTTP ${response.statusCode}`));
          response.resume();
          return;
        }

        try {
          await pipeline(response, createWriteStream(target));
          resolve();
        } catch (error) {
          reject(error);
        }
      })
      .on("error", reject);
  });
}

function isCertificateError(error) {
  return error instanceof Error && /CERT|VERIFY|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(error.code ?? error.message);
}
