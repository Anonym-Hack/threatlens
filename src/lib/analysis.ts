import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_EXTENSIONS,
  ACCEPTED_VIDEO_TYPES,
  AI_THRESHOLD,
  MEDIA_LIMITS,
  REAL_THRESHOLD,
  VERDICT_META,
} from './constants';
import type {
  AnalysisMode,
  AnalysisRecord,
  Indicator,
  IndicatorDirection,
  SignalFeatures,
  Verdict,
} from '../types';
import { clamp, formatBytes, hashString, humanFileType, sha256Hex, uid } from './utils';

/* -------------------------------------------------------------------------- */
/*                              Shared primitives                             */
/* -------------------------------------------------------------------------- */

export function extensionOf(filename: string) {
  const clean = filename.toLowerCase().split(/[?#]/)[0];
  const index = clean.lastIndexOf('.');
  return index >= 0 ? clean.slice(index) : '';
}

export function isAcceptedImage(file: Pick<File, 'name' | 'type'>) {
  const ext = extensionOf(file.name);
  return ACCEPTED_IMAGE_TYPES.includes(file.type) || ACCEPTED_IMAGE_EXTENSIONS.includes(ext);
}

export function isAcceptedVideo(file: Pick<File, 'name' | 'type'>) {
  const ext = extensionOf(file.name);
  return ACCEPTED_VIDEO_TYPES.includes(file.type) || ACCEPTED_VIDEO_EXTENSIONS.includes(ext);
}

export function verdictFromProbability(aiProbability: number) {
  const ai = clamp(aiProbability, 0, 1);
  let verdict: Verdict;
  if (ai >= AI_THRESHOLD) verdict = 'AI_GENERATED';
  else if (ai <= REAL_THRESHOLD) verdict = 'REAL';
  else verdict = 'UNCERTAIN';
  return {
    verdict,
    label: VERDICT_META[verdict].label,
    confidence: Math.max(ai, 1 - ai),
    aiProbability: ai,
    realProbability: 1 - ai,
  };
}

function demoProbability(seedKey: string) {
  const h = hashString(`threatlens-demo::${seedKey}`);
  return clamp(0.08 + ((h % 10_000) / 10_000) * 0.84, 0.08, 0.92);
}

const demoIndicator = (): Indicator => ({
  label: 'Simulated result',
  detail: 'Demo Mode is on. This score was generated for interface testing and is not derived from the media.',
  direction: 'neutral',
  strength: 1,
});

/* -------------------------------------------------------------------------- */
/*                            Pixel-level features                            */
/* -------------------------------------------------------------------------- */

export function createAnalysisCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function extractFeatures(imageData: ImageData): SignalFeatures {
  const { width, height, data } = imageData;
  const count = width * height;
  if (count === 0) throw new Error('The decoded image is empty.');

  const lum = new Float32Array(count);
  const histogram = new Uint32Array(256);
  const colorBins = new Uint8Array(32_768);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumRR = 0;
  let sumGG = 0;
  let sumBB = 0;
  let sumRG = 0;
  let sumGB = 0;
  let saturationSum = 0;
  let sumRg = 0;
  let sumYb = 0;
  let sumRg2 = 0;
  let sumYb2 = 0;
  let distinctColors = 0;

  for (let i = 0; i < count; i += 1) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const luma = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    lum[i] = luma;
    histogram[luma] += 1;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    saturationSum += max === 0 ? 0 : (max - min) / max;

    const rg = r - g;
    const yb = 0.5 * (r + g) - b;
    sumRg += rg;
    sumYb += yb;
    sumRg2 += rg * rg;
    sumYb2 += yb * yb;

    sumR += r;
    sumG += g;
    sumB += b;
    sumRR += r * r;
    sumGG += g * g;
    sumBB += b * b;
    sumRG += r * g;
    sumGB += g * b;

    const bin = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    if (colorBins[bin] === 0) {
      colorBins[bin] = 1;
      distinctColors += 1;
    }
  }

  let entropy = 0;
  for (let i = 0; i < 256; i += 1) {
    if (histogram[i] === 0) continue;
    const p = histogram[i] / count;
    entropy -= p * Math.log2(p);
  }
  const normalizedEntropy = clamp(entropy / 8);

  const meanR = sumR / count;
  const meanG = sumG / count;
  const meanB = sumB / count;
  const varR = Math.max(0, sumRR / count - meanR * meanR);
  const varG = Math.max(0, sumGG / count - meanG * meanG);
  const varB = Math.max(0, sumBB / count - meanB * meanB);
  const covRG = sumRG / count - meanR * meanG;
  const covGB = sumGB / count - meanG * meanB;
  const corrRG = covRG / (Math.sqrt(varR * varG) || 1);
  const corrGB = covGB / (Math.sqrt(varG * varB) || 1);
  const channelCorrelation = clamp((corrRG + corrGB) / 2, -1, 1);

  const meanRg = sumRg / count;
  const meanYb = sumYb / count;
  const stdRg = Math.sqrt(Math.max(0, sumRg2 / count - meanRg * meanRg));
  const stdYb = Math.sqrt(Math.max(0, sumYb2 / count - meanYb * meanYb));
  const colorfulness = clamp(
    (Math.hypot(stdRg, stdYb) + 0.3 * Math.hypot(meanRg, meanYb)) / 110,
  );

  const saturation = clamp(saturationSum / count);
  const colorComplexity = clamp(distinctColors / Math.max(1, Math.min(32_768, count * 0.24)));

  // High-frequency Laplacian residual, plus how evenly that residual is spread
  // across 8 × 8 regions. A very even residual floor can hint at upscaling or
  // rendered textures; depth-of-field in camera captures tends to vary more.
  const blockSums = new Float64Array(64);
  const blockCounts = new Uint32Array(64);
  let residualSum = 0;
  let residualSqSum = 0;
  let residualCount = 0;
  const innerWidth = Math.max(1, width - 2);
  const innerHeight = Math.max(1, height - 2);
  for (let y = 1; y < height - 1; y += 1) {
    const by = Math.min(7, Math.floor(((y - 1) * 8) / innerHeight));
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const lap = 4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - width] - lum[i + width];
      const abs = Math.abs(lap);
      const bx = Math.min(7, Math.floor(((x - 1) * 8) / innerWidth));
      blockSums[by * 8 + bx] += abs;
      blockCounts[by * 8 + bx] += 1;
      residualSum += abs;
      residualSqSum += lap * lap;
      residualCount += 1;
    }
  }
  const detail = residualCount ? residualSum / residualCount : 0;
  const residualVariance = residualCount
    ? Math.max(0, residualSqSum / residualCount - (residualSum / residualCount) ** 2)
    : 0;
  const sharpness = clamp(Math.log1p(residualVariance) / Math.log1p(9000));

  const blockMeans: number[] = [];
  for (let i = 0; i < 64; i += 1) {
    if (blockCounts[i] > 0) blockMeans.push(blockSums[i] / blockCounts[i]);
  }
  const blockMean = blockMeans.reduce((a, b) => a + b, 0) / (blockMeans.length || 1);
  const blockVariance =
    blockMeans.reduce((acc, value) => acc + (value - blockMean) ** 2, 0) / (blockMeans.length || 1);
  const coefficientOfVariation = Math.sqrt(blockVariance) / (blockMean + 1e-6);
  const noiseUniformity = clamp(1 - coefficientOfVariation / 1.25);

  return {
    width,
    height,
    megapixels: (width * height) / 1_000_000,
    aspectRatio: width / height,
    entropy: normalizedEntropy,
    detail,
    sharpness,
    noiseUniformity,
    saturation,
    colorfulness,
    colorComplexity,
    channelCorrelation,
    distinctColors,
  };
}

