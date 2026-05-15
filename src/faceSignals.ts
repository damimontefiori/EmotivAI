export type PointLike = {
  x: number;
  y: number;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SignalZone = {
  key: string;
  label: string;
  rect: Rect;
  tone: "teal" | "amber" | "coral" | "violet" | "gray";
};

const idx = {
  jaw: range(0, 16),
  leftBrow: range(17, 21),
  rightBrow: range(22, 26),
  leftEye: range(36, 41),
  rightEye: range(42, 47),
  mouth: range(48, 67),
  mouthOuter: range(48, 59)
};

export function analyzeFacialSignals(points: PointLike[], faceBox: Rect): SignalZone[] {
  if (points.length < 68) return [];

  const faceHeight = Math.max(faceBox.height, 1);
  const faceWidth = Math.max(faceBox.width, 1);
  const browGap = average([
    (avgY(points, idx.leftEye) - avgY(points, idx.leftBrow)) / faceHeight,
    (avgY(points, idx.rightEye) - avgY(points, idx.rightBrow)) / faceHeight
  ]);
  const innerBrowDistance = distance(points[21], points[22]) / faceWidth;
  const eyeOpen = average([eyeOpenRatio(points, idx.leftEye), eyeOpenRatio(points, idx.rightEye)]);
  const mouthOpen = distance(points[62], points[66]) / faceHeight;
  const mouthWidth = distance(points[48], points[54]) / faceWidth;
  const mouthCenterY = (points[51].y + points[57].y) / 2;
  const cornerY = (points[48].y + points[54].y) / 2;
  const cornerLift = (mouthCenterY - cornerY) / faceHeight;

  const browLabel =
    innerBrowDistance < 0.055 ? "cejas juntas" : browGap > 0.12 ? "cejas levantadas" : "cejas relajadas";
  const eyeLabel =
    eyeOpen > 0.32 ? "ojos muy abiertos" : eyeOpen < 0.2 ? "ojos entrecerrados" : "apertura ocular media";
  const eyelidLabel =
    eyeOpen > 0.3 ? "párpados elevados" : eyeOpen < 0.18 ? "párpados contraídos" : "párpados relajados";
  const mouthLabel =
    mouthOpen > 0.06 ? "boca abierta" : mouthWidth > 0.42 && cornerLift > 0.015 ? "sonrisa visible" : "boca cerrada";
  const cornerLabel =
    cornerLift > 0.025 ? "comisuras elevadas" : cornerLift < -0.005 ? "comisuras hacia abajo" : "comisuras neutras";
  const cheekLabel = cornerLift > 0.025 && eyeOpen < 0.29 ? "mejillas elevadas" : "mejillas estables";
  const jawLabel = mouthOpen > 0.075 ? "mandíbula descendida" : "mandíbula estable";

  const eyeRect = padRect(boxForIndexes(points, [...idx.leftEye, ...idx.rightEye]), 12, 8);
  const mouthRect = padRect(boxForIndexes(points, idx.mouth), 12, 10);

  return [
    {
      key: "eyebrows",
      label: browLabel,
      rect: padRect(boxForIndexes(points, [...idx.leftBrow, ...idx.rightBrow]), 12, 10),
      tone: browLabel.includes("levantadas") ? "amber" : browLabel.includes("juntas") ? "coral" : "gray"
    },
    {
      key: "eyes",
      label: eyeLabel,
      rect: eyeRect,
      tone: eyeLabel.includes("abiertos") ? "amber" : eyeLabel.includes("entrecerrados") ? "violet" : "teal"
    },
    {
      key: "eyelids",
      label: eyelidLabel,
      rect: { ...eyeRect, y: eyeRect.y + eyeRect.height * 0.15, height: eyeRect.height * 0.7 },
      tone: "violet"
    },
    {
      key: "mouth",
      label: mouthLabel,
      rect: mouthRect,
      tone: mouthLabel.includes("abierta") ? "amber" : mouthLabel.includes("sonrisa") ? "teal" : "gray"
    },
    {
      key: "corners",
      label: cornerLabel,
      rect: padRect(boxForIndexes(points, [48, 54, 55, 59]), 16, 12),
      tone: cornerLabel.includes("elevadas") ? "teal" : cornerLabel.includes("abajo") ? "coral" : "gray"
    },
    {
      key: "cheeks",
      label: cheekLabel,
      rect: {
        x: faceBox.x + faceBox.width * 0.13,
        y: faceBox.y + faceBox.height * 0.42,
        width: faceBox.width * 0.74,
        height: faceBox.height * 0.2
      },
      tone: cheekLabel.includes("elevadas") ? "teal" : "gray"
    },
    {
      key: "jaw",
      label: jawLabel,
      rect: padRect(boxForIndexes(points, [...idx.jaw, ...idx.mouthOuter]), 8, 10),
      tone: jawLabel.includes("descendida") ? "amber" : "gray"
    }
  ];
}

function range(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_value, offset) => start + offset);
}

function avgY(points: PointLike[], indexes: number[]) {
  return average(indexes.map((index) => points[index].y));
}

function average(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
}

function distance(a: PointLike, b: PointLike) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function eyeOpenRatio(points: PointLike[], eyeIndexes: number[]) {
  const [outer, topOuter, topInner, inner, bottomInner, bottomOuter] = eyeIndexes.map((index) => points[index]);
  const vertical = average([distance(topOuter, bottomOuter), distance(topInner, bottomInner)]);
  const horizontal = Math.max(distance(outer, inner), 1);
  return vertical / horizontal;
}

function boxForIndexes(points: PointLike[], indexes: number[]): Rect {
  const selected = indexes.map((index) => points[index]);
  const xs = selected.map((point) => point.x);
  const ys = selected.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY
  };
}

function padRect(rect: Rect, padX: number, padY: number): Rect {
  return {
    x: rect.x - padX,
    y: rect.y - padY,
    width: rect.width + padX * 2,
    height: rect.height + padY * 2
  };
}
