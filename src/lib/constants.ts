import type { Verdict } from '../types';

export const MEDIA_LIMITS = {
  imageBytes: 20 * 1024 * 1024,
  videoBytes: 40 * 1024 * 1024,
  fileBytes: 25 * 1024 * 1024,
  videoSeconds: 90,
  sampledFrames: 6,
} as const;

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const ACCEPTED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
export const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];
export const ACCEPTED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v', '.ogv'];

export const AI_THRESHOLD = 0.65;
export const REAL_THRESHOLD = 0.35;

export const VERDICT_META: Record<
  Verdict,
  { label: string; short: string; tone: 'cyan' | 'violet' | 'amber' | 'rose' | 'emerald' }
> = {
  REAL: { label: 'Likely real', short: 'REAL', tone: 'cyan' },
  AI_GENERATED: { label: 'Likely AI-generated', short: 'AI GENERATED', tone: 'violet' },
  UNCERTAIN: { label: 'Uncertain signal', short: 'UNCERTAIN', tone: 'amber' },
  SUSPICIOUS: { label: 'Suspicious indicators', short: 'SUSPICIOUS', tone: 'rose' },
  NO_KNOWN_THREAT: { label: 'No known threat found', short: 'NO KNOWN THREAT', tone: 'emerald' },
};

export const IMAGE_STYLES = [
  { id: 'photorealistic', label: 'Photorealistic', hint: 'Depth, grain, grounded light' },
  { id: 'cinematic', label: 'Cinematic', hint: 'Wide contrast, film framing' },
  { id: 'anime', label: 'Anime', hint: 'Crisp colour, graphic skies' },
  { id: '3d-render', label: '3D render', hint: 'Glossy forms, studio glow' },
  { id: 'noir', label: 'Noir', hint: 'Monochrome with one accent' },
  { id: 'watercolor', label: 'Watercolor', hint: 'Soft washes, paper grain' },
  { id: 'minimal', label: 'Minimal', hint: 'Space, restraint, one idea' },
] as const;

export const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1', width: 1024, height: 1024 },
  { id: '3:2', label: '3:2', width: 1200, height: 800 },
  { id: '2:3', label: '2:3', width: 800, height: 1200 },
  { id: '4:3', label: '4:3', width: 1200, height: 900 },
  { id: '16:9', label: '16:9', width: 1280, height: 720 },
  { id: '9:16', label: '9:16', width: 720, height: 1280 },
] as const;

export const VIDEO_LENGTHS = [4, 6, 8] as const;
export const VIDEO_RATIOS = [
  { id: '16:9', label: '16:9', width: 1280, height: 720 },
  { id: '9:16', label: '9:16', width: 720, height: 1280 },
  { id: '1:1', label: '1:1', width: 960, height: 960 },
] as const;

export const PROMPT_IDEAS = [
  'A brutalist library floating above a violet sea at blue hour',
  'An orbital greenhouse drifting past a ringed planet',
  'Rain-soaked neon street in Tokyo, seen from a taxi window',
  'A glass fox made of refracted light in a cobalt forest',
  'A lighthouse on a basalt coast under an electric storm',
  'Astronaut resting in a diner at the edge of the solar system',
  'A paper city unfolding from an open book on a dark desk',
  'Solar observatory on a salt flat, long exposure at dusk',
] as const;

export const VIDEO_PROMPT_IDEAS = [
  'Slow aerial push over a neon city at night, rain on the lens',
  'Aurora light folding over a mirror lake, drifting clouds',
  'A glass observatory rotating above a glowing ocean',
  'Desert highway at dusk, heat haze and passing light trails',
  'Deep-space probe moving past a slow violet nebula',
  'Paper lanterns rising through a misty forest at night',
] as const;