export interface FeatureScore {
  aiProbability: number;
  indicators: Indicator[];
}

/**
 * Lightweight, deterministic signal model. It blends classic image-forensics
 * cues (detail floor, noise uniformity, tonal entropy, colour complexity) into a
 * single 0–1 synthetic-likelihood estimate. It is intentionally described as a
 * heuristic throughout the interface — it is not a trained classifier.
 */
export function scoreFeatures(features: SignalFeatures): FeatureScore {
  let delta = 0;
  const indicators: Indicator[] = [];
  const add = (
    weight: number,
    label: string,
    detail: string,
    direction: IndicatorDirection = weight >= 0 ? 'ai' : 'real',
  ) => {
    delta += weight;
    indicators.push({
      label,
      detail,
      direction,
      strength: clamp(Math.abs(weight) * 4 + 0.22, 0.22, 0.96),
    });
  };

  if (features.detail < 2.2) {
    add(
      0.14,
      'Very smooth micro-texture',
      `Mean Laplacian detail is ${features.detail.toFixed(2)} — unusually low residual energy, as seen in upscaled, denoised or rendered frames.`,
    );
  } else if (features.detail < 4.2) {
    add(
      0.065,
      'Muted high-frequency detail',
      `Laplacian detail is ${features.detail.toFixed(2)}. Fine texture is present but restrained.`,
    );
  } else if (features.detail > 10) {
    add(
      -0.065,
      'Rich fine-grain detail',
      `Laplacian detail is ${features.detail.toFixed(2)}, with plenty of pixel-scale variation across the frame.`,
    );
  }

  if (features.noiseUniformity > 0.86) {
    add(
      0.1,
      'Uniform local noise floor',
      `Residual energy varies little across the 8 × 8 regions (${Math.round(features.noiseUniformity * 100)}% uniformity).`,
    );
  } else if (features.noiseUniformity < 0.52) {
    add(
      -0.075,
      'Depth-varying texture',
      `Residual energy is uneven across regions (${Math.round(features.noiseUniformity * 100)}% uniformity), as with focus falloff or mixed materials.`,
    );
  }

  if (features.entropy < 0.8) {
    add(
      0.065,
      'Compressed tonal range',
      `Luminance entropy is ${Math.round(features.entropy * 100)}% of the 8-bit ceiling; the histogram is concentrated.`,
    );
  } else if (features.entropy > 0.935) {
    add(
      -0.025,
      'Broad tonal distribution',
      `Luminance entropy reaches ${Math.round(features.entropy * 100)}%, spreading values across the full histogram.`,
    );
  }

  if (features.colorComplexity < 0.3) {
    add(
      0.06,
      'Restricted colour complexity',
      `Only ${features.distinctColors.toLocaleString()} quantised RGB bins appear in the sample — a compact palette or smooth gradient field.`,
    );
  }

  if (features.saturation > 0.56 && features.colorfulness > 0.5) {
    add(
      0.045,
      'Highly saturated palette',
      `Mean saturation is ${Math.round(features.saturation * 100)}%. Bold colour is common in generated graphics and stylised renders.`,
    );
  }

  if (features.channelCorrelation > 0.975) {
    add(
      0.025,
      'Tightly correlated colour channels',
      `Red/green/blue covariance averages ${features.channelCorrelation.toFixed(3)} — colour channels move almost in lockstep.`,
    );
  }

  if (
    features.width === features.height &&
    features.width >= 1024 &&
    features.detail < 5.5
  ) {
    add(
      0.04,
      'Square high-resolution frame',
      `${features.width} × ${features.height} with low residual detail — a common output profile for square image models.`,
    );
  }

  // A small deterministic jitter keeps the score from sitting on obvious
  // round numbers without making repeated analyses disagree with themselves.
  const seed = [
    Math.round(features.detail * 1000),
    Math.round(features.entropy * 1000),
    Math.round(features.noiseUniformity * 1000),
    features.width,
    features.height,
  ].join(':');
  const jitter = (((hashString(seed) % 1000) / 1000) - 0.5) * 0.032;
  const aiProbability = clamp(0.5 + delta + jitter, 0.06, 0.94);

  if (indicators.length === 0) {
    indicators.push({
      label: 'Mixed, unremarkable signals',
      detail: 'No single texture or colour cue stood out enough to shift the reading strongly in either direction.',
      direction: 'neutral',
      strength: 0.35,
    });
  }

  const ordered = [...indicators].sort((a, b) => b.strength - a.strength).slice(0, 5);
  return { aiProbability, indicators: ordered };
}

