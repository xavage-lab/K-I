import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { generateSpeech, generateMultiSpeakerSpeech, SpeakerConfig } from './services/geminiService';
import { PrebuiltVoice } from './types';
import { 
  decode, decodeAudioData, createWavBlob, playClickSound, 
  playToggleSound, playActionSound, playDeleteSound, 
  playOpenPanelSound, playClosePanelSound, playTypingSound, 
  playPasteSound, playClearSound, playHoverSound, playSliderTickSound,
  playSliderDownSound, playSliderUpSound, playModeSwitchSound,
  playSuccessSound, playErrorSound, playLoadSound
} from './utils/audioUtils';
import { 
  SpeakerIcon, LoadingSpinner, DownloadIcon, PlayIcon, PauseIcon, 
  VolumeMaxIcon, VolumeMuteIcon, PasteIcon, PlusIcon, TrashIcon, 
  EditIcon, XIcon, HistoryIcon, LoadIcon, SearchIcon, RobotIcon, SparklesIcon,
  LockIcon
} from './components/icons';
import Particles from './components/Particles';

const quotes = [
  "The only way to do great work is to love what you do.",
  "Innovation distinguishes between a leader and a follower.",
  "Strive not to be a success, but rather to be of value.",
];

const stylePresets = [
  {
    category: "By Volume & Intensity",
    presets: [
      "Say Quietly",
      "Whisper",
      "Mumble",
      "Murmur",
      "Shout",
      "Yell",
      "Scream",
      "Exclaim",
      "Boom",
      "Say Normally",
      "Say it Neutrally",
      "Say it Conversationally",
      "Say it Casually",
    ],
  },
  {
    category: "By Emotion & Sentiment",
    presets: [
      "Say it Happily",
      "Say it Joyfully",
      "Say it Cheerfully",
      "Say it Excitedly",
      "Say it Sadly",
      "Say it Sorrowfully",
      "Say it Melancholically",
      "Say it Grimly",
      "Say it Angrily",
      "Say it Furiously",
      "Say it Irately",
      "With rage",
      "Say it Fearfully",
      "Say it Anxiously",
      "Say it Nervously",
      "Say it Timidly",
      "Say it Eagerly",
      "Say it Enthusiastically",
      "Say it Zealously",
      "Say it Sarcastically",
      "Say it Ironically",
      "Say it Mockingly",
      "Say it Dryly",
      "Say it Romantically",
      "Say it Lovingly",
      "Say it Passionately",
      "Say it Tenderly",
      "Say it Pessimistically",
      "Say it Cynically",
      "Say it Gloomily",
      "Say it Doubtfully",
      "Say it Optimistically",
      "Say it Hopefully",
      "Say it Positively",
      "Say it Confidently",
    ],
  },
  {
    category: "By Formality & Professionalism",
    presets: [
      "Say it Formally",
      "Say it Professionally",
      "Say it Academically",
      "Say it Stiffly",
      "Say it Informally",
      "Say it Casually",
      "Say it Colloquially",
      "Like you're talking to a friend",
      "Speak in Legalese",
      "In the style of a contract or legal document",
      "Speak like an Academic Paper",
      "With formal structure and jargon",
      "Speak like a Business Proposal",
      "Speak Persuasively",
      "Speak in a data-driven way",
      "Speak like a Technical Manual",
      "Speak Precisely",
      "Speak Instructionally",
      "Speak Dryly",
    ],
  },
  {
    category: "By Character & Archetype",
    presets: [
      "Speak like a Shakespearean Character",
      "Speak like a Film Noir Detective",
      "Speak like a Southern Gentleman/Lady",
      "Speak like a British \"Cheeky Chappie\"",
      "Speak like a Wise Old Wizard",
      "Speak like an Evil Villain",
      "Speak like a Heroic Knight",
      "Speak like a Valley Girl",
    ],
  },
  {
    category: "By Genre & Media Style",
    presets: [
      "Speak in the style of a Hardboiled Detective Novel",
      "Speak in the style of a Fairy Tale",
      "Speak in the style of an Epic Fantasy Novel",
      "Speak in the style of a Sci-Fi Thriller",
      "Speak in the style of a Shakespearean Play",
      "Speak in the style of a 1920s Newspaper Article",
      "Speak in the style of a Soap Opera",
      "Speak like a Blockbuster Movie Trailer Voiceover",
    ],
  },
  {
    category: "By Role & Profession",
    presets: [
      "Speak like a Pirate",
      "Speak like a Chef",
      "Speak like a Scientist",
      "Speak like a Sports Commentator",
      "Speak like a Motivational Speaker",
      "Speak like a News Anchor",
      "Speak like a Military Drill Sergeant",
      "Speak like a Poet",
    ],
  },
  {
    category: "By Specific Famous Persona",
    presets: [
      "Speak like Shakespeare",
      "Speak like Sherlock Holmes",
      "Speak like Yoda",
      "Speak like David Attenborough",
      "Speak like a used car salesman",
    ],
  },
  {
    category: "By Tone & Attitude",
    presets: [
      "Say it Wittily",
      "Say it Cleverly",
      "With puns and sharp humor",
      "Say it Poetically",
      "Say it Lyrically",
      "With beautiful imagery and metaphor",
      "Say it Dramatically",
      "Say it Theatrically",
      "With great emphasis",
      "Say it Mysteriously",
      "Say it Cryptically",
      "Say it Enigmatically",
      "Hinting at secrets",
      "Speak Authoritatively",
      "Speak Commandingly",
      "Speak like an expert",
      "Speak Humorously",
      "Speak in a lighthearted way",
      "Speak jokingly",
      "Speak Seriously",
      "Speak Gravely",
      "Speak in a no-nonsense way",
      "Speak Patronizingly",
      "Speak Condescendingly",
      "Talk down to someone",
    ],
  },
];

interface Speaker {
  id: string;
  name: string;
  text: string;
  voice: PrebuiltVoice;
}

interface HistoryItem {
  id: string;
  timestamp: number;
  mode: 'single' | 'multi';
  text?: string;
  style?: string;
  speakers?: Speaker[];
  selectedVoice?: PrebuiltVoice;
  temperature: number;
  isSeamless?: boolean;
  useConsistentSeed: boolean;
  base64Audio?: string; // Optional for in-memory, removed for storage
  filename: string;
}

const TOKEN_LIMIT = 8192;

