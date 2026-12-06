'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, SkipForward } from 'lucide-react';

const TRACKS = [
  {
    title: '75 Brazil Street',
    src: encodeURI('/audio/75 Brazil Street (Original Mix).mp3'),
  },
];

const STORAGE_MUTED_KEY = 'cinevault_score_muted';
const STORAGE_VOL_KEY = 'cinevault_score_vol';

export default function AmbientScorePlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.25);

  useEffect(() => {
    const savedMuted = localStorage.getItem(STORAGE_MUTED_KEY) === 'true';
    const savedVol = Number(localStorage.getItem(STORAGE_VOL_KEY));
    setIsMuted(savedMuted);
    if (!Number.isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
      setVolume(savedVol);
    }
  }, []);

  useEffect(() => {
    const currentTrack = TRACKS[trackIndex] || TRACKS[0];
    if (!currentTrack) return;

    const audio = new Audio(currentTrack.src);
    audio.loop = true;
    audio.volume = isMuted ? 0 : volume;
    audioRef.current = audio;

    let unlockCleanup: (() => void) | null = null;

    const startPlayback = async () => {
      if (isMuted) {
        setIsPlaying(false);
        return;
      }
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        const unlock = async () => {
          try {
            if (audioRef.current && !isMuted) {
              await audioRef.current.play();
              setIsPlaying(true);
            }
          } catch {
            setIsPlaying(false);
          }
        };
        window.addEventListener('pointerdown', unlock, { once: true });
        window.addEventListener('keydown', unlock, { once: true });
        unlockCleanup = () => {
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        };
      }
    };

    startPlayback();

    return () => {
      if (unlockCleanup) unlockCleanup();
      audio.pause();
      audioRef.current = null;
    };
  }, [trackIndex]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
    localStorage.setItem(STORAGE_MUTED_KEY, String(isMuted));
    localStorage.setItem(STORAGE_VOL_KEY, String(volume));
  }, [isMuted, volume]);

  const togglePlayMute = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying && !isMuted) {
      audio.pause();
      setIsPlaying(false);
      setIsMuted(true);
    } else {
      setIsMuted(false);
      audio.volume = volume > 0 ? volume : 0.25;
      if (volume === 0) setVolume(0.25);
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const nextTrack = () => {
    if (TRACKS.length <= 1) return;
    setTrackIndex((prev) => (prev + 1) % TRACKS.length);
  };

  const active = isPlaying && !isMuted;

  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/70 border border-white/10 font-mono text-[11px]">
      <button
        type="button"
        onClick={togglePlayMute}
        title={active ? 'Silenciar música de fondo' : 'Activar música de fondo'}
        className="flex items-center gap-1.5 text-zinc-300 hover:text-white transition cursor-pointer"
      >
        {active ? (
          <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        ) : (
          <VolumeX className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        )}
        <span className="hidden lg:inline text-[10px] tracking-wider">
          {active ? 'SCORE' : 'MUTE'}
        </span>
      </button>

      {active && (
        <input
          type="range"
          min={0.05}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          aria-label="Volumen de música de fondo"
          className="hidden xl:block w-14 accent-amber-400 cursor-pointer"
        />
      )}

      {TRACKS.length > 1 && (
        <button
          type="button"
          onClick={nextTrack}
          title={`Siguiente pista (${TRACKS[trackIndex]?.title})`}
          className="p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-amber-300 transition cursor-pointer"
        >
          <SkipForward className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}