export function buildMediaExplanation(
  verdict: Verdict,
  aiProbability: number,
  indicators: Indicator[],
  context: { kind: 'image' | 'video'; frames?: number; consistency?: string; spread?: number },
) {
  const pct = Math.round(aiProbability * 100);
  const evidence = indicators
    .slice(0, 2)
    .map((item) => item.label.toLowerCase())
    .join(' and ');

  let opening: string;
  if (verdict === 'AI_GENERATED') {
    opening = `The signal leans synthetic at ${pct}% aggregate likelihood. The strongest cues were ${evidence}.`;
  } else if (verdict === 'REAL') {
    opening = `The signal leans toward authentic capture, with only ${pct}% synthetic likelihood. Texture, noise distribution and colour structure carried the reading; the strongest cues were ${evidence}.`;
  } else {
    opening = `The evidence is split at ${pct}% synthetic likelihood, so ThreatLens withholds a firm classification. The notable cues were ${evidence}.`;
  }

  const videoLine =
    context.kind === 'video' && context.frames
      ? ` Six sampled frames were scored across the timeline; ${context.consistency?.toLowerCase() ?? 'moderate'} temporal agreement was observed (spread ${Math.round((context.spread ?? 0) * 100)} points).`
      : '';

  return `${opening}${videoLine} This is an on-device heuristic signal — not a trained forensic classifier, and not proof of origin. Compression, resizing, screenshots and unseen generators can all move the score.`;
}

/* -------------------------------------------------------------------------- */
/*                              Canvas & media IO                             */
/* -------------------------------------------------------------------------- */

export async function loadImageElement(source: Blob) {
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.decoding = 'async';
    const loaded = new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('This image could not be decoded. It may be corrupt or unsupported.'));
    });
    image.src = url;
    await loaded;
    return image;
  } finally {
    // The decoded bitmap stays usable after revoking the temporary object URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function drawImageToAnalysisCanvas(image: CanvasImageSource, width: number, height: number, maxSide = 640) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = createAnalysisCanvas(width * scale, height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function makeThumbnailFromSource(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth = 560,
  targetHeight = 360,
) {
  const canvas = createAnalysisCanvas(targetWidth, targetHeight);
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.fillStyle = '#0a0c18';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = targetWidth / targetHeight;
  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;
  if (sourceRatio > targetRatio) {
    sw = sourceHeight * targetRatio;
    sx = (sourceWidth - sw) / 2;
  } else {
    sh = sourceWidth / targetRatio;
    sy = (sourceHeight - sh) / 2;
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  return canvas.toDataURL('image/jpeg', 0.7);
}

function featureDetails(features: SignalFeatures) {
  return {
    Resolution: `${features.width} × ${features.height}`,
    'Detail index': features.detail.toFixed(2),
    'Luminance entropy': `${Math.round(features.entropy * 100)}%`,
    'Noise uniformity': `${Math.round(features.noiseUniformity * 100)}%`,
    'Colour complexity': `${Math.round(features.colorComplexity * 100)}%`,
    'Mean saturation': `${Math.round(features.saturation * 100)}%`,
  };
}

function assertFile(file: File, options: {
  types: readonly string[];
  extensions: readonly string[];
  maxBytes: number;
  isAccepted: (file: Pick<File, 'name' | 'type'>) => boolean;
  label: string;
}) {
  if (!file) throw new Error('No file was provided.');
  if (file.size === 0) throw new Error('This file is empty.');
  if (!options.isAccepted(file)) {
    throw new Error(`${options.label} must be one of ${options.extensions.join(', ')}.`);
  }
  if (file.size > options.maxBytes) {
    throw new Error(`${options.label} exceeds the ${formatBytes(options.maxBytes)} limit.`);
  }
}

/* -------------------------------------------------------------------------- */
/*                               Image analysis                               */
/* -------------------------------------------------------------------------- */

export async function analyzeImageFile(
  file: File,
  options: { mode?: AnalysisMode; source?: AnalysisRecord['source']; filename?: string } = {},
): Promise<AnalysisRecord> {
  assertFile(file, {
    types: ACCEPTED_IMAGE_TYPES,
    extensions: ACCEPTED_IMAGE_EXTENSIONS,
    maxBytes: MEDIA_LIMITS.imageBytes,
    isAccepted: isAcceptedImage,
    label: 'Image',
  });

  const mode = options.mode ?? 'heuristic';
  const filename = options.filename ?? file.name;
  const [image, buffer] = await Promise.all([loadImageElement(file), file.arrayBuffer()]);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error('The image has no readable dimensions.');

  const analysisCanvas = drawImageToAnalysisCanvas(image, width, height, 640);
  const ctx = analysisCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  const features = extractFeatures(ctx.getImageData(0, 0, analysisCanvas.width, analysisCanvas.height));
  const scored =
    mode === 'demo'
      ? { aiProbability: demoProbability(`${filename}:${file.size}`), indicators: [demoIndicator()] }
      : scoreFeatures(features);
  const verdict = verdictFromProbability(scored.aiProbability);
  const sha256 = await sha256Hex(buffer);
  const thumbnail = makeThumbnailFromSource(image, width, height);
  const isGif = /gif/i.test(file.type) || filename.toLowerCase().endsWith('.gif');

  return {
    id: uid('img'),
    createdAt: new Date().toISOString(),
    kind: 'image',
    mediaType: 'image',
    filename,
    mimeType: file.type || 'image/*',
    size: file.size,
    verdict: verdict.verdict,
    label: verdict.label,
    confidence: verdict.confidence,
    aiProbability: verdict.aiProbability,
    realProbability: verdict.realProbability,
    mode,
    source: options.source ?? 'upload',
    thumbnail,
    indicators: scored.indicators,
    explanation:
      (mode === 'demo' ? 'DEMO MODE · simulated result. ' : '') +
      buildMediaExplanation(verdict.verdict, scored.aiProbability, scored.indicators, { kind: 'image' }) +
      (isGif ? ' GIF files are inspected as a single still frame.' : ''),
    details: {
      Format: humanFileType(file.type, filename),
      'File size': formatBytes(file.size),
      ...(mode === 'heuristic' ? featureDetails(features) : {}),
      'Aspect ratio': `${features.aspectRatio.toFixed(2)} : 1`,
      'SHA-256': sha256 || 'Unavailable in this browser context',
    },
    features: mode === 'heuristic' ? features : undefined,
    sha256,
    engine:
      mode === 'demo'
        ? 'Demo Mode · simulated result'
        : 'ThreatLens Signal Engine · on-device heuristics v1.0',
  };
}

/* -------------------------------------------------------------------------- */
/*                               Video analysis                               */
/* -------------------------------------------------------------------------- */

function waitForMediaEvent(target: HTMLMediaElement, eventName: string, timeoutMs = 9000) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      target.removeEventListener(eventName, onDone);
      target.removeEventListener('error', onError);
      reject(new Error(`Timed out while waiting for the video to ${eventName === 'loadeddata' ? 'load' : 'seek'}.`));
    }, timeoutMs);
    const onDone = () => {
      window.clearTimeout(timer);
      target.removeEventListener('error', onError);
      resolve();
    };
    const onError = () => {
      window.clearTimeout(timer);
      target.removeEventListener(eventName, onDone);
      reject(new Error('This video could not be decoded. Try MP4 (H.264) or WebM (VP8/VP9).'));
    };
    target.addEventListener(eventName, onDone, { once: true });
    target.addEventListener('error', onError, { once: true });
  });
}

