import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Play, Square, Volume2 } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { Reveal } from '../components/Reveal';

export default function TextToSpeech() {
  const [text, setText] = useState(
    'ThreatLens is running locally on your device. No audio or text is sent to any external server.'
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0 && !selectedVoice) {
        setSelectedVoice(list[0].name);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [selectedVoice]);

  const speak = () => {
    if (!('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = voices.find((v) => v.name === selectedVoice);
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stop = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  return (
    <div className="mx-auto max-w-[920px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Local Audio Studio"
        title="Text to Speech"
        description="Runs 100% locally using your browser's built-in SpeechSynthesis engine—no API keys or cloud uploads."
      />

      <Reveal>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="glass space-y-6 rounded-[2rem] p-6 sm:p-8"
        >
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-white/60">
              Script
            </label>
            <textarea
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter text to speak locally..."
              className="w-full rounded-2xl border border-white/12 bg-black/30 p-4 text-sm text-white placeholder:text-white/40 focus:border-[#9e94ff]/60 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs text-white/60">Voice</label>
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-black/40 px-3 py-2 text-xs text-white focus:border-[#9e94ff]/60 focus:outline-none"
              >
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-white/60">
                Speed: {rate.toFixed(1)}x
              </label>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={rate}
                onChange={(e) => setRate( parseFloat(e.target.value) )}
                className="w-full accent-[#9e94ff]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-white/60">
                Pitch: {pitch.toFixed(1)}
              </label>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={pitch}
                onChange={(e) => setPitch( parseFloat(e.target.value) )}
                className="w-full accent-[#9e94ff]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={speak}
              disabled={!text.trim()}
              className="btn btn-primary"
            >
              <Play className="h-4 w-4" />
              {speaking ? 'Speaking...' : 'Speak'}
            </button>
            <button
              type="button"
              onClick={stop}
              disabled={!speaking}
              className="btn btn-glass"
            >
              <Square className="h-4 w-4" />
              Stop
            </button>
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-white/45">
              <Volume2 className="h-3.5 w-3.5" />
              Local SpeechSynthesis
            </span>
          </div>
        </motion.div>
      </Reveal>
    </div>
  );
}