const generateFilename = (inputText: string): string => {
  const sanitized = inputText.replace(/[^a-zA-Z0-9 ]/g, '').trim().toLowerCase();
  const words = sanitized.split(/\s+/).filter(Boolean).slice(0, 4);
  if (words.length === 0) return 'kesi-speech.wav';
  return `kesi_${words.join('_')}.wav`;
};

const App: React.FC = () => {
  const [text, setText] = useState<string>('');
  const [singleSpeakerStyle, setSingleSpeakerStyle] = useState<string>('');
  const [selectedVoice, setSelectedVoice] = useState<PrebuiltVoice>(PrebuiltVoice.ORUS);
  
  const [creativityValue, setCreativityValue] = useState<number>(50); // Visual slider 0-100, starts at 1.0 temp
  const [temperature, setTemperature] = useState<number>(1.0); // Actual temp value sent to API
  const [useConsistentSeed, setUseConsistentSeed] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState<number>(1);
  const [downloadFilename, setDownloadFilename] = useState<string>('kesi-speech.wav');

  // Multi-speaker state
  const [mode, setMode] = useState<'single' | 'multi'>('single');
  const [speakers, setSpeakers] = useState<Speaker[]>([
    { id: `speaker-${Date.now()}-1`, name: PrebuiltVoice.PUCK, text: 'Hey guys!', voice: PrebuiltVoice.PUCK },
    { id: `speaker-${Date.now()}-2`, name: PrebuiltVoice.ZEPHYR, text: 'Welcome to our channel!', voice: PrebuiltVoice.ZEPHYR },
  ]);
  const [isSeamless, setIsSeamless] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editingSpeaker, setEditingSpeaker] = useState<Speaker | null>(null);

  // History state
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryVisible, setIsHistoryVisible] = useState(false);
  const [isHistoryClosing, setIsHistoryClosing] = useState(false);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [regeneratingHistoryId, setRegeneratingHistoryId] = useState<string | null>(null);

  // Voice preview state
  const [voicePreviews, setVoicePreviews] = useState<Record<string, string>>({});
  const [previewLoadingVoice, setPreviewLoadingVoice] = useState<PrebuiltVoice | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const animationFrameRef = useRef<number>();
  const playbackStartRef = useRef<number>(0);
  const generationAbortControllerRef = useRef<AbortController | null>(null);
  
  const handleInteractionSound = useCallback(() => {
    playClickSound(audioContextRef.current);
  }, []);

  const handleHoverSound = useCallback(() => {
    playHoverSound(audioContextRef.current);
  }, []);

  // Update temperature based on non-linear curve from creativity slider
  useEffect(() => {
    // Map creativity slider (0-100) to temperature (0.0-2.0)
    const newTemp = parseFloat(((creativityValue / 100) * 2).toFixed(2));
    setTemperature(newTemp);
  }, [creativityValue]);

  // Update slider thumb glow effect
  useEffect(() => {
    if (sliderRef.current) {
      const intensity = creativityValue / 100;
      const glowColor = `rgba(6, 182, 212, ${intensity * 0.8})`; // cyan-500 with variable opacity
      sliderRef.current.style.setProperty('--thumb-glow-color', glowColor);
    }
  }, [creativityValue]);
  
  const estimatedTokens = useMemo(() => {
    const TOKEN_CHAR_RATIO = 4; // A common approximation: 1 token ~ 4 characters
    let fullText = '';

    if (mode === 'single') {
        fullText = singleSpeakerStyle ? `${singleSpeakerStyle}: ${text}` : text;
    } else {
        const filledSpeakers = speakers.filter(s => s.text.trim() !== '');
        if (filledSpeakers.length > 0) {
            const uniqueVoiceSet = new Set(filledSpeakers.map(s => s.voice));
            const uniqueVoices = Array.from(uniqueVoiceSet);

            if (uniqueVoices.length === 2) {
                 const voiceMap = {
                    [uniqueVoices[0] as string]: 'Speaker A',
                    [uniqueVoices[1] as string]: 'Speaker B',
                };
                const script = filledSpeakers.map(s => `${voiceMap[s.voice]}: ${s.text}`).join('\n');
                const preamble = isSeamless
                    ? `TTS the following conversation. The switch between speakers must be immediate, with absolutely no pause or silence in between their lines.\n`
                    : `TTS the following conversation:\n`;
                fullText = preamble + script;
            } else {
                // Fallback for an invalid state, just sum the text.
                fullText = filledSpeakers.map(s => s.text).join('\n');
            }
        }
    }
    return Math.ceil(fullText.length / TOKEN_CHAR_RATIO);
  }, [mode, text, singleSpeakerStyle, speakers, isSeamless]);

  const getTokenCountColor = (count: number) => {
    if (count > TOKEN_LIMIT) {
        return 'text-red-500 font-semibold';
    }
    if (count > TOKEN_LIMIT * 0.9) {
        return 'text-yellow-400';
    }
    return 'text-slate-400';
  };
  
  const tokenCountColorClass = getTokenCountColor(estimatedTokens);

  const getCreativityLabel = (value: number): string => {
    if (value <= 20) return 'Predictable';
    if (value <= 40) return 'Balanced';
    if (value <= 60) return 'Expressive';
    if (value <= 80) return 'Imaginative';
    return 'Experimental';
  };
  
  // History handlers
  const openHistoryPanel = () => {
    playOpenPanelSound(audioContextRef.current);
    setIsHistoryVisible(true);
  };
  const closeHistoryPanel = () => {
    playClosePanelSound(audioContextRef.current);
    setIsHistoryClosing(true);
    setTimeout(() => {
      setIsHistoryVisible(false);
      setIsHistoryClosing(false);
    }, 300);
  };

  const handleDeleteHistoryItem = (id: string) => {
    playDeleteSound(audioContextRef.current);
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  // Helper to re-generate audio for history items from previous sessions
  const ensureAudioData = async (item: HistoryItem): Promise<string> => {
    if (item.base64Audio) {
        return item.base64Audio;
    }

    setRegeneratingHistoryId(item.id);
    setError(null);
    try {
        let newBase64Audio: string;
        const consistentOutput = item.useConsistentSeed ?? true;
        if (item.mode === 'single' && item.text && item.selectedVoice) {
            const textForAPI = item.style ? `${item.style}: ${item.text}` : item.text;
            newBase64Audio = await generateSpeech(textForAPI, item.selectedVoice, item.temperature, consistentOutput);
        } else if (item.mode === 'multi' && item.speakers) {
            const filledSpeakers = item.speakers.filter(s => s.text.trim() !== '');
            if (filledSpeakers.length === 0) throw new Error("History item has no dialogue to regenerate.");
            
            // FIX: Explicitly type uniqueVoices as PrebuiltVoice[] to fix type inference issue.
            const uniqueVoices: PrebuiltVoice[] = Array.from(new Set(filledSpeakers.map(s => s.voice)));

            if (uniqueVoices.length > 2) {
              throw new Error("Cannot regenerate history: Multi-speaker mode supports a maximum of two voices.");
            }

            if (uniqueVoices.length === 1) {
              const singleVoice = uniqueVoices[0];
              const script = filledSpeakers.map(s => s.text).join('\n\n');
              newBase64Audio = await generateSpeech(script, singleVoice, item.temperature, consistentOutput);
            } else if (uniqueVoices.length === 2) {
              const voiceMap = {
                  [uniqueVoices[0] as string]: 'Speaker A',
                  [uniqueVoices[1] as string]: 'Speaker B',
              };
              
              const speakersForAPI: SpeakerConfig[] = uniqueVoices.map((voice: PrebuiltVoice) => ({
                  speaker: voiceMap[voice],
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
              }));

              const script = filledSpeakers.map(s => `${voiceMap[s.voice]}: ${s.text}`).join('\n');

              newBase64Audio = await generateMultiSpeakerSpeech(speakersForAPI, script, item.temperature, item.isSeamless ?? false, consistentOutput);
            } else { // 0 unique voices
              throw new Error("History item has no dialogue to regenerate.");
            }
        } else {
            throw new Error("History item has insufficient data to regenerate audio.");
        }

        setHistory(prevHistory => prevHistory.map(h =>
            h.id === item.id ? { ...h, base64Audio: newBase64Audio } : h
        ));
        
        playSuccessSound(audioContextRef.current);
        return newBase64Audio;
    } catch (err) {
        playErrorSound(audioContextRef.current);
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred while regenerating audio.";
        setError(errorMessage);
        throw new Error(errorMessage);
    } finally {
        setRegeneratingHistoryId(null);
    }
  };
  
  const handleDownloadHistoryItem = async (item: HistoryItem) => {
    handleInteractionSound();
    if (!audioContextRef.current) return;
    try {
        const audioData = await ensureAudioData(item);
        const decodedBytes = decode(audioData);
        const buffer = await decodeAudioData(decodedBytes, audioContextRef.current, 24000, 1);
        const wavBlob = createWavBlob(buffer);
        const url = URL.createObjectURL(wavBlob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = item.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (err) {
        console.error("Failed to download history item", err);
        setError("Could not prepare download for this history item.");
    }
  };

  const handleSelectHistoryItem = async (item: HistoryItem) => {
    playLoadSound(audioContextRef.current);
    if (!audioContextRef.current) return;

    try {
        const audioData = await ensureAudioData(item);
        handleStopPlayback();
        setMode(item.mode);
        setUseConsistentSeed(item.useConsistentSeed ?? true);
        
        const loadedTemp = item.temperature;
        setTemperature(loadedTemp);
        const newCreativityValue = Math.round((loadedTemp / 2) * 100);
        setCreativityValue(newCreativityValue);

        if (item.mode === 'single') {
            setText(item.text ?? '');
            setSingleSpeakerStyle(item.style ?? '');
            setSelectedVoice(item.selectedVoice ?? PrebuiltVoice.ZEPHYR);
        } else {
            setSpeakers(item.speakers ?? []);
            setIsSeamless(item.isSeamless ?? false);
            setSingleSpeakerStyle('');
        }
        
        setError(null);
        
        const audioContext = audioContextRef.current;
        if (audioContext.state === 'suspended') await audioContext.resume();
        
        const decodedBytes = decode(audioData);
        const buffer = await decodeAudioData(decodedBytes, audioContext, 24000, 1);
        setAudioBuffer(buffer);

        const wavBlob = createWavBlob(buffer);
        if(audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(wavBlob));
        setDownloadFilename(item.filename);
        
        closeHistoryPanel();
    } catch (err) {
        console.error("Failed to load history item", err);
        setError("Could not load audio for this history item.");
    }
  };

  const handleVoicePreview = useCallback(async (voice: PrebuiltVoice) => {
    if (!audioContextRef.current || !gainNodeRef.current) return;

    if (previewSourceRef.current) {
      try {
        previewSourceRef.current.stop();
      } catch (e) { /* Ignore error if source already stopped */ }
      previewSourceRef.current = null;
    }

    const audioContext = audioContextRef.current;
    if (audioContext.state === 'suspended') await audioContext.resume();

    const playAudio = async (base64: string) => {
      const decodedBytes = decode(base64);
      const buffer = await decodeAudioData(decodedBytes, audioContext, 24000, 1);
      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(gainNodeRef.current!);
      source.start();
      previewSourceRef.current = source;
    };

    if (voicePreviews[voice]) {
      await playAudio(voicePreviews[voice]);
      return;
    }

    setPreviewLoadingVoice(voice);
    try {
      const voiceName = voice.charAt(0).toUpperCase() + voice.slice(1);
      const base64Audio = await generateSpeech(voiceName, voice, 0.5, true);
      setVoicePreviews(prev => ({ ...prev, [voice]: base64Audio }));
      await playAudio(base64Audio);
    } catch (err) {
      console.error(`Failed to generate preview for ${voice}:`, err);
      setError(`Could not load preview for ${voice}.`);
    } finally {
      setPreviewLoadingVoice(null);
    }
  }, [voicePreviews]);

  // Multi-speaker handlers
  const addSpeaker = () => {
    handleInteractionSound();
    const lastVoice = speakers.length > 0 ? speakers[speakers.length - 1].voice : PrebuiltVoice.ZEPHYR;
    const newVoice = lastVoice === PrebuiltVoice.PUCK ? PrebuiltVoice.ZEPHYR : PrebuiltVoice.PUCK;
    
    const newSpeaker: Speaker = {
      id: `speaker-${Date.now()}`,
      name: newVoice,
      text: '',
      voice: newVoice,
    };
    setSpeakers([...speakers, newSpeaker]);
  };

  const removeSpeaker = (id: string) => {
    playDeleteSound(audioContextRef.current);
    setSpeakers(speakers.filter(s => s.id !== id));
  };

  const openEditModal = (speaker: Speaker) => {
    playOpenPanelSound(audioContextRef.current);
    setEditingSpeaker({ ...speaker });
    setIsEditing(true);
  };

  const handleEditingSpeakerChange = (field: keyof Speaker, value: string) => {
    if (editingSpeaker) {
      if (field === 'voice') {
          const newVoice = value as PrebuiltVoice;
          setEditingSpeaker({ ...editingSpeaker, voice: newVoice, name: newVoice });
      } else {
        setEditingSpeaker({ ...editingSpeaker, [field]: value });
      }
    }
  };

  const saveEditedSpeaker = () => {
    playActionSound(audioContextRef.current);
    if (editingSpeaker) {
      setSpeakers(speakers.map(s => s.id === editingSpeaker.id ? editingSpeaker : s));
      setIsEditing(false);
      setEditingSpeaker(null);
    }
  };

  const drawWaveform = useCallback((buffer: AudioBuffer | null, progressVal: number = 0) => {
    const canvas = canvasRef.current;
    if (!canvas || !buffer) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const data = buffer.getChannelData(0);
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const step = Math.ceil(data.length / width);
    const amp = height / 2;

    ctx.clearRect(0, 0, width, height);

    const maxPoints = [];
    const minPoints = [];
    
    // Pre-calculate all peak points for the waveform shape
    for (let i = 0; i < width; i++) {
        let min = 1.0;
        let max = -1.0;
        const startIndex = i * step;
        const endIndex = Math.min(startIndex + step, data.length);
        for (let j = startIndex; j < endIndex; j++) {
            const datum = data[j];
            if (datum < min) min = datum;
            if (datum > max) max = datum;
        }
        maxPoints.push(amp + max * amp);
        minPoints.push(amp + min * amp);
    }
    
    // Helper to draw a filled path for a portion of the waveform
    const drawPath = (color: string | CanvasGradient, fromX: number, toX: number) => {
        if (fromX >= toX) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(fromX, maxPoints[fromX]);
        
        for (let i = fromX + 1; i < toX; i++) {
            ctx.lineTo(i, maxPoints[i]);
        }
        // Draw bottom line backwards to close the path
        for (let i = toX - 1; i >= fromX; i--) {
            ctx.lineTo(i, minPoints[i]);
        }
        ctx.closePath();
        ctx.fill();
    }

    const progressWidth = Math.floor(width * progressVal);

    // 1. Draw the background (unplayed part) of the waveform
    drawPath('#475569', 0, width);
    
    // 2. Draw the progress part over it with a gradient
    if (progressWidth > 0) {
        const gradient = ctx.createLinearGradient(0, 0, progressWidth, 0);
        gradient.addColorStop(0, '#06b6d4'); // cyan-500
        gradient.addColorStop(1, '#0e7490'); // cyan-700
        drawPath(gradient, 0, progressWidth);
    }

    // 3. Draw the playback indicator line (playhead)
    if (progressVal > 0 && progressVal < 1) {
        const indicatorX = progressVal * width;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(indicatorX, 0);
        ctx.lineTo(indicatorX, height);
        ctx.stroke();
    }
  }, []);

  useEffect(() => {
    if (audioBuffer) {
      drawWaveform(audioBuffer, progress);
    }
  }, [audioBuffer, progress, drawWaveform]);

  const updateProgress = useCallback(() => {
    if (!isPlaying || !audioBuffer || !audioContextRef.current) return;

    const elapsedTime = audioContextRef.current.currentTime - playbackStartRef.current;
    let newProgress = elapsedTime / audioBuffer.duration;

    if (newProgress >= 1) {
      newProgress = 1;
      setIsPlaying(false);
    }
    setProgress(newProgress);
    animationFrameRef.current = requestAnimationFrame(updateProgress);
  }, [isPlaying, audioBuffer]);

  useEffect(() => {
    if (isPlaying) {
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    }
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying, updateProgress]);

  const handleStopPlayback = useCallback(() => {
    if (sourceRef.current) {
      sourceRef.current.onended = null;
      sourceRef.current.stop();
      sourceRef.current = null;
    }
    setIsPlaying(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
    setText(randomQuote);
    // Load history from localStorage
    try {
      const storedHistory = localStorage.getItem('kesi-tts-history');
      if (storedHistory) {
        setHistory(JSON.parse(storedHistory));
      }
    } catch (error) {
      console.error("Could not load history from localStorage:", error);
    }
  }, []);

  useEffect(() => {
    // Save history to localStorage, excluding the large audio data
    try {
      const historyToStore = history.map(item => {
        const { base64Audio, ...rest } = item; // Destructure to remove base64Audio
        return rest;
      });
      localStorage.setItem('kesi-tts-history', JSON.stringify(historyToStore));
    } catch (error) {
      console.error("Could not save history to localStorage:", error);
    }
  }, [history]);

  useEffect(() => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContext({ sampleRate: 24000 });
      audioContextRef.current = audioContext;
      gainNodeRef.current = audioContext.createGain();
      gainNodeRef.current.connect(audioContext.destination);
    } catch (e) {
      setError("Web Audio API is not supported in this browser.");
      console.error(e);
    }
    return () => audioContextRef.current?.close();
  }, []);
  
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);
  
  const handleVolumeChange = (newVolume: number) => {
    setVolume(newVolume);
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.setValueAtTime(newVolume, audioContextRef.current?.currentTime ?? 0);
    }
  };

  const handlePasteText = useCallback(async () => {
    try {
      playPasteSound(audioContextRef.current);
      const clipboardText = await navigator.clipboard.readText();
      setText(prevText => prevText + clipboardText);
    } catch (err) {
      console.error('Failed to paste text: ', err);
      setError("Failed to paste from clipboard.");
      setTimeout(() => setError(null), 3000);
    }
  }, []);

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter') {
        playTypingSound(audioContextRef.current);
    }
  };

  const handleSliderChange = (newValue: number) => {
    setCreativityValue(newValue);
    playSliderTickSound(audioContextRef.current, newValue);
  };

  const handlePlayPause = useCallback(() => {
    handleInteractionSound();
    if (isPlaying) {
      handleStopPlayback();
      return;
    }
    if (!audioBuffer || !audioContextRef.current || !gainNodeRef.current) return;
    
    const audioContext = audioContextRef.current;
    if (audioContext.state === 'suspended') audioContext.resume();

    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(gainNodeRef.current);
    
    playbackStartRef.current = audioContext.currentTime;
    source.start(0, progress * audioBuffer.duration);
    
    source.onended = () => {
      if (sourceRef.current === source) {
        setIsPlaying(false);
        sourceRef.current = null;
        setProgress(0);
      }
    };

    sourceRef.current = source;
    setIsPlaying(true);
  }, [isPlaying, audioBuffer, handleStopPlayback, progress, handleInteractionSound]);

  const handleCancelGeneration = useCallback(() => {
    playDeleteSound(audioContextRef.current);
    generationAbortControllerRef.current?.abort();
    setIsLoading(false);
    setError(null);
  }, []);

 const handleGenerateSpeech = useCallback(async () => {
    playActionSound(audioContextRef.current);
    if (!audioContextRef.current) return;

    if (estimatedTokens > TOKEN_LIMIT) {
        setError(`Input is too long. Estimated tokens (${estimatedTokens}) exceed the limit of ${TOKEN_LIMIT}.`);
        playErrorSound(audioContextRef.current);
        return;
    }

    generationAbortControllerRef.current = new AbortController();
    const { signal } = generationAbortControllerRef.current;

    setIsLoading(true);
    setError(null);
    handleStopPlayback();
    
    if(audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBuffer(null);
    setProgress(0);

    try {
        const audioContext = audioContextRef.current;
        if (audioContext.state === 'suspended') await audioContext.resume();
        
        let base64Audio: string;
        let combinedText: string;

        if (mode === 'single') {
            if (!text.trim()) {
                setError("Please enter some text to generate speech.");
                playErrorSound(audioContextRef.current);
                setIsLoading(false);
                return;
            }
            combinedText = text;
            const textForAPI = singleSpeakerStyle ? `${singleSpeakerStyle}: ${text}` : text;
            base64Audio = await generateSpeech(textForAPI, selectedVoice, temperature, useConsistentSeed);
        } else {
            const filledSpeakers = speakers.filter(s => s.text.trim() !== '');
            if (filledSpeakers.length === 0) {
                setError("Please add some dialogue for the speakers.");
                playErrorSound(audioContextRef.current);
                setIsLoading(false);
                return;
            }
            
            // FIX: Explicitly type uniqueVoices as PrebuiltVoice[] to fix type inference issue.
            const uniqueVoices: PrebuiltVoice[] = Array.from(new Set(filledSpeakers.map(s => s.voice)));
            
            if (uniqueVoices.length > 2) {
                setError("Multi-speaker conversations currently support a maximum of two different voices.");
                playErrorSound(audioContextRef.current);
                setIsLoading(false);
                return;
            }

            if (uniqueVoices.length === 1) {
                // Fallback to single speaker mode
                const singleVoice = uniqueVoices[0];
                const script = filledSpeakers.map(s => s.text).join('\n\n'); // Add pauses between "turns"
                combinedText = script;
                base64Audio = await generateSpeech(script, singleVoice, temperature, useConsistentSeed);
            } else { // This implies uniqueVoices.length is 2 or 0. Since filledSpeakers > 0, it must be 2.
                const voiceMap = {
                    [uniqueVoices[0] as string]: 'Speaker A',
                    [uniqueVoices[1] as string]: 'Speaker B',
                };

                const speakersForAPI: SpeakerConfig[] = uniqueVoices.map((voice) => ({
                    speaker: voiceMap[voice],
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
                }));

                const script = filledSpeakers.map(s => `${voiceMap[s.voice]}: ${s.text}`).join('\n');
                combinedText = filledSpeakers.map(s => s.text).join(' ');
                base64Audio = await generateMultiSpeakerSpeech(speakersForAPI, script, temperature, isSeamless, useConsistentSeed);
            }
        }

        if (signal.aborted) {
          console.log("Generation cancelled, discarding result.");
          return;
        }

        const decodedBytes = decode(base64Audio);
        const buffer = await decodeAudioData(decodedBytes, audioContext, 24000, 1);
        setAudioBuffer(buffer);
        playSuccessSound(audioContextRef.current);

        setDownloadFilename(generateFilename(combinedText));
        const wavBlob = createWavBlob(buffer);
        setAudioUrl(URL.createObjectURL(wavBlob));

        // Add to history
        const newHistoryItem: HistoryItem = {
          id: `history-${Date.now()}`,
          timestamp: Date.now(),
          mode,
          temperature,
          useConsistentSeed,
          base64Audio, // keep in-memory for current session
          filename: generateFilename(combinedText),
        };
        if (mode === 'single') {
          newHistoryItem.text = text;
          newHistoryItem.style = singleSpeakerStyle;
          newHistoryItem.selectedVoice = selectedVoice;
        } else {
          newHistoryItem.speakers = JSON.parse(JSON.stringify(speakers));
          newHistoryItem.isSeamless = isSeamless;
        }
        setHistory(prev => [newHistoryItem, ...prev.slice(0, 49)]);

    } catch (err) {
        if (signal.aborted) {
          console.log("Generation cancelled during fetch.");
          return;
        }
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
        setError(errorMessage);
        playErrorSound(audioContextRef.current);
    } finally {
        if (!signal.aborted) {
          setIsLoading(false);
        }
    }
}, [text, selectedVoice, temperature, handleStopPlayback, audioUrl, mode, speakers, isSeamless, singleSpeakerStyle, useConsistentSeed, estimatedTokens]);
  
  const isGenerateDisabled = (mode === 'single' && !text.trim()) || (mode === 'multi' && speakers.every(s => !s.text.trim())) || estimatedTokens > TOKEN_LIMIT;

  const filteredHistory = history.filter(item => {
    if (!historySearchQuery) return true;
    const query = historySearchQuery.toLowerCase();
    
    const itemText = (
      item.mode === 'single'
        ? `${item.style || ''} ${item.text}`
        : item.speakers?.map(s => s.text).join(' ') ?? ''
    ).toLowerCase();

    const filename = item.filename.toLowerCase();

    return itemText.includes(query) || filename.includes(query);
  });

  return (
    <>
      <div className="fixed inset-0 bg-gradient-to-tr from-emerald-950 via-cyan-900 to-teal-500 bg-[length:200%_200%] -z-20 animate-gradient-move" aria-hidden="true" />
      <Particles />
      <div className="min-h-screen flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-3xl mx-auto bg-slate-800/10 backdrop-blur-sm border border-slate-700 rounded-2xl shadow-2xl shadow-cyan-500/20 overflow-hidden animate-pop-in">
          <div className="p-8 space-y-8">
            <header className="text-center relative animate-fade-in-up" style={{animationDelay: '100ms'}}>
              <h1 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-teal-500 animate-glow">
                K Σ Σ I
              </h1>
              <p className="text-slate-400 mt-2">
                ᴛᴇxᴛ ᴛᴏ ʟɪғᴇʟɪᴋᴇ sᴘᴇᴇᴄʜ
              </p>
              <button 
                onClick={openHistoryPanel} 
                onMouseEnter={handleHoverSound}
                className="absolute top-0 right-0 p-2 text-slate-400 hover:text-cyan-400 transition-colors" 
                aria-label="View history"
              >
                <HistoryIcon className="w-6 h-6" />
              </button>
            </header>

            <main className="space-y-6 animate-fade-in-up" style={{animationDelay: '300ms'}}>
              
              <div className="flex justify-center bg-slate-900/50 p-1 rounded-lg border-2 border-slate-700">
                <button onMouseEnter={handleHoverSound} onClick={() => { playModeSwitchSound(audioContextRef.current); setMode('single'); }} className={`px-6 py-2 rounded-md transition-all w-1/2 font-semibold ${mode === 'single' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-700/50'}`}>Single Speaker</button>
                <button onMouseEnter={handleHoverSound} onClick={() => { playModeSwitchSound(audioContextRef.current); setMode('multi'); }} className={`px-6 py-2 rounded-md transition-all w-1/2 font-semibold ${mode === 'multi' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-700/50'}`}>Multi-Speaker</button>
              </div>

              {mode === 'single' ? (
                <div>
                  <div>
                    <label htmlFor="text-input" className="block text-sm font-medium text-slate-300 mb-2">
                      Enter Text
                    </label>
                    <div className="relative group">
                      <textarea
                        id="text-input"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={handleTextareaKeyDown}
                        placeholder="Type or paste your text here..."
                        className="w-full h-40 p-4 pr-14 bg-slate-900/50 border-2 border-slate-700 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300 resize-none group-focus-within:scale-[1.01]"
                        rows={5}
                      />
                      <button onClick={handlePasteText} onMouseEnter={handleHoverSound} className="absolute top-3 right-3 p-2 bg-slate-700/50 hover:bg-slate-600/70 rounded-md transition-all hover:scale-110" aria-label="Paste text from clipboard">
                        <PasteIcon className="w-5 h-5 text-slate-400" />
                      </button>
                    </div>
                    <div className="flex justify-end items-center text-xs mt-1 pr-1 gap-4">
                        <span className="text-slate-400">Characters: {text.length}</span>
                        <span className={tokenCountColorClass}>
                            Tokens: ~{estimatedTokens} / {TOKEN_LIMIT}
                        </span>
                    </div>
                  </div>
                  <div className="mt-4">
                    <label htmlFor="single-speaker-style" className="block text-sm font-medium text-slate-300 mb-2">Style (Optional)</label>
                    <input
                      id="single-speaker-style"
                      type="text"
                      value={singleSpeakerStyle}
                      onChange={(e) => setSingleSpeakerStyle(e.target.value)}
                      className="w-full p-3 bg-slate-900/50 border-2 border-slate-700 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                      placeholder="e.g., Say cheerfully, Whisper softly..."
                    />
                    <div className="relative mt-2">
                      <select
                        id="single-style-preset"
                        onMouseEnter={handleHoverSound}
                        onClick={handleInteractionSound}
                        onChange={(e) => {
                          if (e.target.value) {
                            handleInteractionSound();
                            setSingleSpeakerStyle(e.target.value);
                            e.target.value = ''; // Reset select
                          }
                        }}
                        className="w-full appearance-none bg-slate-900/50 border-2 border-slate-700 rounded-lg py-2 px-3 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-slate-400"
                        value=""
                        aria-label="Select a style preset"
                      >
                        <option value="" disabled>Or select a preset style...</option>
                        {stylePresets.map(group => (
                          <optgroup key={group.category} label={group.category}>
                            {group.presets.map(preset => (
                              <option key={preset} value={preset} className="text-white bg-slate-800">{preset}</option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                        <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="block text-sm font-medium text-slate-300">
                      Configure Speaker Turns
                    </label>
                    <span className={`text-xs ${tokenCountColorClass}`}>
                        Total Tokens: ~{estimatedTokens} / {TOKEN_LIMIT}
                    </span>
                    <button onClick={addSpeaker} onMouseEnter={handleHoverSound} className="flex items-center gap-2 text-sm font-semibold text-cyan-400 hover:text-cyan-300 transition-colors">
                      <PlusIcon className="w-4 h-4" />
                      Add Turn
                    </button>
                  </div>
                  <div className="space-y-3 max-h-60 overflow-y-auto custom-scrollbar pr-2">
                    {speakers.map((speaker) => (
                      <div key={speaker.id} className="p-3 bg-slate-900/50 border-2 border-slate-700 rounded-lg flex items-center gap-4">
                        <div className="flex-grow">
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-white capitalize">{speaker.voice}</span>
                            </div>
                             <p className="text-slate-400 text-sm mt-1 truncate">
                                {speaker.text || <span className="italic">No dialogue entered</span>}
                            </p>
                        </div>
                        <button onClick={() => openEditModal(speaker)} onMouseEnter={handleHoverSound} className="p-2 text-slate-400 hover:text-white transition-colors" aria-label={`Edit turn for ${speaker.voice}`}><EditIcon className="w-5 h-5"/></button>
                        <button onClick={() => removeSpeaker(speaker.id)} onMouseEnter={handleHoverSound} className="p-2 text-slate-400 hover:text-red-500 transition-colors" aria-label={`Remove turn for ${speaker.voice}`}><TrashIcon className="w-5 h-5"/></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {mode === 'single' ? (
                  <div>
                    <label htmlFor="voice-select" className="block text-sm font-medium text-slate-300 mb-2">
                      Select Voice
                    </label>
                    <div className="relative">
                      <select
                        id="voice-select"
                        value={selectedVoice}
                        onMouseEnter={handleHoverSound}
                        onClick={handleInteractionSound}
                        onChange={(e) => {
                          const newVoice = e.target.value as PrebuiltVoice;
                          setSelectedVoice(newVoice);
                          handleVoicePreview(newVoice);
                        }}
                        className="w-full appearance-none bg-slate-900/50 border-2 border-slate-700 rounded-lg py-3 px-4 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300"
                      >
                        {Object.values(PrebuiltVoice).map((voice) => (
                          <option key={voice} value={voice} className="capitalize bg-slate-800 text-white">{voice}</option>
                        ))}
                      </select>
                      {previewLoadingVoice && (
                        <div className="absolute inset-y-0 right-10 flex items-center pr-2 pointer-events-none">
                          <LoadingSpinner className="w-5 h-5 animate-spin text-cyan-400" />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                        <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                      </div>
                    </div>
                  </div>
                ) : (
                    <div className="flex items-center justify-center bg-slate-900/50 border-2 border-slate-700 rounded-lg p-3" onMouseEnter={handleHoverSound}>
                        <label htmlFor="seamless-toggle" className="flex items-center cursor-pointer">
                            <span className="mr-3 text-sm font-medium text-slate-300">Seamless Conversation</span>
                            <div className="relative">
                                <input type="checkbox" id="seamless-toggle" className="sr-only" checked={isSeamless} onChange={() => {
                                  const newState = !isSeamless;
                                  playToggleSound(audioContextRef.current, newState);
                                  setIsSeamless(newState);
                                }} />
                                <div className="block bg-slate-700 w-14 h-8 rounded-full"></div>
                                <div className={`dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${isSeamless ? 'transform translate-x-6 bg-cyan-400' : ''}`}></div>
                            </div>
                        </label>
                    </div>
                )}
                
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label htmlFor="creativity-slider" className="block text-sm font-medium text-slate-300">
                      Creativity: <span className="font-semibold text-cyan-400">{getCreativityLabel(creativityValue)}</span>
                    </label>
                     <div className="flex items-center gap-2" title={useConsistentSeed ? "Output is locked & reproducible" : "Output is creative & varied"}>
                        <label htmlFor="consistent-toggle-btn" className="text-sm font-medium text-slate-400 cursor-pointer select-none">
                            Consistent Output
                        </label>
                        <button
                            id="consistent-toggle-btn"
                            role="switch"
                            aria-checked={useConsistentSeed}
                            onMouseEnter={handleHoverSound}
                            onClick={() => {
                                const newState = !useConsistentSeed;
                                playToggleSound(audioContextRef.current, newState);
                                setUseConsistentSeed(newState)
                            }}
                            className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-cyan-500 ${useConsistentSeed ? 'bg-cyan-600' : 'bg-slate-700'}`}
                        >
                            <span
                                className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform duration-300 ease-in-out flex items-center justify-center ${useConsistentSeed ? 'translate-x-7' : 'translate-x-1'}`}
                            >
                                {useConsistentSeed 
                                    ? <LockIcon className="w-4 h-4 text-cyan-700" /> 
                                    : <SparklesIcon className="w-4 h-4 text-slate-700" />
                                }
                            </span>
                        </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 mb-2">Higher values give more freedom. Consistent output removes randomness. (Temp: {temperature})</p>
                  <div className="flex items-center gap-4">
                      <RobotIcon className="w-6 h-6 text-slate-500" />
                      <input
                        id="creativity-slider"
                        ref={sliderRef}
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={creativityValue}
                        onMouseDown={() => playSliderDownSound(audioContextRef.current)}
                        onMouseUp={() => playSliderUpSound(audioContextRef.current)}
                        onChange={(e) => handleSliderChange(parseInt(e.target.value, 10))}
                        className="w-full temp-slider"
                      />
                      <SparklesIcon className="w-6 h-6 text-cyan-400" />
                  </div>
                </div>
              </div>

              {error && (<div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg text-center animate-pop-in"><p>{error}</p></div>)}
              
              <div className="h-12">
                {isLoading ? (
                  <button
                    onClick={handleCancelGeneration}
                    onMouseEnter={handleHoverSound}
                    className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 active:scale-100 focus:outline-none focus:ring-4 focus:ring-red-500/50 animate-fade-in-up"
                  >
                    <XIcon className="w-6 h-6" />
                    <span>Cancel</span>
                  </button>
                ) : (
                  <button
                    onClick={handleGenerateSpeech}
                    onMouseEnter={handleHoverSound}
                    disabled={isGenerateDisabled}
                    className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-cyan-500 to-teal-600 hover:from-cyan-600 hover:to-teal-700 text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none focus:outline-none focus:ring-4 focus:ring-cyan-500/50"
                  >
                    <SpeakerIcon className="w-6 h-6" />
                    <span>Generate Speech</span>
                  </button>
                )}
              </div>
              
              {audioBuffer && !isLoading && (
                <div className="mt-6 p-6 bg-slate-900/50 border-2 border-slate-700 rounded-lg space-y-4 animate-fade-in-up">
                  <div className="flex items-center gap-4">
                      <button onClick={handlePlayPause} onMouseEnter={handleHoverSound} className={`p-3 bg-cyan-600 hover:bg-cyan-500 rounded-full text-white transition-all shadow-lg shadow-cyan-500/30 ${!isPlaying && 'animate-pulse'}`} aria-label={isPlaying ? "Pause audio" : "Play audio"}>
                          {isPlaying ? <PauseIcon className="w-6 h-6" /> : <PlayIcon className="w-6 h-6" />}
                      </button>
                      <canvas ref={canvasRef} className="flex-grow h-16 w-full rounded-md" aria-hidden="true"></canvas>
                      <div className="flex items-center gap-2 w-32">
                          <button onClick={() => { 
                            const newVolume = volume > 0 ? 0 : 1;
                            playToggleSound(audioContextRef.current, newVolume === 0);
                            handleVolumeChange(newVolume); 
                          }} aria-label={volume > 0 ? "Mute" : "Unmute"}>
                              {volume > 0 ? <VolumeMaxIcon className="w-6 h-6 text-slate-400" /> : <VolumeMuteIcon className="w-6 h-6 text-slate-400" />}
                          </button>
                          <input type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => handleVolumeChange(parseFloat(e.target.value))} className="w-full h-2 appearance-none cursor-pointer bg-slate-700 rounded-full accent-cyan-500" aria-label="Volume control"/>
                      </div>
                  </div>
                  <a href={audioUrl ?? '#'} download={downloadFilename} onMouseEnter={handleHoverSound} onClick={handleInteractionSound} className={`w-full flex items-center justify-center gap-3 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 active:scale-100 ${!audioUrl ? 'opacity-50 cursor-not-allowed' : ''}`} aria-label="Download generated audio as WAV file" >
                    <DownloadIcon className="w-6 h-6" />
                    <span>Download .WAV</span>
                  </a>
                </div>
              )}
            </main>
            <footer className="text-center pt-4 animate-fade-in-up" style={{animationDelay: '600ms'}}>
              <p className="text-xs text-slate-400 tracking-widest font-semibold">
                Ｒ  Λ  Ｎ  Λ
              </p>
            </footer>
          </div>
        </div>
      </div>
      
      {isHistoryVisible && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-end z-50" onClick={closeHistoryPanel}>
          <div
            className={`w-full max-w-md h-full bg-slate-800 border-l border-slate-700 shadow-2xl flex flex-col ${isHistoryClosing ? 'animate-slide-out-right' : 'animate-slide-in-right'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="p-4 border-b border-slate-700 flex justify-between items-center">
              <h2 className="text-xl font-bold text-white flex items-center gap-2"><HistoryIcon className="w-6 h-6"/> Generation History</h2>
              <button onClick={closeHistoryPanel} className="p-2 text-slate-400 hover:text-white transition-colors" aria-label="Close history"><XIcon className="w-6 h-6" /></button>
            </header>
            <div className="p-4 border-b border-slate-700">
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Search by content or filename..."
                        value={historySearchQuery}
                        onChange={(e) => setHistorySearchQuery(e.target.value)}
                        className="w-full bg-slate-900/50 border-2 border-slate-700 rounded-lg py-2 pl-10 pr-8 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all"
                        aria-label="Search history"
                    />
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                        <SearchIcon className="w-5 h-5 text-slate-400" />
                    </div>
                    {historySearchQuery && (
                        <button
                            onClick={() => {
                                playClearSound(audioContextRef.current);
                                setHistorySearchQuery('');
                            }}
                            className="absolute inset-y-0 right-0 flex items-center pr-3"
                            aria-label="Clear search"
                        >
                            <XIcon className="w-5 h-5 text-slate-400 hover:text-white transition-colors" />
                        </button>
                    )}
                </div>
            </div>
            <div className="flex-grow overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {filteredHistory.length > 0 ? (
                filteredHistory.map(item => {
                  const itemText = item.mode === 'single' 
                    ? `${item.style ? `[${item.style}] ` : ''}${item.text}`
                    : item.speakers?.map(s => s.text).join(' ');
                  const isRegenerating = regeneratingHistoryId === item.id;
                  return (
                    <div key={item.id} className="p-4 bg-slate-900/50 rounded-lg border border-slate-700 space-y-3">
                      <p className="text-slate-300 text-sm line-clamp-2">{itemText || "No text provided"}</p>
                      <div className="text-xs text-slate-500 flex justify-between items-center">
                        <span>{new Date(item.timestamp).toLocaleString()}</span>
                        <span className="capitalize bg-slate-700 px-2 py-1 rounded-full">{item.mode}</span>
                      </div>
                      <div className="flex justify-end items-center gap-2 border-t border-slate-700 pt-3 min-h-[44px]">
                        {isRegenerating ? (
                            <div className="flex items-center gap-2 text-slate-400 text-sm">
                              <LoadingSpinner className="w-5 h-5 animate-spin" />
                              <span>Regenerating...</span>
                            </div>
                        ) : (
                          <>
                            <button onClick={() => handleSelectHistoryItem(item)} onMouseEnter={handleHoverSound} className="p-2 text-cyan-400 hover:text-cyan-300 bg-slate-700/50 hover:bg-slate-700 rounded-md transition-colors" aria-label="Load item"><LoadIcon className="w-5 h-5"/></button>
                            <button onClick={() => handleDownloadHistoryItem(item)} onMouseEnter={handleHoverSound} className="p-2 text-slate-300 hover:text-white bg-slate-700/50 hover:bg-slate-700 rounded-md transition-colors" aria-label="Download item"><DownloadIcon className="w-5 h-5"/></button>
                            <button onClick={() => handleDeleteHistoryItem(item.id)} onMouseEnter={handleHoverSound} className="p-2 text-red-500 hover:text-red-400 bg-slate-700/50 hover:bg-slate-700 rounded-md transition-colors" aria-label="Delete item"><TrashIcon className="w-5 h-5"/></button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="text-center text-slate-500 pt-10">
                   {history.length > 0 ? (
                    <>
                      <p>No results found for "{historySearchQuery}".</p>
                      <p className="text-sm">Try a different search term.</p>
                    </>
                  ) : (
                    <>
                      <p>Your generation history is empty.</p>
                      <p className="text-sm">Generated speech will appear here.</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isEditing && editingSpeaker && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-pop-in">
          <div className="w-full max-w-lg bg-slate-800 border border-slate-700 rounded-2xl shadow-xl p-8 space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-white capitalize">Edit {editingSpeaker.voice}'s Turn</h2>
              <button onClick={() => { playClosePanelSound(audioContextRef.current); setIsEditing(false); }} className="p-2 text-slate-400 hover:text-white transition-colors"><XIcon className="w-6 h-6" /></button>
            </div>
            
            <div>
              <label htmlFor="speaker-voice" className="block text-sm font-medium text-slate-300 mb-2">Select Voice</label>
              <div className="relative">
                <select 
                  id="speaker-voice" 
                  value={editingSpeaker.voice} 
                  onMouseEnter={handleHoverSound}
                  onClick={handleInteractionSound}
                  onChange={(e) => {
                      const newVoice = e.target.value as PrebuiltVoice;
                      handleEditingSpeakerChange('voice', newVoice);
                      handleVoicePreview(newVoice);
                  }} 
                  className="w-full appearance-none bg-slate-900/50 border-2 border-slate-700 rounded-lg py-2 px-3 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 capitalize"
                >
                  {Object.values(PrebuiltVoice).map(v => <option key={v} value={v} className="capitalize bg-slate-800 text-white">{v}</option>)}
                </select>
                {previewLoadingVoice && (
                  <div className="absolute inset-y-0 right-10 flex items-center pr-2 pointer-events-none">
                    <LoadingSpinner className="w-5 h-5 animate-spin text-cyan-400" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                </div>
              </div>
            </div>
            
            <div>
              <label htmlFor="speaker-dialogue" className="block text-sm font-medium text-slate-300 mb-2">Dialogue</label>
              <textarea id="speaker-dialogue" value={editingSpeaker.text} onChange={(e) => handleEditingSpeakerChange('text', e.target.value)} className="w-full h-28 p-3 bg-slate-900/50 border-2 border-slate-700 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 resize-none" placeholder={`Enter dialogue for ${editingSpeaker.name}...`}></textarea>
            </div>

            <button onClick={saveEditedSpeaker} onMouseEnter={handleHoverSound} className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-3 px-4 rounded-lg transition-colors">Done</button>
          </div>
        </div>
      )}
    </>
  );
};

export default App;