async function resolveVideoDuration(video: HTMLVideoElement, knownDuration?: number) {
  if (Number.isFinite(video.duration) && video.duration > 0.05) return video.duration;
  if (knownDuration && knownDuration > 0.05) return knownDuration;

  // MediaRecorder WebM blobs often report Infinity for duration. Seeking far
  // past the end makes Chromium calculate the real duration from the clusters.
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeEventListener('timeupdate', check);
      video.removeEventListener('durationchange', check);
      resolve();
    };
    const check = () => {
      if (Number.isFinite(video.duration) && video.duration > 0.05) finish();
    };
    const timer = window.setTimeout(finish, 2500);
    video.addEventListener('timeupdate', check);
    video.addEventListener('durationchange', check);
    try {
      video.currentTime = 1e7;
    } catch {
      finish();
    }
  });

  if (Number.isFinite(video.duration) && video.duration > 0.05) {
    try {
      video.currentTime = 0;
    } catch {
      /* ignore */
    }
    return video.duration;
  }
  throw new Error('The video duration could not be read. Try an MP4 file.');
}

async function seekVideo(video: HTMLVideoElement, timestamp: number) {
  if (Math.abs(video.currentTime - timestamp) < 0.02 && video.readyState >= 2) return;
  const seeked = waitForMediaEvent(video, 'seeked');
  video.currentTime = Math.max(0, timestamp);
  await seeked;
  // Some browsers fire seeked just before the new frame is paintable.
  if (video.readyState < 2) await waitForMediaEvent(video, 'loadeddata', 3000).catch(() => {});
}

function averageFeatures(features: SignalFeatures[]): SignalFeatures {
  const keys: (keyof SignalFeatures)[] = [
    'width',
    'height',
    'megapixels',
    'aspectRatio',
    'entropy',
    'detail',
    'sharpness',
    'noiseUniformity',
    'saturation',
    'colorfulness',
    'colorComplexity',
    'channelCorrelation',
    'distinctColors',
  ];
  const result = {} as Record<keyof SignalFeatures, number>;
  for (const key of keys) {
    result[key] = features.reduce((acc, item) => acc + item[key], 0) / features.length;
  }
  return result;
}

