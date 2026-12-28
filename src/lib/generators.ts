import { ASPECT_RATIOS, IMAGE_STYLES, VIDEO_RATIOS } from './constants';
import { clamp, hashString, mulberry32 } from './utils';

export type ImageStyleId = (typeof IMAGE_STYLES)[number]['id'];

export type Motif = 'city' | 'ocean' | 'landscape' | 'space' | 'abstract' | 'aurora';

type Palette = readonly [string, string, string, string, string];

const STYLE_PALETTES: Record<ImageStyleId, Palette> = {
  photorealistic: ['#07131f', '#12476a', '#e6844f', '#ffd09a', '#83d9ed'],
  cinematic: ['#030b14', '#0d4158', '#ef5d3b', '#ffd28b', '#5de4ff'],
  anime: ['#10255c', '#3157b7', '#ff5c9a', '#ffc66d', '#8fe9ff'],
  '3d-render': ['#0b0924', '#4b35ca', '#f363ff', '#61e8ff', '#ffd166'],
  noir: ['#07080b', '#23262f', '#e9e2d2', '#88919d', '#7ad9e8'],
  watercolor: ['#efe5d8', '#7ca5b9', '#d67d70', '#e9bb67', '#47615c'],
  minimal: ['#efeae0', '#17181d', '#ce4f37', '#b4b0a6', '#30465d'],
};

const PROMPT_PALETTES: { pattern: RegExp; palette: Palette }[] = [
  {
    pattern: /neon|cyber|tokyo|night city|rain-soaked|electric|taxi/i,
    palette: ['#050313', '#22105a', '#ff3da5', '#55e6ff', '#ffd166'],
  },
  {
    pattern: /ocean|sea|water|wave|lake|lighthouse|harbou?r|coast|beach|island/i,
    palette: ['#061526', '#0e506f', '#31b7c8', '#f4d5a1', '#ffe9b8'],
  },
  {
    pattern: /forest|cobalt|valley|mountain|nature|garden|greenhouse|emerald/i,
    palette: ['#071511', '#1e4b3c', '#80b878', '#efc68c', '#c9f3df'],
  },
  {
    pattern: /space|galaxy|nebula|planet|orbit|orbital|astronaut|cosmos|probe|solar system/i,
    palette: ['#05040f', '#27135d', '#7638dc', '#ff65c4', '#6ce9ff'],
  },
  {
    pattern: /desert|salt|dune|dusk|sunset|sunrise|brutalist|paper|amber/i,
    palette: ['#190c16', '#6d2644', '#ff784d', '#ffc681', '#3a1a45'],
  },
];

const DARK_STYLES = new Set<ImageStyleId>(['photorealistic', 'cinematic', 'anime', '3d-render']);

export function paletteFor(prompt: string, style: ImageStyleId): Palette {
  if (!DARK_STYLES.has(style)) return STYLE_PALETTES[style];
  return PROMPT_PALETTES.find((entry) => entry.pattern.test(prompt))?.palette ?? STYLE_PALETTES[style];
}

export function detectMotif(prompt: string): Motif {
  if (/city|cyber|neon|street|tokyo|skyline|urban|futuri|taxi|library|book/i.test(prompt)) return 'city';
  if (/ocean|sea\b|water|wave|lake|lighthouse|harbou?r|coast|beach|island|mirror/i.test(prompt)) return 'ocean';
  if (/space|galaxy|nebula|planet|orbit|orbital|astronaut|cosmos|probe|greenhouse/i.test(prompt)) return 'space';
  if (/mountain|forest|valley|nature|landscape|desert|salt|dune|dusk|observatory|highway|basalt|cobalt|garden/i.test(prompt)) return 'landscape';
  if (/glass|abstract|geometric|paper|unfold|floating|brutalist|ribbon|orb/i.test(prompt)) return 'abstract';
  return 'aurora';
}

function rgba(hex: string, alpha: number) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((char) => char + char).join('') : clean;
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function linear(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: [number, string][],
) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  return gradient;
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, radius));
  gradient.addColorStop(0, rgba(color, alpha));
  gradient.addColorStop(0.45, rgba(color, alpha * 0.4));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, radius), 0, Math.PI * 2);
  ctx.fill();
}

function cloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  glow(ctx, 0, 0, rx, color, alpha);
  ctx.restore();
}

