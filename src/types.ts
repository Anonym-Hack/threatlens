export type MediaKind = 'image' | 'video' | 'file';

export type Verdict = 'REAL' | 'AI_GENERATED' | 'UNCERTAIN' | 'SUSPICIOUS' | 'NO_KNOWN_THREAT';

export type AnalysisMode = 'heuristic' | 'demo';

export type IndicatorDirection = 'ai' | 'real' | 'neutral' | 'risk';

export interface Indicator {
  label: string;
  detail: string;
  direction: IndicatorDirection;
  strength: number;
}

export interface SignalFeatures {
  width: number;
  height: number;
  megapixels: number;
  aspectRatio: number;
  entropy: number;
  detail: number;
  sharpness: number;
  noiseUniformity: number;
  saturation: number;
  colorfulness: number;
  colorComplexity: number;
  channelCorrelation: number;
  distinctColors: number;
}

export interface FramePrediction {
  index: number;
  timestampSeconds: number;
  aiProbability: number;
}

export interface AnalysisRecord {
  id: string;
  createdAt: string;
  kind: MediaKind;
  mediaType?: 'image' | 'video';
  filename: string;
  mimeType: string;
  size: number;
  verdict: Verdict;
  label: string;
  confidence?: number;
  aiProbability?: number;
  realProbability?: number;
  mode: AnalysisMode;
  source: 'upload' | 'studio' | 'sample';
  thumbnail?: string;
  indicators: Indicator[];
  explanation: string;
  details: Record<string, string>;
  features?: SignalFeatures;
  framePredictions?: FramePrediction[];
  framesAnalyzed?: number;
  suspiciousFrames?: number;
  temporalConsistency?: 'LOW' | 'MODERATE' | 'HIGH';
  durationSeconds?: number;
  sha256?: string;
  engine: string;
}

export interface AppSettings {
  displayName: string;
  motionEffects: boolean;
  smoothScroll: boolean;
  defaultScanMode: AnalysisMode;
}

export interface PendingMedia {
  kind: 'image' | 'video';
  name: string;
  blob: Blob;
  autoRun?: boolean;
  source?: 'upload' | 'studio' | 'sample';
  knownDuration?: number;
}