export async function analyzeVideoFile(
  file: File,
  options: {
    mode?: AnalysisMode;
    source?: AnalysisRecord['source'];
    filename?: string;
    knownDuration?: number;
    onProgress?: (done: number, total: number) => void;
  } = {},
): Promise<AnalysisRecord> {
  assertFile(file, {
    types: ACCEPTED_VIDEO_TYPES,
    extensions: ACCEPTED_VIDEO_EXTENSIONS,
    maxBytes: MEDIA_LIMITS.videoBytes,
    isAccepted: isAcceptedVideo,
    label: 'Video',
  });

  const mode = options.mode ?? 'heuristic';
  const filename = options.filename ?? file.name;
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  video.src = url;

  try {
    await waitForMediaEvent(video, 'loadeddata');
    const duration = await resolveVideoDuration(video, options.knownDuration);
    if (duration > MEDIA_LIMITS.videoSeconds + 0.5) {
      throw new Error(`Videos longer than ${MEDIA_LIMITS.videoSeconds} seconds are not supported in the browser.`);
    }
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    if (!videoWidth || !videoHeight) throw new Error('The video has no readable picture track.');

    const sampleCount = MEDIA_LIMITS.sampledFrames;
    const start = Math.max(0, Math.min(duration * 0.05, 0.3));
    const end = Math.max(start, duration * 0.95);
    const timestamps = Array.from({ length: sampleCount }, (_, index) =>
      start + ((end - start) * index) / (sampleCount - 1),
    );

    const featuresList: SignalFeatures[] = [];
    const probabilities: number[] = [];
    let thumbnail: string | undefined;

    for (let index = 0; index < sampleCount; index += 1) {
      const timestamp = timestamps[index];
      await seekVideo(video, timestamp);
      const frameCanvas = drawImageToAnalysisCanvas(video, videoWidth, videoHeight, 512);
      const ctx = frameCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas is unavailable in this browser.');
      const frameFeatures = extractFeatures(
        ctx.getImageData(0, 0, frameCanvas.width, frameCanvas.height),
      );
      featuresList.push(frameFeatures);
      probabilities.push(
        mode === 'demo'
          ? demoProbability(`${filename}:${file.size}:frame:${index}`)
          : scoreFeatures(frameFeatures).aiProbability,
      );
      if (index === 0) {
        thumbnail = makeThumbnailFromSource(frameCanvas, frameCanvas.width, frameCanvas.height);
      }
      options.onProgress?.(index + 1, sampleCount);
    }

    const meanAi =
      mode === 'demo'
        ? demoProbability(`${filename}:${file.size}:video`)
        : probabilities.reduce((acc, value) => acc + value, 0) / probabilities.length;
    const probabilitySpread = Math.max(...probabilities) - Math.min(...probabilities);
    const consistency: 'LOW' | 'MODERATE' | 'HIGH' =
      probabilitySpread <= 0.12 ? 'HIGH' : probabilitySpread <= 0.24 ? 'MODERATE' : 'LOW';
    const verdict = verdictFromProbability(meanAi);
    const confidence = clamp(verdict.confidence * (1 - Math.min(0.22, probabilitySpread * 0.45)));
    const suspiciousFrames = probabilities.filter((value) => value >= AI_THRESHOLD).length;

    const average = averageFeatures(featuresList);
    const scored =
      mode === 'demo'
        ? { indicators: [demoIndicator()] }
        : scoreFeatures(average);
    const indicators: Indicator[] = [
      ...scored.indicators,
      {
        label:
          consistency === 'HIGH'
            ? 'Frame signals agree'
            : consistency === 'LOW'
              ? 'Frame signals diverge'
              : 'Mixed frame agreement',
        detail: `The six sampled frames produced synthetic-likelihood scores spanning ${Math.round(probabilitySpread * 100)} points (${consistency.toLowerCase()} temporal agreement).`,
        direction: (consistency === 'HIGH' && meanAi >= 0.5 ? 'ai' : 'neutral') as Indicator['direction'],
        strength: consistency === 'HIGH' ? 0.7 : consistency === 'LOW' ? 0.35 : 0.5,
      },
    ].slice(0, 6);

    const buffer = await file.arrayBuffer();
    const sha256 = await sha256Hex(buffer);
    const framePredictions = timestamps.map((timestamp, index) => ({
      index,
      timestampSeconds: timestamp,
      aiProbability: probabilities[index],
    }));

    return {
      id: uid('vid'),
      createdAt: new Date().toISOString(),
      kind: 'video',
      mediaType: 'video',
      filename,
      mimeType: file.type || 'video/*',
      size: file.size,
      verdict: verdict.verdict,
      label: verdict.label,
      confidence,
      aiProbability: verdict.aiProbability,
      realProbability: verdict.realProbability,
      mode,
      source: options.source ?? 'upload',
      thumbnail,
      indicators,
      explanation:
        (mode === 'demo' ? 'DEMO MODE · simulated result. ' : '') +
        buildMediaExplanation(verdict.verdict, meanAi, indicators, {
          kind: 'video',
          frames: sampleCount,
          consistency,
          spread: probabilitySpread,
        }),
      details: {
        Format: humanFileType(file.type, filename),
        'File size': formatBytes(file.size),
        Duration: `${duration.toFixed(1)} s`,
        'Frames sampled': `${sampleCount} of ${Math.max(1, Math.round(duration * 30))} estimated frames`,
        'Temporal agreement': consistency,
        'Suspicious frames': `${suspiciousFrames} of ${sampleCount}`,
        ...(mode === 'heuristic' ? featureDetails(average) : {}),
        'SHA-256': sha256 || 'Unavailable in this browser context',
      },
      features: mode === 'heuristic' ? average : undefined,
      framePredictions,
      framesAnalyzed: sampleCount,
      suspiciousFrames,
      temporalConsistency: consistency,
      durationSeconds: duration,
      sha256,
      engine:
        mode === 'demo'
          ? 'Demo Mode · simulated result'
          : 'ThreatLens Signal Engine · on-device heuristics v1.0',
    };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/* -------------------------------------------------------------------------- */
/*                              Static file screen                            */
/* -------------------------------------------------------------------------- */

const SUPPORTED_FILES: Record<string, { label: string; extensions: string[] }> = {
  'PDF document': { label: 'PDF document', extensions: ['pdf'] },
  'Word processing': { label: 'Word processing', extensions: ['doc', 'docx', 'odt', 'rtf', 'docm', 'dotx'] },
  'Spreadsheet': { label: 'Spreadsheet', extensions: ['xls', 'xlsx', 'ods', 'csv', 'xlsm'] },
  'Presentation': { label: 'Presentation', extensions: ['ppt', 'pptx', 'odp', 'pptm'] },
  'Plain text / markup': {
    label: 'Plain text / markup',
    extensions: ['txt', 'md', 'json', 'xml', 'html', 'htm', 'css', 'yaml', 'yml', 'log', 'ini', 'svg'],
  },
  'Archive / package': {
    label: 'Archive / package',
    extensions: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'jar', 'apk', 'msix', 'epub'],
  },
  'Executable / library': {
    label: 'Executable / library',
    extensions: ['exe', 'dll', 'sys', 'com', 'scr', 'msi', 'elf', 'bin', 'so', 'dylib', 'class', 'wasm'],
  },
  'Script / installer': {
    label: 'Script / installer',
    extensions: ['js', 'mjs', 'cjs', 'vbs', 'vbe', 'ps1', 'bat', 'cmd', 'hta', 'wsf', 'wsh', 'sh', 'py', 'reg'],
  },
  'Image': {
    label: 'Image',
    extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'ico', 'heic', 'avif'],
  },
  'Video': { label: 'Video', extensions: ['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv', 'ogv', 'mpg', 'mpeg', '3gp'] },
  'Audio': { label: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'wma', 'opus'] },
};

const ALL_SUPPORTED_EXTENSIONS = new Set(
  Object.values(SUPPORTED_FILES).flatMap((group) => group.extensions),
);

export function isSupportedScreenFile(filename: string) {
  return ALL_SUPPORTED_EXTENSIONS.has(extensionOf(filename).replace('.', ''));
}

interface MagicMatch {
  label: string;
  acceptedExtensions: string[];
}