function coverImage(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
) {
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  ctx.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function addGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
  strength: number,
) {
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (!tctx) return;
  const imageData = tctx.createImageData(tile.width, tile.height);
  const rng = mulberry32(seed);
  for (let i = 0; i < imageData.data.length; i += 4) {
    const value = Math.floor(70 + rng() * 116);
    imageData.data[i] = value;
    imageData.data[i + 1] = value;
    imageData.data[i + 2] = value;
    imageData.data[i + 3] = Math.round(strength * 255);
  }
  tctx.putImageData(imageData, 0, 0);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function addVignette(ctx: CanvasRenderingContext2D, width: number, height: number, strength: number) {
  const gradient = ctx.createRadialGradient(
    width * 0.5,
    height * 0.46,
    Math.min(width, height) * 0.24,
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.62,
  );
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(0.68, rgba('#000000', strength * 0.12));
  gradient.addColorStop(1, rgba('#000000', strength));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawBrandMark(ctx: CanvasRenderingContext2D, width: number, height: number, label: string) {
  const pad = Math.max(16, Math.min(width, height) * 0.036);
  const fontSize = Math.max(10, Math.round(Math.min(width, height) * 0.0115));
  ctx.save();
  ctx.font = `600 ${fontSize}px "Space Grotesk", "Manrope", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText(label, width - pad, height - pad);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(width - pad - fontSize * 1.5, height - pad - fontSize * 1.45, fontSize * 1.1, 1);
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/*                          Static concept illustrations                      */
/* -------------------------------------------------------------------------- */

function drawCity(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  rng: () => number,
  style: ImageStyleId,
) {
  const horizon = height * (0.62 + rng() * 0.035);
  ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, [
    [0, palette[0]],
    [0.55, palette[1]],
    [0.86, rgba(palette[2], 0.8)],
    [1, rgba(palette[3], 0.9)],
  ]);
  ctx.fillRect(0, 0, width, horizon + 2);

  const sunX = width * (0.43 + rng() * 0.24);
  const sunY = horizon * (0.72 + rng() * 0.08);
  const sunRadius = Math.min(width, height) * (0.11 + rng() * 0.05);
  glow(ctx, sunX, sunY, sunRadius * 3.4, palette[2], 0.36);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.clip();
  const sunGradient = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
  sunGradient.addColorStop(0, palette[4]);
  sunGradient.addColorStop(0.45, palette[3]);
  sunGradient.addColorStop(1, palette[2]);
  ctx.fillStyle = sunGradient;
  ctx.fillRect(sunX - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);
  if (style !== 'photorealistic') {
    for (let i = 0; i < 7; i += 1) {
      const y = sunY + sunRadius * 0.08 + i * sunRadius * 0.16;
      ctx.fillStyle = rgba(palette[0], 0.55 - i * 0.045);
      ctx.fillRect(sunX - sunRadius, y, sunRadius * 2, sunRadius * (0.025 + i * 0.007));
    }
  }
  ctx.restore();

  for (let i = 0; i < 4; i += 1) {
    cloud(
      ctx,
      width * rng(),
      height * (0.1 + rng() * 0.28),
      width * (0.16 + rng() * 0.22),
      height * (0.022 + rng() * 0.018),
      palette[3],
      0.1 + rng() * 0.08,
    );
  }

  const layers = style === 'minimal' ? 2 : 3;
  for (let layer = 0; layer < layers; layer += 1) {
    const depth = layer / (layers - 1);
    const maxHeight = height * (0.16 + depth * 0.14);
    let x = -width * 0.03;
    while (x < width) {
      const bw = width * (0.036 + rng() * 0.058) * (1 - depth * 0.18);
      const bh = maxHeight * (0.32 + rng() * 0.7);
      const top = horizon - bh;
      const topColor = layer === 0 ? palette[1] : palette[0];
      ctx.fillStyle = linear(ctx, 0, top, 0, horizon, [
        [0, rgba(topColor, 0.92)],
        [0.78, rgba(palette[0], 0.98)],
        [1, rgba('#02030a', 1)],
      ]);
      ctx.fillRect(x, top, bw, bh);
      if (rng() < 0.4) {
        ctx.fillStyle = rgba(palette[0], 0.95);
        ctx.fillRect(x + bw * 0.18, top - bh * 0.09, bw * 0.24, bh * 0.09);
        ctx.fillRect(x + bw * 0.66, top - bh * 0.16, Math.max(1, width * 0.002), bh * 0.16);
      }
      const cols = Math.max(1, Math.floor(bw / (width * 0.012)));
      const rows = Math.max(1, Math.floor(bh / (height * 0.022)));
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          if (rng() > 0.3 + depth * 0.08) continue;
          const warm = rng() > 0.45;
          ctx.fillStyle = rgba(warm ? palette[3] : palette[4], 0.55 + rng() * 0.4);
          ctx.fillRect(
            x + (col + 0.3) * (bw / cols),
            top + (row + 0.32) * (bh / rows),
            Math.max(1.2, (bw / cols) * 0.38),
            Math.max(1.5, (bh / rows) * 0.3),
          );
        }
      }
      x += bw + width * (0.005 + rng() * 0.018);
    }
  }

  ctx.fillStyle = linear(ctx, 0, horizon - height * 0.025, 0, horizon + height * 0.035, [
    [0, rgba(palette[3], 0)],
    [0.5, rgba(palette[3], 0.12)],
    [1, rgba(palette[3], 0)],
  ]);
  ctx.fillRect(0, horizon - height * 0.025, width, height * 0.06);

  ctx.fillStyle = linear(ctx, 0, horizon, 0, height, [
    [0, palette[1]],
    [0.36, palette[0]],
    [1, '#02030a'],
  ]);
  ctx.fillRect(0, horizon, width, height - horizon);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizon, width, height - horizon);
  ctx.clip();
  const vanishingX = width * 0.5;
  for (let i = -10; i <= 10; i += 1) {
    const bottomX = vanishingX + (i / 10) * width * 0.85;
    const topX = vanishingX + (i / 10) * width * 0.1;
    ctx.strokeStyle = rgba(i % 2 === 0 ? palette[2] : palette[3], 0.2 + Math.abs(i) * 0.006);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(topX, horizon);
    ctx.lineTo(bottomX, height);
    ctx.stroke();
  }
  for (let i = 1; i <= 14; i += 1) {
    const t = i / 14;
    const y = horizon + (height - horizon) * t * t;
    ctx.strokeStyle = rgba(palette[2], 0.13 + t * 0.16);
    ctx.lineWidth = 1 + t * 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i += 1) {
    const t = (i + 1) / 27;
    const y = horizon + (height - horizon) * t * t;
    const spread = width * (0.03 + t * 0.1);
    ctx.fillStyle = rgba(i % 3 === 0 ? palette[4] : palette[3], 0.12 + rng() * 0.24);
    ctx.fillRect(sunX - spread * (0.3 + rng() * 0.7), y, spread * (0.4 + rng()), Math.max(1, t * 2.2));
  }
  ctx.restore();

  // Light trails add motion without needing a moving scene.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 2; i += 1) {
    const y = horizon + (height - horizon) * (0.22 + i * 0.24);
    ctx.strokeStyle = rgba(i === 0 ? palette[2] : palette[4], 0.55);
    ctx.lineWidth = Math.max(1.5, height * 0.003);
    ctx.beginPath();
    ctx.moveTo(width * (0.08 + rng() * 0.2), y);
    ctx.lineTo(width * (0.5 + rng() * 0.4), y - height * 0.01);
    ctx.stroke();
    glow(ctx, width * 0.8, y - height * 0.008, height * 0.012, '#ffffff', 0.7);
  }
  ctx.restore();
}

function drawOcean(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  rng: () => number,
  style: ImageStyleId,
) {
  const horizon = height * (0.5 + rng() * 0.05);
  ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, [
    [0, palette[0]],
    [0.52, palette[1]],
    [0.84, rgba(palette[2], 0.78)],
    [1, rgba(palette[3], 0.95)],
  ]);
  ctx.fillRect(0, 0, width, horizon + 2);

  const sunX = width * (0.32 + rng() * 0.36);
  const sunY = horizon * (0.72 + rng() * 0.1);
  const sunRadius = Math.min(width, height) * (0.085 + rng() * 0.04);
  glow(ctx, sunX, sunY, sunRadius * 4.5, palette[3], 0.35);
  ctx.fillStyle = linear(ctx, 0, sunY - sunRadius, 0, sunY + sunRadius, [
    [0, palette[4]],
    [0.55, palette[3]],
    [1, palette[2]],
  ]);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 6; i += 1) {
    cloud(
      ctx,
      width * rng(),
      horizon * (0.16 + rng() * 0.55),
      width * (0.16 + rng() * 0.26),
      height * (0.02 + rng() * 0.025),
      i % 2 ? palette[3] : palette[4],
      0.09 + rng() * 0.09,
    );
  }

  // Distant headland.
  const landRng = mulberry32(Math.floor(rng() * 1_000_000));
  ctx.fillStyle = rgba(palette[0], 0.85);
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= width; x += width / 48) {
    const ridge = Math.sin(x * 0.006 + landRng() * 0.6) * height * 0.018 + landRng() * height * 0.013;
    ctx.lineTo(x, horizon - ridge - height * 0.004);
  }
  ctx.lineTo(width, horizon + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = linear(ctx, 0, horizon, 0, height, [
    [0, rgba(palette[1], 0.96)],
    [0.3, palette[1]],
    [0.72, palette[0]],
    [1, '#02050c'],
  ]);
  ctx.fillRect(0, horizon, width, height - horizon);
  ctx.fillStyle = rgba(palette[3], 0.18);
  ctx.fillRect(0, horizon, width, Math.max(1, height * 0.0025));

  // Sun path across the water.
  for (let i = 0; i < 58; i += 1) {
    const t = i / 58;
    const y = horizon + (height - horizon) * t ** 1.45;
    const spread = width * (0.018 + t * 0.11);
    const segmentWidth = spread * (0.3 + rng() * 0.8);
    const x = sunX - segmentWidth / 2 + (rng() - 0.5) * spread * 1.8;
    ctx.fillStyle = rgba(i % 3 === 0 ? palette[4] : palette[3], (0.15 + rng() * 0.4) * (1 - t * 0.35));
    ctx.fillRect(x, y, Math.max(2, segmentWidth), Math.max(1, height * (0.0014 + t * 0.003)));
  }

  const waveCount = style === 'minimal' ? 4 : 9;
  for (let k = 0; k < waveCount; k += 1) {
    const depth = k / waveCount;
    const baseY = horizon + (height - horizon) * (0.12 + depth * 0.8);
    const amp = height * (0.004 + depth * 0.022);
    const freq = 0.006 + depth * 0.007;
    const phase = rng() * Math.PI * 2;
    ctx.strokeStyle = rgba(k % 2 ? palette[3] : palette[4], 0.13 + depth * 0.25);
    ctx.lineWidth = Math.max(1, 0.6 + depth * 3.2);
    ctx.beginPath();
    for (let x = -20; x <= width + 20; x += Math.max(6, width / 120)) {
      const y = baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 0.45 + phase) * amp * 0.4;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Foreground wave with a crisp lip.
  ctx.fillStyle = linear(ctx, 0, height * 0.8, 0, height, [
    [0, rgba(palette[0], 0.4)],
    [1, rgba('#02040a', 1)],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += width / 70) {
    const y =
      height * 0.86 +
      Math.sin(x * 0.008 + rng() * 0.02) * height * 0.035 +
      Math.sin(x * 0.02) * height * 0.012;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(palette[4], 0.36);
  ctx.lineWidth = Math.max(1.5, height * 0.0025);
  ctx.beginPath();
  for (let x = 0; x <= width; x += width / 70) {
    const y = height * 0.86 + Math.sin(x * 0.008) * height * 0.035 + Math.sin(x * 0.02) * height * 0.012;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function ridgeY(x: number, width: number, height: number, layer: number, phase: number) {
  const t = x / width;
  const base = height * (0.62 - layer * 0.075);
  const amplitude = height * (0.09 + layer * 0.055);
  return (
    base -
    (Math.sin(t * (5 + layer * 2.1) + phase) * 0.55 + Math.sin(t * 13 + phase * 2) * 0.2 + 0.25) *
      amplitude
  );
}

function drawLandscape(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  rng: () => number,
  style: ImageStyleId,
  prompt: string,
) {
  const horizon = height * 0.68;
  const sunX = width * (0.35 + rng() * 0.3);
  const sunY = height * (0.42 + rng() * 0.13);
  const sunRadius = Math.min(width, height) * (0.07 + rng() * 0.035);
  ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, [
    [0, palette[0]],
    [0.42, palette[1]],
    [0.78, rgba(palette[2], 0.75)],
    [1, rgba(palette[3], 0.95)],
  ]);
  ctx.fillRect(0, 0, width, horizon + 2);
  glow(ctx, sunX, sunY, sunRadius * 4.2, palette[3], 0.34);
  ctx.fillStyle = linear(ctx, 0, sunY - sunRadius, 0, sunY + sunRadius, [
    [0, '#fff4d8'],
    [0.55, palette[3]],
    [1, palette[2]],
  ]);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 5; i += 1) {
    cloud(
      ctx,
      width * rng(),
      horizon * (0.14 + rng() * 0.42),
      width * (0.14 + rng() * 0.22),
      height * (0.018 + rng() * 0.018),
      i % 2 ? palette[3] : palette[2],
      0.1 + rng() * 0.08,
    );
  }

  const flat = /desert|salt|dune|beach|highway|flat/i.test(prompt);
  const layers = style === 'minimal' ? 3 : flat ? 3 : 5;
  for (let layer = 0; layer < layers; layer += 1) {
    const phase = 0.6 + layer * 0.72 + rng() * 0.5;
    const flatten = flat ? 0.45 : 1;
    ctx.beginPath();
    ctx.moveTo(0, horizon + height * 0.2);
    for (let x = 0; x <= width; x += width / 90) {
      const y = horizon - (horizon - ridgeY(x, width, height, layer, phase)) * flatten;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const top = horizon - height * (0.12 + layer * 0.04);
    ctx.fillStyle = linear(ctx, 0, top, 0, horizon + height * 0.05, [
      [0, rgba(layer % 2 ? palette[2] : palette[1], 0.82)],
      [0.42, rgba(palette[1], 0.9)],
      [1, rgba(palette[0], 1)],
    ]);
    ctx.fill();
    // Lit ridge edge.
    ctx.strokeStyle = rgba(palette[3], 0.17 + layer * 0.035);
    ctx.lineWidth = Math.max(1, height * 0.0014);
    ctx.stroke();
  }

  // Valley mist.
  ctx.fillStyle = linear(ctx, 0, horizon - height * 0.08, 0, horizon + height * 0.05, [
    [0, rgba(palette[3], 0)],
    [0.5, rgba(palette[3], 0.14)],
    [1, rgba(palette[3], 0)],
  ]);
  ctx.fillRect(0, horizon - height * 0.08, width, height * 0.13);

  // Foreground silhouettes.
  ctx.fillStyle = linear(ctx, 0, horizon + height * 0.02, 0, height, [
    [0, rgba(palette[0], 0.92)],
    [1, '#02040a'],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += width / 64) {
    const y =
      horizon +
      height * 0.13 +
      Math.sin(x * 0.008 + 1.7) * height * 0.022 +
      Math.sin(x * 0.021 + 0.4) * height * 0.008;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  if (!flat) {
    const treeCount = style === 'minimal' ? 7 : 24;
    const treeRng = mulberry32(Math.floor(rng() * 100_000));
    for (let i = 0; i < treeCount; i += 1) {
      const x = (i + treeRng()) * (width / treeCount);
      const base = height * (0.91 + treeRng() * 0.07);
      const treeHeight = height * (0.035 + treeRng() * 0.085);
      const treeWidth = treeHeight * (0.25 + treeRng() * 0.12);
      ctx.fillStyle = rgba('#02040a', 0.92);
      for (let tier = 0; tier < 3; tier += 1) {
        const top = base - treeHeight + tier * treeHeight * 0.22;
        const tierWidth = treeWidth * (0.45 + tier * 0.3);
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x + tierWidth, top + treeHeight * 0.44);
        ctx.lineTo(x - tierWidth, top + treeHeight * 0.44);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(x - treeWidth * 0.06, base - treeHeight * 0.1, treeWidth * 0.12, treeHeight * 0.3);
    }
  } else {
    for (let i = 0; i < 12; i += 1) {
      const y = horizon + height * (0.08 + i * 0.018);
      ctx.strokeStyle = rgba(palette[3], 0.08 + i * 0.01);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width * 0.15, y);
      ctx.lineTo(width * (0.6 + rng() * 0.25), y);
      ctx.stroke();
    }
  }
}

function drawSpace(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  rng: () => number,
  style: ImageStyleId,
) {
  ctx.fillStyle = linear(ctx, 0, 0, width, height, [
    [0, '#02030b'],
    [0.45, palette[0]],
    [1, palette[1]],
  ]);
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 5; i += 1) {
    glow(
      ctx,
      width * rng(),
      height * rng(),
      Math.max(width, height) * (0.2 + rng() * 0.3),
      i % 2 ? palette[2] : palette[1],
      0.2 + rng() * 0.17,
    );
  }
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i += 1) {
    const y = height * rng();
    ctx.fillStyle = linear(ctx, 0, y - height * 0.1, width, y + height * 0.1, [
      [0, rgba(palette[2], 0)],
      [0.5, rgba(i % 2 ? palette[3] : palette[4], 0.16)],
      [1, rgba(palette[2], 0)],
    ]);
    ctx.fillRect(0, y - height * 0.1, width, height * 0.2);
  }
  ctx.restore();

  const starCount = style === 'minimal' ? 110 : 360;
  for (let i = 0; i < starCount; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const radius = rng() ** 2.6 * Math.min(width, height) * 0.0024 + 0.45;
    ctx.fillStyle = rgba(i % 5 === 0 ? palette[4] : i % 7 === 0 ? palette[3] : '#ffffff', 0.3 + rng() * 0.7);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    if (i % 47 === 0 && radius > 1.4) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - radius * 5, y);
      ctx.lineTo(x + radius * 5, y);
      ctx.moveTo(x, y - radius * 5);
      ctx.lineTo(x, y + radius * 5);
      ctx.stroke();
    }
  }

  const planetX = width * (0.6 + rng() * 0.12);
  const planetY = height * (0.5 + rng() * 0.08);
  const planetRadius = Math.min(width, height) * (0.18 + rng() * 0.06);
  const ringRotation = -0.36 + rng() * 0.2;
  const ringDepth = 0.3 + rng() * 0.1;
  glow(ctx, planetX, planetY, planetRadius * 2.5, palette[2], 0.24);

  ctx.save();
  ctx.translate(planetX, planetY);
  ctx.rotate(ringRotation);
  ctx.scale(1, ringDepth);
  ctx.strokeStyle = rgba(palette[3], 0.45);
  ctx.lineWidth = planetRadius * 0.11;
  ctx.beginPath();
  ctx.arc(0, 0, planetRadius * 1.72, Math.PI * 0.05, Math.PI * 0.95);
  ctx.stroke();
  ctx.strokeStyle = rgba(palette[4], 0.25);
  ctx.lineWidth = planetRadius * 0.035;
  ctx.beginPath();
  ctx.arc(0, 0, planetRadius * 2.0, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(planetX, planetY, planetRadius, 0, Math.PI * 2);
  ctx.clip();
  const planetGradient = ctx.createRadialGradient(
    planetX - planetRadius * 0.42,
    planetY - planetRadius * 0.46,
    planetRadius * 0.05,
    planetX,
    planetY,
    planetRadius * 1.15,
  );
  planetGradient.addColorStop(0, palette[4]);
  planetGradient.addColorStop(0.32, palette[2]);
  planetGradient.addColorStop(0.74, palette[1]);
  planetGradient.addColorStop(1, '#02030a');
  ctx.fillStyle = planetGradient;
  ctx.fillRect(planetX - planetRadius, planetY - planetRadius, planetRadius * 2, planetRadius * 2);
  for (let i = 0; i < 7; i += 1) {
    const bandY = planetY - planetRadius + i * planetRadius * 0.29 + rng() * planetRadius * 0.06;
    ctx.fillStyle = rgba(i % 2 ? palette[3] : palette[1], 0.12 + rng() * 0.1);
    ctx.fillRect(planetX - planetRadius, bandY, planetRadius * 2, planetRadius * (0.04 + rng() * 0.08));
  }
  ctx.restore();

  ctx.save();
  ctx.translate(planetX, planetY);
  ctx.rotate(ringRotation);
  ctx.scale(1, ringDepth);
  ctx.strokeStyle = rgba(palette[3], 0.58);
  ctx.lineWidth = planetRadius * 0.11;
  ctx.beginPath();
  ctx.arc(0, 0, planetRadius * 1.72, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = rgba(palette[4], 0.36);
  ctx.lineWidth = planetRadius * 0.035;
  ctx.beginPath();
  ctx.arc(0, 0, planetRadius * 2.0, 0, Math.PI * 0.92);
  ctx.stroke();
  ctx.restore();

  // Small moon and probe-like light.
  const moonX = width * (0.2 + rng() * 0.22);
  const moonY = height * (0.18 + rng() * 0.22);
  glow(ctx, moonX, moonY, planetRadius * 0.5, palette[4], 0.18);
  ctx.fillStyle = '#e9e7ff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, planetRadius * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(palette[4], 0.35);
  ctx.lineWidth = Math.max(1, height * 0.0018);
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.76);
  ctx.lineTo(width * 0.34, height * 0.68);
  ctx.stroke();
  glow(ctx, width * 0.34, height * 0.68, height * 0.018, '#ffffff', 0.9);
}

function drawAurora(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  rng: () => number,
  style: ImageStyleId,
) {
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [
    [0, '#03030a'],
    [0.45, palette[0]],
    [1, palette[1]],
  ]);
  ctx.fillRect(0, 0, width, height);
  glow(ctx, width * (0.32 + rng() * 0.36), height * (0.48 + rng() * 0.12), Math.max(width, height) * 0.48, palette[2], 0.26);

  const starCount = style === 'minimal' ? 40 : 130;
  for (let i = 0; i < starCount; i += 1) {
    const x = rng() * width;
    const y = rng() * height * 0.72;
    ctx.fillStyle = rgba(i % 4 === 0 ? palette[4] : '#ffffff', 0.18 + rng() * 0.52);
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + rng() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const ribbonCount = style === 'minimal' ? 3 : 5;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < ribbonCount; i += 1) {
    const y = height * (0.25 + i * 0.075 + (rng() - 0.5) * 0.07);
    const amplitude = height * (0.08 + rng() * 0.07);
    const phase = rng() * Math.PI * 2;
    const thickness = height * (0.035 + rng() * 0.04);
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    const c1 = i % 2 ? palette[2] : palette[4];
    const c2 = i % 3 === 0 ? palette[3] : palette[4];
    gradient.addColorStop(0, rgba(c1, 0));
    gradient.addColorStop(0.22, rgba(c1, 0.56));
    gradient.addColorStop(0.55, rgba(c2, 0.72));
    gradient.addColorStop(0.8, rgba(palette[3], 0.45));
    gradient.addColorStop(1, rgba(c1, 0));
    ctx.strokeStyle = gradient;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.shadowBlur = thickness * 1.4;
    ctx.shadowColor = rgba(c1, 0.6);
    ctx.beginPath();
    for (let x = -width * 0.1; x <= width * 1.1; x += width / 90) {
      const t = x / width;
      const curveY =
        y +
        Math.sin(t * 5.2 + phase) * amplitude +
        Math.sin(t * 11.5 + phase * 0.6) * amplitude * 0.22;
      if (x === -width * 0.1) ctx.moveTo(x, curveY);
      else ctx.lineTo(x, curveY);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Horizon light.
  const orbX = width * (0.5 + (rng() - 0.5) * 0.25);
  const orbY = height * 0.64;
  const orbRadius = Math.min(width, height) * (0.075 + rng() * 0.030);
  glow(ctx, orbX, orbY, orbRadius * 4.4, palette[2], 0.34);
  glow(ctx, orbX, orbY, orbRadius * 1.45, palette[3], 0.9);

  ctx.fillStyle = linear(ctx, 0, orbY + orbRadius * 0.8, 0, height, [
    [0, rgba(palette[0], 0)],
    [0.35, rgba(palette[0], 0.72)],
    [1, '#02030a'],
  ]);
  ctx.fillRect(0, orbY + orbRadius * 0.8, width, height - (orbY + orbRadius * 0.8));

  ctx.strokeStyle = rgba(palette[3], 0.25);
  ctx.lineWidth = Math.max(1, height * 0.0018);
  ctx.beginPath();
  for (let x = 0; x <= width; x += width / 80) {
    const y = height * 0.76 + Math.sin(x * 0.006 + rng() * 0.01) * height * 0.028;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawAbstract(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  rng: () => number,
  style: ImageStyleId,
) {
  ctx.fillStyle = linear(ctx, 0, 0, width, height, [
    [0, palette[0]],
    [0.55, palette[1]],
    [1, palette[0]],
  ]);
  ctx.fillRect(0, 0, width, height);

  const forms = style === 'minimal' ? 2 : 4;
  for (let i = 0; i < forms; i += 1) {
    glow(
      ctx,
      width * (0.18 + rng() * 0.68),
      height * (0.18 + rng() * 0.64),
      Math.max(width, height) * (0.18 + rng() * 0.22),
      i % 2 ? palette[2] : palette[4],
      0.18 + rng() * 0.14,
    );
  }

  const cx = width * (0.48 + (rng() - 0.5) * 0.16);
  const cy = height * (0.48 + (rng() - 0.5) * 0.12);
  const radius = Math.min(width, height) * (0.22 + rng() * 0.05);

  ctx.save();
  ctx.translate(cx, cy);
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.save();
    ctx.rotate(-0.45 + ring * 0.62 + rng() * 0.2);
    ctx.strokeStyle = rgba(ring === 1 ? palette[4] : palette[3], 0.28 + ring * 0.08);
    ctx.lineWidth = Math.max(1.2, radius * 0.014);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * (1.36 + ring * 0.23), radius * (0.4 + ring * 0.16), 0, 0, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Glass sphere with studio highlights.
  const sphereGradient = ctx.createRadialGradient(
    cx - radius * 0.38,
    cy - radius * 0.45,
    radius * 0.04,
    cx,
    cy,
    radius * 1.12,
  );
  sphereGradient.addColorStop(0, rgba('#ffffff', 0.92));
  sphereGradient.addColorStop(0.14, rgba(palette[4], 0.82));
  sphereGradient.addColorStop(0.42, rgba(palette[2], 0.62));
  sphereGradient.addColorStop(0.78, rgba(palette[0], 0.86));
  sphereGradient.addColorStop(1, rgba('#03030b', 0.98));
  glow(ctx, cx, cy, radius * 1.6, palette[2], 0.24);
  ctx.fillStyle = sphereGradient;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = Math.max(1, radius * 0.012);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.66)';
  ctx.lineWidth = Math.max(1.5, radius * 0.022);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.8, Math.PI * 1.07, Math.PI * 1.42);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.38, cy - radius * 0.43, radius * 0.12, radius * 0.055, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Floating glass shards.
  const shards = style === 'minimal' ? 3 : 8;
  for (let i = 0; i < shards; i += 1) {
    const angle = rng() * Math.PI * 2;
    const distance = radius * (1.15 + rng() * 0.85);
    const x = cx + Math.cos(angle) * distance * 1.35;
    const y = cy + Math.sin(angle) * distance;
    const size = radius * (0.045 + rng() * 0.065);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + rng());
    ctx.fillStyle = rgba(i % 2 ? palette[3] : palette[4], 0.2 + rng() * 0.3);
    ctx.strokeStyle = rgba('#ffffff', 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.72, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export interface ConceptRequest {
  prompt: string;
  style: ImageStyleId;
  aspect: string;
  seed: number;
}

export function generateConceptCanvas({ prompt, style, aspect, seed }: ConceptRequest) {
  const ratio = ASPECT_RATIOS.find((item) => item.id === aspect) ?? ASPECT_RATIOS[0];
  const canvas = document.createElement('canvas');
  canvas.width = ratio.width;
  canvas.height = ratio.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  const { width, height } = canvas;
  const palette = paletteFor(prompt, style);
  const motif = detectMotif(prompt);
  const rng = mulberry32(hashString(`${prompt.trim().toLowerCase()}|${style}|${aspect}|${seed}`));

  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, width, height);

  // Base colour field.
  ctx.fillStyle = linear(ctx, 0, 0, width * 0.8, height, [
    [0, palette[0]],
    [0.52, palette[1]],
    [1, palette[0]],
  ]);
  ctx.fillRect(0, 0, width, height);
  const glows = style === 'minimal' ? 2 : 4;
  for (let i = 0; i < glows; i += 1) {
    const color = i % 2 === 0 ? palette[2] : palette[4];
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    glow(
      ctx,
      width * (0.15 + rng() * 0.7),
      height * (0.15 + rng() * 0.7),
      Math.max(width, height) * (0.22 + rng() * 0.3),
      color,
      0.14 + rng() * 0.12,
    );
    ctx.restore();
  }

  switch (motif) {
    case 'city':
      drawCity(ctx, width, height, palette, rng, style);
      break;
    case 'ocean':
      drawOcean(ctx, width, height, palette, rng, style);
      break;
    case 'landscape':
      drawLandscape(ctx, width, height, palette, rng, style, prompt);
      break;
    case 'space':
      drawSpace(ctx, width, height, palette, rng, style);
      break;
    case 'abstract':
      drawAbstract(ctx, width, height, palette, rng, style);
      break;
    default:
      drawAurora(ctx, width, height, palette, rng, style);
  }

  postProcess(ctx, width, height, palette, style);
  drawBrandMark(ctx, width, height, `THREATLENS / CONCEPT ${String(seed % 10_000).padStart(4, '0')}`);
  return canvas;
}

function postProcess(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  style: ImageStyleId,
) {
  if (style === 'noir') {
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    glow(ctx, width * 0.68, height * 0.32, Math.min(width, height) * 0.4, palette[4], 0.24);
    ctx.restore();
    addVignette(ctx, width, height, 0.55);
    addGrain(ctx, width, height, 0x51f15e, 0.16);
  } else if (style === 'cinematic') {
    const bar = height * 0.052;
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(0, 0, width, bar);
    ctx.fillRect(0, height - bar, width, bar);
    addVignette(ctx, width, height, 0.45);
    addGrain(ctx, width, height, 0x0fac73, 0.1);
  } else if (style === 'photorealistic') {
    addVignette(ctx, width, height, 0.34);
    addGrain(ctx, width, height, 0x77aa11, 0.11);
  } else if (style === 'anime') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    glow(ctx, width * 0.82, height * 0.12, Math.min(width, height) * 0.22, '#ffffff', 0.12);
    ctx.restore();
    addVignette(ctx, width, height, 0.16);
    addGrain(ctx, width, height, 0xace551, 0.04);
  } else if (style === '3d-render') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    glow(ctx, width * 0.15, height * 0.1, Math.min(width, height) * 0.3, palette[3], 0.2);
    ctx.restore();
    addVignette(ctx, width, height, 0.3);
    addGrain(ctx, width, height, 0x3dfa92, 0.05);
  } else if (style === 'watercolor') {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(244,231,208,0.2)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    const rng = mulberry32(0xc010a5);
    for (let i = 0; i < 7; i += 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      glow(
        ctx,
        width * rng(),
        height * rng(),
        Math.min(width, height) * (0.12 + rng() * 0.22),
        i % 2 ? palette[2] : palette[4],
        0.08 + rng() * 0.07,
      );
      ctx.restore();
    }
    addVignette(ctx, width, height, 0.15);
    addGrain(ctx, width, height, 0x9ea7e2, 0.2);
  } else if (style === 'minimal') {
    ctx.save();
    const pad = Math.min(width, height) * 0.045;
    ctx.strokeStyle = rgba(palette[1], 0.34);
    ctx.lineWidth = Math.max(1, Math.min(width, height) * 0.0012);
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    ctx.fillStyle = rgba(palette[1], 0.42);
    for (let i = 0; i < 4; i += 1) {
      const x = i % 2 ? width - pad : pad;
      const y = i < 2 ? pad : height - pad;
      ctx.fillRect(x - 5, y, 10, 1.5);
      ctx.fillRect(x, y - 5, 1.5, 10);
    }
    ctx.restore();
    addVignette(ctx, width, height, 0.1);
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The browser could not export this canvas.'));
      },
      type,
      quality,
    );
  });
}

const MOTION_FONT = '"Space Grotesk", "Manrope", sans-serif';

function motionBrand(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  prompt: string,
  elapsed: number,
  duration: number,
) {
  const pad = Math.max(18, Math.round(width * 0.026));
  const size = Math.max(11, Math.round(width * 0.0125));
  ctx.save();
  ctx.font = `600 ${size}px ${MOTION_FONT}`;
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.fillText('THREATLENS / MOTION STUDY', pad, height - pad);
  ctx.textAlign = 'right';
  ctx.font = `500 ${Math.max(10, Math.round(size * 0.85))}px "Manrope", sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const time = `${elapsed.toFixed(1).padStart(4, '0')}s / ${duration.toFixed(0).padStart(2, '0')}s`;
  ctx.fillText(time, width - pad, height - pad);
  const clipped = prompt.length > 72 ? `${prompt.slice(0, 72).trim()}…` : prompt;
  ctx.font = `500 ${Math.max(10, Math.round(size * 0.86))}px "Manrope", sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'right';
  ctx.fillText(clipped, width - pad, pad);
  ctx.restore();
}

export interface MotionRequest {
  prompt: string;
  style: ImageStyleId;
  aspect: string;
  seed: number;
  duration: number;
}

export interface FirstFrame {
  source: CanvasImageSource;
  width: number;
  height: number;
}

export type MotionRenderer = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number,
  duration: number,
  firstFrame?: FirstFrame | null,
) => void;

/**
 * Builds a deterministic, time-driven renderer for the local motion studio.
 * No prefab video is downloaded: every frame is drawn live on a 2D canvas and
 * recorded with MediaRecorder into a real WebM clip.
 */
export function createMotionRenderer({ prompt, style, aspect, seed }: MotionRequest): MotionRenderer {
  const ratio = VIDEO_RATIOS.find((item) => item.id === aspect) ?? VIDEO_RATIOS[0];
  const palette = paletteFor(prompt, style);
  const motif = detectMotif(prompt);
  const baseRng = mulberry32(hashString(`${prompt.trim().toLowerCase()}|${style}|${aspect}|motion|${seed}`));
  const stars = Array.from({ length: 120 }, () => ({
    x: baseRng(),
    y: baseRng(),
    r: 0.5 + baseRng() * 1.8,
    speed: 0.25 + baseRng() * 0.85,
    phase: baseRng() * Math.PI * 2,
    warm: baseRng() > 0.72,
  }));
  const buildingLayers = Array.from({ length: 3 }, (_, _layer) => {
    const buildings: { x: number; w: number; h: number }[] = [];
    let x = -0.04;
    let guard = 0;
    while (x < 1.04 && guard < 80) {
      const w = 0.035 + baseRng() * 0.06;
      const h = 0.34 + baseRng() * 0.66;
      buildings.push({ x, w, h });
      x += w + 0.004 + baseRng() * 0.016;
      guard += 1;
    }
    return buildings;
  });

  const width = ratio.width;
  const height = ratio.height;
  const wRng = mulberry32(hashString(`motion-window-${seed}-${prompt}`));
  const windowMasks = Array.from({ length: 1500 }, () => wRng());

  return (ctx, canvasWidth, canvasHeight, elapsed, duration, firstFrame) => {
    // Scenes are authored at the selected aspect dimensions; if a parent asks
    // for another size, draw through a proportional transform.
    const scaleX = canvasWidth / width;
    const scaleY = canvasHeight / height;
    ctx.save();
    ctx.scale(scaleX, scaleY);
    const w = width;
    const h = height;
    const t = elapsed;
    const progress = clamp(elapsed / Math.max(duration, 0.01));

    if (firstFrame) {
      coverImage(ctx, firstFrame.source, firstFrame.width, firstFrame.height, w, h);
      ctx.fillStyle = linear(ctx, 0, 0, 0, h, [
        [0, rgba(palette[0], 0.18)],
        [0.6, rgba(palette[0], 0.08)],
        [1, rgba(palette[0], 0.72)],
      ]);
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i += 1) {
        const y = h * (0.25 + i * 0.13);
        ctx.strokeStyle = rgba(i % 2 ? palette[2] : palette[4], 0.2 + 0.12 * Math.sin(t * 0.9 + i));
        ctx.lineWidth = h * (0.025 + i * 0.007);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = -w * 0.05; x <= w * 1.05; x += w / 60) {
          const curveY =
            y +
            Math.sin((x / w) * 4.5 + t * 0.8 + i * 1.7) * h * 0.045 +
            Math.sin((x / w) * 9 + i) * h * 0.014;
          if (x === -w * 0.05) ctx.moveTo(x, curveY);
          else ctx.lineTo(x, curveY);
        }
        ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 45; i += 1) {
        const star = stars[i % stars.length];
        const x = ((star.x + t * 0.025 * star.speed) % 1) * w;
        const y = ((star.y + Math.sin(t * 0.3 + star.phase) * 0.012) % 1) * h;
        ctx.fillStyle = rgba(star.warm ? palette[4] : '#ffffff', 0.25 + 0.4 * Math.abs(Math.sin(t * star.speed + star.phase)));
        ctx.beginPath();
        ctx.arc(x, y, star.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      addVignette(ctx, w, h, 0.3);
      addGrain(ctx, w, h, seed ^ 0x51ab, 0.05);
      motionBrand(ctx, w, h, prompt, elapsed, duration);
      ctx.restore();
      return;
    }

    // Shared base field with slowly orbiting light.
    ctx.fillStyle = linear(ctx, 0, 0, w * (0.8 + Math.sin(t * 0.2) * 0.15), h, [
      [0, palette[0]],
      [0.5, palette[1]],
      [1, palette[0]],
    ]);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 3; i += 1) {
      const angle = t * (0.09 + i * 0.03) + i * 2.1 + progress * 0.25;
      glow(
        ctx,
        w * (0.5 + Math.cos(angle) * (0.3 + i * 0.05)),
        h * (0.48 + Math.sin(angle * 1.2) * 0.26),
        Math.max(w, h) * (0.3 + i * 0.05),
        i % 2 ? palette[2] : palette[4],
        0.22,
      );
    }
    ctx.restore();

    const horizon = h * (motif === 'ocean' ? 0.52 : motif === 'city' ? 0.65 : motif === 'space' ? 0.56 : 0.67);

    if (motif === 'city') {
      ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, [
        [0, palette[0]],
        [0.56, palette[1]],
        [0.86, rgba(palette[2], 0.8)],
        [1, rgba(palette[3], 0.92)],
      ]);
      ctx.fillRect(0, 0, w, horizon + 2);
      const sunX = w * 0.52;
      const sunY = horizon * (0.73 + Math.sin(t * 0.3) * 0.012);
      const sunR = Math.min(w, h) * 0.14;
      glow(ctx, sunX, sunY, sunR * 3.5, palette[2], 0.36);
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = linear(ctx, 0, sunY - sunR, 0, sunY + sunR, [
        [0, palette[4]],
        [0.45, palette[3]],
        [1, palette[2]],
      ]);
      ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      for (let i = 0; i < 7; i += 1) {
        ctx.fillStyle = rgba(palette[0], 0.5 - i * 0.04);
        ctx.fillRect(sunX - sunR, sunY + sunR * (0.05 + i * 0.17), sunR * 2, sunR * (0.025 + i * 0.006));
      }
      ctx.restore();

      for (let layer = 0; layer < buildingLayers.length; layer += 1) {
        const depth = layer / (buildingLayers.length - 1);
        const maxH = h * (0.16 + depth * 0.13);
        buildingLayers[layer].forEach((building, bIndex) => {
          const x = building.x * w;
          const bw = building.w * w;
          const bh = building.h * maxH;
          const top = horizon - bh;
          ctx.fillStyle = linear(ctx, 0, top, 0, horizon, [
            [0, rgba(layer === 0 ? palette[1] : palette[0], 0.94)],
            [0.8, rgba(palette[0], 0.98)],
            [1, rgba('#02030a', 1)],
          ]);
          ctx.fillRect(x, top, bw, bh + 2);
          const cols = Math.max(1, Math.floor(bw / (w * 0.012)));
          const rows = Math.max(1, Math.floor(bh / (h * 0.026)));
          for (let row = 0; row < rows; row += 1) {
            for (let col = 0; col < cols; col += 1) {
              const maskIndex = (layer * 500 + bIndex * 19 + row * 7 + col * 3) % windowMasks.length;
              if (windowMasks[maskIndex] > 0.32) continue;
              const flicker = 0.68 + 0.28 * Math.sin(t * (0.6 + (maskIndex % 5) * 0.17) + maskIndex);
              ctx.fillStyle = rgba((row + col) % 3 === 0 ? palette[4] : palette[3], 0.5 * flicker);
              ctx.fillRect(
                x + ((col + 0.3) / cols) * bw,
                top + ((row + 0.3) / rows) * bh,
                Math.max(1.3, (bw / cols) * 0.36),
                Math.max(1.6, (bh / rows) * 0.28),
              );
            }
          }
        });
      }
      ctx.fillStyle = linear(ctx, 0, horizon, 0, h, [
        [0, palette[1]],
        [0.4, palette[0]],
        [1, '#02030a'],
      ]);
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizon, w, h - horizon);
      ctx.clip();
      const vx = w * 0.5;
      for (let i = -10; i <= 10; i += 1) {
        ctx.strokeStyle = rgba(i % 2 === 0 ? palette[2] : palette[3], 0.22);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(vx + (i / 10) * w * 0.1, horizon);
        ctx.lineTo(vx + (i / 10) * w * 0.85, h);
        ctx.stroke();
      }
      const slide = (t * 0.16) % 1;
      for (let i = 0; i < 15; i += 1) {
        const q = (i + slide) / 14;
        const y = horizon + (h - horizon) * q * q;
        ctx.strokeStyle = rgba(palette[2], 0.12 + q * 0.16);
        ctx.lineWidth = 1 + q * 1.2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let i = 0; i < 20; i += 1) {
        const q = (i + 1) / 21;
        const y = horizon + (h - horizon) * q * q;
        const spread = w * (0.03 + q * 0.1);
        const drift = Math.sin(t * 1.4 + i * 1.8) * spread * 0.25;
        ctx.fillStyle = rgba(i % 3 === 0 ? palette[4] : palette[3], 0.18 + 0.18 * Math.abs(Math.sin(t * 1.2 + i)));
        ctx.fillRect(sunX - spread + drift, y, spread * (0.7 + (i % 4) * 0.2), Math.max(1.2, q * 2.4));
      }
      ctx.restore();
      for (let i = 0; i < 3; i += 1) {
        const px = ((t * (0.11 + i * 0.035) + i * 0.37 + progress * 0.08) % 1) * w;
        const py = horizon + (h - horizon) * (0.15 + i * 0.14);
        ctx.strokeStyle = rgba(i % 2 ? palette[2] : palette[4], 0.55);
        ctx.lineWidth = Math.max(2, h * 0.0035);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - w * 0.1, py + 4);
        ctx.lineTo(px, py);
        ctx.stroke();
        glow(ctx, px, py, h * 0.015, i % 2 ? palette[2] : '#ffffff', 0.9);
      }
    } else if (motif === 'ocean') {
      ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, [
        [0, palette[0]],
        [0.55, palette[1]],
        [0.86, rgba(palette[2], 0.82)],
        [1, rgba(palette[3], 0.95)],
      ]);
      ctx.fillRect(0, 0, w, horizon + 2);
      const sunX = w * 0.52;
      const sunY = horizon * (0.72 + Math.sin(t * 0.2) * 0.015);
      const sunR = Math.min(w, h) * 0.105;
      glow(ctx, sunX, sunY, sunR * 4.5, palette[3], 0.36);
      ctx.fillStyle = linear(ctx, 0, sunY - sunR, 0, sunY + sunR, [
        [0, palette[4]],
        [0.55, palette[3]],
        [1, palette[2]],
      ]);
      ctx.beginPath();
      ctx.arc(sunX, sunY + Math.sin(t * 0.35) * h * 0.02 * progress, sunR, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i += 1) {
        cloud(
          ctx,
          ((0.18 + i * 0.25 + t * (0.012 + i * 0.003)) % 1.2) * w,
          h * (0.16 + i * 0.07),
          w * 0.22,
          h * 0.025,
          i % 2 ? palette[3] : palette[4],
          0.11,
        );
      }
      ctx.fillStyle = linear(ctx, 0, horizon, 0, h, [
        [0, palette[1]],
        [0.35, palette[0]],
        [1, '#02050c'],
      ]);
      ctx.fillRect(0, horizon, w, h - horizon);
      for (let i = 0; i < 46; i += 1) {
        const q = i / 46;
        const y = horizon + (h - horizon) * q ** 1.45;
        const spread = w * (0.02 + q * 0.11);
        const width = spread * (0.35 + 0.5 * Math.abs(Math.sin(i * 2.4 + t * 1.5)));
        const x = sunX - width / 2 + Math.sin(t * 0.9 + i * 1.7) * spread * 0.55;
        ctx.fillStyle = rgba(i % 3 === 0 ? palette[4] : palette[3], (0.18 + 0.32 * Math.abs(Math.sin(t * 1.2 + i))) * (1 - q * 0.3));
        ctx.fillRect(x, y, Math.max(2, width), Math.max(1, h * (0.0015 + q * 0.003)));
      }
      for (let k = 0; k < 9; k += 1) {
        const depth = k / 9;
        const baseY = horizon + (h - horizon) * (0.13 + depth * 0.8);
        const amp = h * (0.004 + depth * 0.025);
        const freq = 0.0055 + depth * 0.007;
        ctx.strokeStyle = rgba(k % 2 ? palette[3] : palette[4], 0.14 + depth * 0.25);
        ctx.lineWidth = Math.max(1, 0.7 + depth * 3.2);
        ctx.beginPath();
        for (let x = -20; x <= w + 20; x += w / 100) {
          const y = baseY + Math.sin(x * freq + t * (0.8 + depth) + k * 1.2) * amp;
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (motif === 'space') {
      for (const star of stars) {
        const x = ((star.x + t * 0.006 * star.speed) % 1) * w;
        const y = star.y * h;
        ctx.fillStyle = rgba(star.warm ? palette[4] : '#ffffff', 0.25 + 0.55 * Math.abs(Math.sin(t * star.speed + star.phase)));
        ctx.beginPath();
        ctx.arc(x, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
      const planetX = w * 0.64;
      const planetY = h * 0.51 + Math.sin(t * 0.35) * h * 0.015;
      const radius = Math.min(w, h) * 0.215;
      const rot = -0.34 + Math.sin(t * 0.3) * 0.12;
      glow(ctx, planetX, planetY, radius * 2.4, palette[2], 0.26);
      ctx.save();
      ctx.translate(planetX, planetY);
      ctx.rotate(rot);
      ctx.scale(1, 0.32);
      ctx.strokeStyle = rgba(palette[3], 0.46);
      ctx.lineWidth = radius * 0.11;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.7, Math.PI * 0.05, Math.PI * 0.95);
      ctx.stroke();
      ctx.strokeStyle = rgba(palette[4], 0.28);
      ctx.lineWidth = radius * 0.035;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 2.0, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.arc(planetX, planetY, radius, 0, Math.PI * 2);
      ctx.clip();
      const planetGradient = ctx.createRadialGradient(
        planetX - radius * 0.42,
        planetY - radius * 0.46,
        radius * 0.05,
        planetX,
        planetY,
        radius * 1.15,
      );
      planetGradient.addColorStop(0, palette[4]);
      planetGradient.addColorStop(0.32, palette[2]);
      planetGradient.addColorStop(0.74, palette[1]);
      planetGradient.addColorStop(1, '#02030a');
      ctx.fillStyle = planetGradient;
      ctx.fillRect(planetX - radius, planetY - radius, radius * 2, radius * 2);
      for (let i = 0; i < 7; i += 1) {
        ctx.fillStyle = rgba(i % 2 ? palette[3] : palette[1], 0.13);
        ctx.fillRect(
          planetX - radius,
          planetY - radius + ((i * 0.29 + t * 0.015) % 1) * radius * 2,
          radius * 2,
          radius * 0.075,
        );
      }
      ctx.restore();
      ctx.save();
      ctx.translate(planetX, planetY);
      ctx.rotate(rot);
      ctx.scale(1, 0.32);
      ctx.strokeStyle = rgba(palette[3], 0.58);
      ctx.lineWidth = radius * 0.11;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.7, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      glow(ctx, w * 0.34, h * 0.68, h * 0.018, '#ffffff', 0.9);
      ctx.strokeStyle = rgba(palette[4], 0.3);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.76);
      ctx.lineTo(w * 0.34, h * 0.68);
      ctx.stroke();
    } else if (motif === 'landscape') {
      ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, [
        [0, palette[0]],
        [0.45, palette[1]],
        [0.8, rgba(palette[2], 0.78)],
        [1, rgba(palette[3], 0.95)],
      ]);
      ctx.fillRect(0, 0, w, horizon + 2);
      const sunX = w * 0.46;
      const sunY = h * (0.26 + progress * 0.14);
      const sunR = Math.min(w, h) * 0.085;
      glow(ctx, sunX, sunY, sunR * 4.2, palette[3], 0.34);
      ctx.fillStyle = linear(ctx, 0, sunY - sunR, 0, sunY + sunR, [
        [0, '#fff4d8'],
        [0.55, palette[3]],
        [1, palette[2]],
      ]);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i += 1) {
        cloud(
          ctx,
          ((0.12 + i * 0.26 + t * 0.008) % 1.15) * w,
          h * (0.16 + i * 0.065),
          w * 0.2,
          h * 0.024,
          i % 2 ? palette[3] : palette[2],
          0.1,
        );
      }
      const shift = Math.sin(t * 0.2) * h * 0.005;
      for (let layer = 0; layer < 5; layer += 1) {
        const phase = 0.6 + layer * 0.72;
        ctx.beginPath();
        ctx.moveTo(0, horizon + h * 0.2);
        for (let x = 0; x <= w; x += w / 90) {
          const nx = x + Math.sin(t * 0.075 + layer) * w * 0.004;
          const y = horizon - (horizon - ridgeY(nx, w, h, layer, phase)) + shift * (layer + 1) * 0.3;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = linear(ctx, 0, horizon - h * 0.14, 0, horizon + h * 0.06, [
          [0, rgba(layer % 2 ? palette[2] : palette[1], 0.84)],
          [0.4, rgba(palette[1], 0.9)],
          [1, rgba(palette[0], 1)],
        ]);
        ctx.fill();
        ctx.strokeStyle = rgba(palette[3], 0.2 + layer * 0.03);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.fillStyle = linear(ctx, 0, horizon + h * 0.02, 0, h, [
        [0, rgba(palette[0], 0.92)],
        [1, '#02040a'],
      ]);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 64) {
        const y = horizon + h * 0.13 + Math.sin(x * 0.008 + 1.7) * h * 0.02;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 6; i += 1) {
        const x = ((i + 0.4) / 6) * w + Math.sin(t * 0.1 + i) * 8;
        const base = h * (0.92 + (i % 3) * 0.02);
        const th = h * (0.07 + (i % 4) * 0.02);
        ctx.fillStyle = 'rgba(2,4,10,0.95)';
        for (let tier = 0; tier < 3; tier += 1) {
          ctx.beginPath();
          ctx.moveTo(x, base - th + tier * th * 0.22);
          ctx.lineTo(x + th * (0.17 + tier * 0.06), base - th + tier * th * 0.22 + th * 0.44);
          ctx.lineTo(x - th * (0.17 + tier * 0.06), base - th + tier * th * 0.22 + th * 0.44);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else {
      // Aurora / abstract fallback — luminous ribbons drifting across the frame.
      for (const star of stars.slice(0, 55)) {
        const twinkle = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.7 * star.speed + star.phase));
        ctx.fillStyle = rgba(star.warm ? palette[4] : '#ffffff', twinkle);
        ctx.beginPath();
        ctx.arc(star.x * w, star.y * h * 0.8, star.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 5; i += 1) {
        const y = h * (0.25 + i * 0.075);
        const amp = h * (0.075 + i * 0.012);
        const colorA = i % 2 ? palette[2] : palette[4];
        const colorB = i % 3 === 0 ? palette[3] : palette[4];
        const gradient = ctx.createLinearGradient(0, 0, w, 0);
        gradient.addColorStop(0, rgba(colorA, 0));
        gradient.addColorStop(0.22, rgba(colorA, 0.52));
        gradient.addColorStop(0.55, rgba(colorB, 0.7));
        gradient.addColorStop(0.8, rgba(palette[3], 0.42));
        gradient.addColorStop(1, rgba(colorA, 0));
        ctx.strokeStyle = gradient;
        ctx.lineWidth = h * (0.034 + i * 0.008);
        ctx.lineCap = 'round';
        ctx.shadowBlur = h * 0.075;
        ctx.shadowColor = rgba(colorA, 0.7);
        ctx.beginPath();
        for (let x = -w * 0.1; x <= w * 1.1; x += w / 85) {
          const nx = x / w;
          const curveY =
            y +
            Math.sin(nx * 5 + t * 0.7 + i * 1.6 + progress * 0.4) * amp +
            Math.sin(nx * 11 + t * 0.45 + i) * amp * 0.24;
          if (x === -w * 0.1) ctx.moveTo(x, curveY);
          else ctx.lineTo(x, curveY);
        }
        ctx.stroke();
      }
      ctx.restore();
      const orbX = w * 0.52 + Math.sin(t * 0.25) * w * 0.03;
      const orbY = h * 0.64;
      const orbR = Math.min(w, h) * (0.09 + 0.012 * Math.sin(t * 0.8));
      glow(ctx, orbX, orbY, orbR * 4.2, palette[2], 0.34);
      glow(ctx, orbX, orbY, orbR * 1.35, palette[3], 0.9);
      ctx.fillStyle = linear(ctx, 0, orbY + orbR, 0, h, [
        [0, rgba(palette[0], 0)],
        [0.35, rgba(palette[0], 0.74)],
        [1, '#02030a'],
      ]);
      ctx.fillRect(0, orbY + orbR, w, h - (orbY + orbR));
      for (let i = 0; i < 4; i += 1) {
        const px = ((t * 0.035 + i * 0.27) % 1) * w;
        const py = h * (0.2 + i * 0.13) + Math.sin(t * 0.5 + i) * h * 0.02;
        glow(ctx, px, py, h * 0.012, i % 2 ? palette[4] : '#ffffff', 0.55);
      }
    }

    // Shared finishing grade for movement continuity.
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sweepX = ((t / Math.max(duration, 1)) * 0.5) * w;
    const sweep = ctx.createLinearGradient(sweepX - w * 0.2, 0, sweepX + w * 0.2, h);
    sweep.addColorStop(0, rgba(palette[4], 0));
    sweep.addColorStop(0.5, rgba(palette[4], 0.055));
    sweep.addColorStop(1, rgba(palette[4], 0));
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    if (style === 'noir') {
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    addVignette(ctx, w, h, style === 'cinematic' ? 0.45 : 0.3);
    addGrain(ctx, w, h, (seed ^ 0x9e3779b9) + Math.floor(t * 8), 0.055);
    if (style === 'cinematic') {
      const bar = h * 0.052;
      ctx.fillStyle = 'rgba(0,0,0,0.94)';
      ctx.fillRect(0, 0, w, bar);
      ctx.fillRect(0, h - bar, w, bar);
    }
    motionBrand(ctx, w, h, prompt, elapsed, duration);
    ctx.restore();
  };
}

export function pickRecorderMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4;codecs=h264',
    'video/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}