function bytesStartWith(bytes: Uint8Array, signature: number[], offset = 0) {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

function asciiAt(bytes: Uint8Array, offset: number, length: number) {
  return Array.from(bytes.slice(offset, offset + length))
    .map((value) => String.fromCharCode(value))
    .join('');
}

export function detectFileSignature(bytes: Uint8Array): MagicMatch | null {
  if (bytesStartWith(bytes, [0x25, 0x50, 0x44, 0x46])) {
    return { label: 'PDF document', acceptedExtensions: ['pdf'] };
  }
  if (bytesStartWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { label: 'PNG image', acceptedExtensions: ['png'] };
  }
  if (bytesStartWith(bytes, [0xff, 0xd8, 0xff])) {
    return { label: 'JPEG image', acceptedExtensions: ['jpg', 'jpeg'] };
  }
  if (asciiAt(bytes, 0, 6) === 'GIF87a' || asciiAt(bytes, 0, 6) === 'GIF89a') {
    return { label: 'GIF image', acceptedExtensions: ['gif'] };
  }
  if (bytesStartWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || bytesStartWith(bytes, [0x50, 0x4b, 0x05, 0x06])) {
    return {
      label: 'ZIP container',
      acceptedExtensions: ['zip', 'docx', 'xlsx', 'pptx', 'docm', 'xlsm', 'pptm', 'odt', 'ods', 'odp', 'jar', 'apk', 'msix', 'epub'],
    };
  }
  if (bytesStartWith(bytes, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])) {
    return { label: 'RAR archive', acceptedExtensions: ['rar'] };
  }
  if (bytesStartWith(bytes, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) {
    return { label: '7-Zip archive', acceptedExtensions: ['7z'] };
  }
  if (bytesStartWith(bytes, [0x7f, 0x45, 0x4c, 0x46])) {
    return { label: 'ELF executable', acceptedExtensions: ['elf', 'bin', 'so', 'o'] };
  }
  if (bytesStartWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    return { label: 'OLE compound document', acceptedExtensions: ['doc', 'xls', 'ppt', 'msi', 'msg'] };
  }
  if (asciiAt(bytes, 0, 2) === 'MZ') {
    return { label: 'PE executable', acceptedExtensions: ['exe', 'dll', 'sys', 'com', 'scr', 'ocx', 'cpl'] };
  }
  if (bytesStartWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    return { label: 'WebM / Matroska video', acceptedExtensions: ['webm', 'mkv'] };
  }
  if (asciiAt(bytes, 4, 4) === 'ftyp') {
    return { label: 'ISO base media (MP4 / MOV)', acceptedExtensions: ['mp4', 'm4v', 'mov', 'm4a', '3gp'] };
  }
  if (asciiAt(bytes, 0, 3) === 'ID3') {
    return { label: 'MP3 audio', acceptedExtensions: ['mp3'] };
  }
  if (asciiAt(bytes, 0, 4) === 'RIFF' && asciiAt(bytes, 8, 4) === 'WAVE') {
    return { label: 'WAVE audio', acceptedExtensions: ['wav'] };
  }
  if (bytesStartWith(bytes, [0xca, 0xfe, 0xba, 0xbe])) {
    return { label: 'Java class / Mach-O fat binary', acceptedExtensions: ['class', 'jar'] };
  }
  if (bytesStartWith(bytes, [0x00, 0x61, 0x73, 0x6d])) {
    return { label: 'WebAssembly module', acceptedExtensions: ['wasm'] };
  }
  if (bytesStartWith(bytes, [0x1f, 0x8b])) {
    return { label: 'GZIP archive', acceptedExtensions: ['gz', 'tgz'] };
  }
  return null;
}

function byteEntropy(bytes: Uint8Array) {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  for (let index = 0; index < bytes.length; index += 1) counts[bytes[index]] += 1;
  let entropy = 0;
  for (let index = 0; index < 256; index += 1) {
    if (!counts[index]) continue;
    const p = counts[index] / bytes.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function stringsFromBytes(bytes: Uint8Array, limit = 6000) {
  const sampleLength = Math.min(bytes.length, 3_000_000);
  let text = '';
  const chunk = 0x8000;
  for (let offset = 0; offset < sampleLength; offset += chunk) {
    text += String.fromCharCode(...bytes.subarray(offset, Math.min(sampleLength, offset + chunk)));
  }
  const matches = text.match(/[\x20-\x7e]{5,}/g) ?? [];
  const selected = matches.slice(0, limit);
  return { text: selected.join('\n'), count: matches.length };
}

const RISKY_SCRIPT_EXTENSIONS = new Set([
  'js', 'mjs', 'cjs', 'vbs', 'vbe', 'ps1', 'bat', 'cmd', 'hta', 'wsf', 'wsh', 'scr', 'reg',
]);
const EXECUTABLE_EXTENSIONS = new Set([
  'exe', 'dll', 'sys', 'com', 'scr', 'msi', 'apk', 'elf', 'bin', 'jar', 'msix', 'pif', 'class',
]);
const MACRO_EXTENSIONS = new Set(['docm', 'xlsm', 'pptm', 'dotm', 'xlam']);
const DOUBLE_EXTENSION_RE =
  /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|txt|csv|zip|rar|7z)\.(exe|scr|bat|cmd|com|pif|js|vbs|vbe|ps1|hta|jar|apk|msi)$/i;
const STRONG_TOKENS: { token: string; label: string }[] = [
  { token: 'powershell -enc', label: 'Encoded PowerShell command' },
  { token: 'invoke-expression', label: 'PowerShell Invoke-Expression' },
  { token: 'frombase64string', label: 'Base64 decoding call' },
  { token: 'wscript.shell', label: 'Windows Script Host shell call' },
  { token: 'mimikatz', label: 'Credential-dumping tool reference' },
  { token: 'keylogger', label: 'Keylogger reference' },
  { token: 'ransomware', label: 'Ransomware reference' },
  { token: 'shellcode', label: 'Shellcode reference' },
  { token: 'javascript:', label: 'Embedded JavaScript URI' },
  { token: '/openaction', label: 'PDF automatic action' },
  { token: '/launch', label: 'PDF launch action' },
];

export async function analyzeStaticFile(
  file: File,
  options: { source?: AnalysisRecord['source']; filename?: string } = {},
): Promise<AnalysisRecord> {
  if (!file) throw new Error('No file was provided.');
  if (file.size === 0) throw new Error('This file is empty.');
  const filename = options.filename ?? file.name;
  const extension = extensionOf(filename).replace('.', '');
  if (!extension || !ALL_SUPPORTED_EXTENSIONS.has(extension)) {
    throw new Error(
      extension
        ? `.${extension} is not part of the supported static-screening set.`
        : 'The file needs an extension so its type can be screened.',
    );
  }
  if (file.size > MEDIA_LIMITS.fileBytes) {
    throw new Error(`Files are limited to ${formatBytes(MEDIA_LIMITS.fileBytes)} for local screening.`);
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const sha256 = await sha256Hex(buffer);
  const entropy = byteEntropy(bytes);
  const signature = detectFileSignature(bytes);
  const group = Object.values(SUPPORTED_FILES).find((entry) => entry.extensions.includes(extension));
  const groupLabel = group?.label ?? 'Unknown';

  const indicators: Indicator[] = [];
  let riskScore = 0;
  const flag = (strength: number, label: string, detail: string) => {
    indicators.push({ label, detail, direction: 'risk', strength: clamp(strength) });
    riskScore += strength >= 0.85 ? 2 : 1;
  };

  if (signature) {
    const matches = signature.acceptedExtensions.includes(extension);
    if (matches) {
      indicators.push({
        label: 'File signature matches extension',
        detail: `The opening bytes identify a ${signature.label}, consistent with .${extension}.`,
        direction: 'neutral',
        strength: 0.55,
      });
    } else {
      flag(
        0.95,
        'Extension does not match the file signature',
        `The file is named .${extension} but its opening bytes identify a ${signature.label}. Renamed or double-extension files deserve a closer look.`,
      );
    }
  } else {
    indicators.push({
      label: 'No binary signature detected',
      detail: 'The opening bytes do not match a known executable, archive, document or media signature.',
      direction: 'neutral',
      strength: 0.4,
    });
  }

  if (DOUBLE_EXTENSION_RE.test(filename)) {
    flag(0.95, 'Double extension', 'The filename ends in a document or archive extension followed by a script/executable extension.');
  }
  if (MACRO_EXTENSIONS.has(extension)) {
    flag(0.8, 'Macro-enabled document', `.${extension} files can contain embedded macros. Only static structure was inspected.`);
  }
  if (RISKY_SCRIPT_EXTENSIONS.has(extension)) {
    flag(0.75, 'Scriptable file type', `.${extension} files contain instructions that can run when opened. This screen never executes them.`);
  }
  if (EXECUTABLE_EXTENSIONS.has(extension) && extension !== 'class') {
    indicators.push({
      label: 'Executable or installable container',
      detail: `.${extension} files can execute code or install software. No sandbox detonation was performed.`,
      direction: 'risk',
      strength: 0.6,
    });
    riskScore += 1;
  }

  const compressedType =
    ['zip', 'rar', '7z', 'gz', 'bz2', 'xz', 'tar', 'tgz', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mov', 'mkv', 'avi', 'mp3', 'flac', 'apk', 'jar', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'].includes(extension) ||
    ['ZIP container', 'OLE compound document', 'ISO base media (MP4 / MOV)', 'WebM / Matroska video'].includes(signature?.label ?? '');
  if (entropy > 7.25 && !compressedType) {
    flag(
      0.85,
      'High byte entropy',
      `Shannon entropy is ${entropy.toFixed(2)} bits/byte. Packed or encrypted content can look like this in a file type that is normally compressible.`,
    );
  } else if (entropy > 7.65) {
    indicators.push({
      label: 'Dense compressed payload',
      detail: `Entropy is ${entropy.toFixed(2)} bits/byte, which is expected for already-compressed media or archives.`,
      direction: 'neutral',
      strength: 0.35,
    });
  }

  const strings = stringsFromBytes(bytes);
  const urlMatches = strings.text.match(/https?:\/\/[^\s"'<>]+/gi) ?? [];
  const uniqueUrls = [...new Set(urlMatches.map((url) => url.replace(/[),.;]+$/, '')))].slice(0, 12);
  const domains = [...new Set(uniqueUrls.map((url) => { try { return new URL(url).hostname; } catch { return ''; } }).filter(Boolean))];
  if (uniqueUrls.length > 0) {
    const embeddedInCode = RISKY_SCRIPT_EXTENSIONS.has(extension) || EXECUTABLE_EXTENSIONS.has(extension) || ['html', 'htm', 'svg', 'pdf'].includes(extension);
    if (embeddedInCode) {
      flag(
        0.85,
        'Embedded URLs in an active file type',
        `${uniqueUrls.length} URL${uniqueUrls.length === 1 ? '' : 's'} found in strings (${domains.slice(0, 4).join(', ')}). Active file types with embedded links warrant review before opening.`,
      );
    } else {
      indicators.push({
        label: 'Embedded URLs found',
        detail: `${uniqueUrls.length} unique URL${uniqueUrls.length === 1 ? '' : 's'} appeared in readable strings (${domains.slice(0, 4).join(', ') || 'domains hidden'}).`,
        direction: 'neutral',
        strength: 0.45,
      });
    }
  }

  const lowerStrings = strings.text.toLowerCase();
  const matchedTokens = STRONG_TOKENS.filter(({ token }) => lowerStrings.includes(token));
  for (const match of matchedTokens.slice(0, 2)) {
    flag(0.95, match.label, 'A high-signal keyword was found in the readable strings of the file.');
  }

  const suspicious = riskScore >= 2;
  const verdict: Verdict = suspicious ? 'SUSPICIOUS' : 'NO_KNOWN_THREAT';
  const riskLabels = indicators.filter((item) => item.direction === 'risk');
  if (!suspicious) {
    indicators.unshift({
      label: 'No static risk rules triggered',
      detail: 'Hashes, signature, entropy and readable strings did not combine into a suspicious pattern. This is not a guarantee of safety.',
      direction: 'neutral',
      strength: 0.5,
    });
  }

  let explanation: string;
  if (suspicious) {
    explanation = `${riskLabels.length} static risk signal${riskLabels.length === 1 ? '' : 's'} contributed to this result: ${riskLabels
      .map((item) => item.label.toLowerCase())
      .join(', ')}. The file was hashed and inspected in your browser and was never executed. Static rules can miss novel or obfuscated threats — treat this as triage, not a safety verdict.`;
  } else if (EXECUTABLE_EXTENSIONS.has(extension) || RISKY_SCRIPT_EXTENSIONS.has(extension)) {
    explanation = `No combination of static risk rules reached the suspicious threshold, but .${extension} files can carry executable behaviour that static inspection cannot observe. The file was never run. Open it only if you trust its source.`;
  } else {
    explanation = `The opening bytes, extension, byte entropy and readable strings did not trigger a suspicious combination. ThreatLens checked this file locally without executing it. No signature-based screen can guarantee safety — treat this as evidence-based triage.`;
  }

  return {
    id: uid('file'),
    createdAt: new Date().toISOString(),
    kind: 'file',
    filename,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    verdict,
    label: VERDICT_META[verdict].label,
    mode: 'heuristic',
    source: options.source ?? 'upload',
    indicators,
    explanation,
    details: {
      Format: groupLabel,
      'Declared type': file.type || 'Not provided by the browser',
      'Detected signature': signature?.label ?? 'None recognised',
      'File size': formatBytes(file.size),
      'Byte entropy': `${entropy.toFixed(2)} bits/byte`,
      'Readable strings': `${strings.count.toLocaleString()} sequences (first 6,000 sampled)`,
      'Embedded URLs': String(uniqueUrls.length),
      'SHA-256': sha256 || 'Unavailable in this browser context',
    },
    sha256,
    engine: 'ThreatLens Static File Screen · on-device rules v1.0',
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Formatters                                 */
/* -------------------------------------------------------------------------- */

export function resultSummaryForFile(record: AnalysisRecord) {
  return {
    size: formatBytes(record.size),
    created: new Date(record.createdAt).toLocaleString(),
  };
}

export interface UrlSafetyResult {
  url: string;
  verdict: 'SAFE' | 'SUSPICIOUS' | 'UNSAFE';
  riskScore: number;
  reasons: string[];
}

const SUSPICIOUS_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.zip', '.mov', '.xyz', '.top', '.work', '.click'];
const URL_SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rb.gy'];
const PHISHING_TOKENS = ['login', 'verify', 'secure', 'update', 'wallet', 'bank', 'signin', 'account', 'confirm', 'password'];

export function analyzeUrlSafety(rawUrl: string): UrlSafetyResult {
  const trimmed = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      url: trimmed,
      verdict: 'UNSAFE',
      riskScore: 90,
      reasons: ['Invalid or malformed URL syntax.'],
    };
  }

  let risk = 0;
  const reasons: string[] = [];
  const host = parsed.hostname.toLowerCase();

  if (parsed.protocol === 'http:') {
    risk += 25;
    reasons.push('Uses unencrypted HTTP instead of HTTPS.');
  } else {
    reasons.push('Uses encrypted HTTPS transport.');
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
    risk += 40;
    reasons.push('Uses a raw IP address instead of a domain name.');
  }

  if (host.includes('xn--')) {
    risk += 35;
    reasons.push('Contains punycode (xn--) which can be used for homograph spoofing.');
  }

  if (SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld))) {
    risk += 25;
    reasons.push('Uses a high-abuse top-level domain.');
  }

  if (URL_SHORTENERS.some((s) => host === s || host.endsWith(`.${s}`))) {
    risk += 20;
    reasons.push('Uses a URL shortener that hides the final destination.');
  }

  if (parsed.username || parsed.password || trimmed.includes('@')) {
    risk += 35;
    reasons.push('Contains embedded @ credentials in the URL.');
  }

  const subdomainCount = Math.max(0, host.split('.').length - 2);
  if (subdomainCount >= 3) {
    risk += 20;
    reasons.push(`Has ${subdomainCount} subdomains, which is common in phishing links.`);
  }

  const fullLower = parsed.href.toLowerCase();
  const matchedTokens = PHISHING_TOKENS.filter((t) => fullLower.includes(t));
  if (matchedTokens.length >= 2) {
    risk += 25;
    reasons.push(`Contains multiple credential/urgency keywords (${matchedTokens.slice(0, 3).join(', ')}).`);
  }

  const riskScore = Math.min(100, risk);
  const verdict: UrlSafetyResult['verdict'] =
    riskScore >= 55 ? 'UNSAFE' : riskScore >= 25 ? 'SUSPICIOUS' : 'SAFE';

  return { url: parsed.href, verdict, riskScore, reasons };
}

export function estimateDocumentAiPercentage(text: string): number | null {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 120) return null;

  const sentences = cleaned
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  if (sentences.length < 3) return null;

  const lengths = sentences.map((s) => s.split(/\s+/).length);
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance =
    lengths.reduce((acc, len) => acc + Math.pow(len - mean, 2), 0) / lengths.length;
  const stdDev = Math.sqrt(variance);

  // Low burstiness (uniform sentence length) is a common synthetic-text signal
  const uniformityScore = Math.max(0, Math.min(1, 1 - stdDev / 12));

  const words = cleaned.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  const uniqueRatio = words.length > 0 ? new Set(words).size / words.length : 0.5;
  const repetitionScore = Math.max(0, Math.min(1, (0.65 - uniqueRatio) * 2));

  const aiMarkers = [
    'furthermore',
    'moreover',
    'in conclusion',
    'it is important to note',
    'delve into',
    'comprehensive',
    'leveraging',
    'tapestry',
  ];
  const lower = cleaned.toLowerCase();
  const markerHits = aiMarkers.filter((m) => lower.includes(m)).length;
  const markerScore = Math.min(1, markerHits * 0.22);

  const combined = uniformityScore * 0.45 + repetitionScore * 0.3 + markerScore * 0.25;
  return Math.round(Math.max(5, Math.min(95, combined * 100)));
}
