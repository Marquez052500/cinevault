'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import {
  Clapperboard,
  Lock,
  Aperture,
  AlertCircle,
  Eye,
  EyeOff,
  Sparkles,
  Star,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
} from 'lucide-react';

// Carga el lienzo WebGL 3D únicamente en cliente para 0 errores SSR
const AnamorphicLensCanvas = dynamic(
  () => import('@/components/AnamorphicLensCanvas'),
  { ssr: false }
);

interface ShowcaseMovie {
  id: number;
  title: string;
  year: string;
  director: string;
  rating: string;
  poster: string;
  backdrop: string | null;
}

export default function LoginPage() {
  const [movies, setMovies] = useState<ShowcaseMovie[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [granted, setGranted] = useState(false);

  const heroRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    fetch('/api/tmdb/showcase')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setMovies(data);
        }
      })
      .catch(() => {});
  }, []);

  // Coreografía de entrada estilo créditos cinematográficos con GSAP
  useEffect(() => {
    if (!heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.gsap-reveal', {
        y: 36,
        opacity: 0,
        duration: 0.95,
        stagger: 0.12,
        ease: 'power4.out',
        delay: 0.35,
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  // Rotación automática de escena cada 8 segundos
  useEffect(() => {
    if (movies.length === 0) return;
    const interval = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % movies.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [movies.length]);

  // Parallax del muro de pósters con el cursor
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 60, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 60, damping: 20 });

  const wallParallaxX = useTransform(smoothX, [0, 1600], [16, -16]);
  const wallParallaxY = useTransform(smoothY, [0, 1000], [12, -12]);

  // Tilt 3D de la consola
  const cardX = useMotionValue(0);
  const cardY = useMotionValue(0);
  const smoothCardX = useSpring(cardX, { stiffness: 170, damping: 22 });
  const smoothCardY = useSpring(cardY, { stiffness: 170, damping: 22 });
  const rotateX = useTransform(smoothCardY, [-0.5, 0.5], [7, -7]);
  const rotateY = useTransform(smoothCardX, [-0.5, 0.5], [-7, 7]);

  const handleGlobalMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    mouseX.set(e.clientX);
    mouseY.set(e.clientY);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    cardX.set((e.clientX - rect.left) / rect.width - 0.5);
    cardY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleCardMouseLeave = () => {
    cardX.set(0);
    cardY.set(0);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    cinemaAudio.muted = next;
    if (!next) cinemaAudio.playSprocketTick();
  };

  const selectMovie = (idx: number) => {
    if (idx === -1) return;
    setActiveIdx(idx);
    cinemaAudio.playSlateSnap();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      cinemaAudio.playSlateSnap();
      setError('ACCESO DENEGADO · CREDENCIALES INVÁLIDAS');
      setShakeKey((prev) => prev + 1);
      setLoading(false);
      return;
    }

    cinemaAudio.playShutterEngage();
    setGranted(true);
    setTimeout(() => {
      router.push('/');
      router.refresh();
    }, 1000);
  };

  const third = Math.ceil(movies.length / 3);
  const col1 = movies.slice(0, third);
  const col2 = movies.slice(third, third * 2);
  const col3 = movies.slice(third * 2);
  const currentMovie = movies[activeIdx];

  return (
    <main
      onMouseMove={handleGlobalMouseMove}
      className="relative h-screen w-full bg-[#020204] text-zinc-100 overflow-hidden flex items-center select-none"
    >
      {/* Telón doble de apertura inicial */}
      <motion.div
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 0.85, ease: [0.76, 0, 0.24, 1] }}
        style={{ transformOrigin: 'top' }}
        className="pointer-events-none fixed inset-x-0 top-0 h-1/2 z-50 bg-[#020204] border-b border-amber-500/30"
      />
      <motion.div
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 0.85, ease: [0.76, 0, 0.24, 1] }}
        style={{ transformOrigin: 'bottom' }}
        className="pointer-events-none fixed inset-x-0 bottom-0 h-1/2 z-50 bg-[#020204] border-t border-cyan-500/30"
      />

      {/* =================================================================== */}
      {/* TRANSICIÓN DE OBTURADOR ANAMÓRFICO AL DESBLOQUEAR                   */}
      {/* =================================================================== */}
      <AnimatePresence>
        {granted && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden"
          >
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: [0, 1.8, 1], opacity: [0, 1, 0.25] }}
              transition={{ duration: 0.85, ease: 'easeInOut' }}
              className="absolute w-full h-[3px] bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_60px_#22d3ee]"
            />
            <motion.div
              initial={{ scale: 0.2, rotate: -270, opacity: 0 }}
              animate={{ scale: [0.2, 1.2, 1], rotate: 0, opacity: 1 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="p-6 rounded-full bg-gradient-to-br from-amber-500/25 to-cyan-500/20 border border-amber-400/70 text-amber-300 shadow-[0_0_100px_rgba(245,158,11,0.7)]"
            >
              <Aperture className="w-16 h-16" />
            </motion.div>
            <motion.p
              initial={{ opacity: 0, letterSpacing: '0.1em' }}
              animate={{ opacity: 1, letterSpacing: '0.55em' }}
              transition={{ delay: 0.2, duration: 0.55 }}
              className="mt-6 font-mono text-xs text-amber-300 uppercase"
            >
              PROYECTOR EN LÍNEA · ENTRANDO
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =================================================================== */}
      {/* CAPA 1: BACKDROP HD CON ZOOM KEN BURNS                              */}
      {/* =================================================================== */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <AnimatePresence mode="sync">
          {currentMovie?.backdrop && (
            <motion.img
              key={currentMovie.id}
              src={currentMovie.backdrop}
              alt=""
              initial={{ opacity: 0, scale: 1.2 }}
              animate={{ opacity: 0.38, scale: 1.04 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-r from-[#020204]/95 via-[#020204]/60 to-[#020204]/85" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#020204] via-transparent to-[#020204]/80" />
      </div>

      {/* =================================================================== */}
      {/* CAPA 2: LENTE ÓPTICO 3D WEBGL CON REFRACCIÓN DE CRISTAL             */}
      {/* =================================================================== */}
      <AnamorphicLensCanvas />

      {/* =================================================================== */}
      {/* CAPA 3: MURO 3D INTERACTIVO DE 24 PÓSTERS CON AUDIO MECÁNICO        */}
      {/* =================================================================== */}
      {movies.length > 0 && (
        <motion.div
          style={{ x: wallParallaxX, y: wallParallaxY }}
          className="hidden lg:block fixed -top-28 -bottom-28 right-[18%] w-[54%] [perspective:1500px] z-10"
        >
          <div
            className="grid grid-cols-3 gap-5 h-full"
            style={{
              transform: 'rotateY(-18deg) rotateX(8deg) rotateZ(-6deg) scale(1.08)',
            }}
          >
            {/* Columna 1 */}
            <motion.div
              animate={{ y: ['0%', '-50%'] }}
              transition={{ duration: 68, repeat: Infinity, ease: 'linear' }}
              className="flex flex-col gap-5"
            >
              {[...col1, ...col1].map((movie, i) => {
                const realIndex = movies.findIndex((m) => m.id === movie.id);
                const isSelected = realIndex === activeIdx;
                return (
                  <motion.button
                    type="button"
                    key={`c1-${i}`}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onMouseEnter={() => cinemaAudio.playSprocketTick()}
                    onClick={() => selectMovie(realIndex)}
                    className={`relative text-left rounded-2xl overflow-hidden border-2 transition-all duration-300 shadow-[0_24px_60px_rgba(0,0,0,0.95)] bg-zinc-900 aspect-[2/3] cursor-pointer group ${
                      isSelected
                        ? 'border-amber-400 shadow-[0_0_40px_rgba(245,158,11,0.75)] scale-[1.04] opacity-100'
                        : 'border-white/15 opacity-75 hover:opacity-100 hover:border-amber-300/70'
                    }`}
                  >
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3">
                      <p className="font-semibold text-[11px] text-white truncate">
                        {movie.title}
                      </p>
                      <p className="font-mono text-[9px] text-amber-300 truncate">
                        {movie.director} · {movie.year}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </motion.div>

            {/* Columna 2 (Contramarcha) */}
            <motion.div
              animate={{ y: ['-50%', '0%'] }}
              transition={{ duration: 75, repeat: Infinity, ease: 'linear' }}
              className="flex flex-col gap-5"
            >
              {[...col2, ...col2].map((movie, i) => {
                const realIndex = movies.findIndex((m) => m.id === movie.id);
                const isSelected = realIndex === activeIdx;
                return (
                  <motion.button
                    type="button"
                    key={`c2-${i}`}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onMouseEnter={() => cinemaAudio.playSprocketTick()}
                    onClick={() => selectMovie(realIndex)}
                    className={`relative text-left rounded-2xl overflow-hidden border-2 transition-all duration-300 shadow-[0_24px_60px_rgba(0,0,0,0.95)] bg-zinc-900 aspect-[2/3] cursor-pointer group ${
                      isSelected
                        ? 'border-cyan-400 shadow-[0_0_40px_rgba(34,211,238,0.75)] scale-[1.04] opacity-100'
                        : 'border-white/15 opacity-80 hover:opacity-100 hover:border-cyan-300/70'
                    }`}
                  >
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3">
                      <p className="font-semibold text-[11px] text-white truncate">
                        {movie.title}
                      </p>
                      <p className="font-mono text-[9px] text-cyan-300 truncate">
                        {movie.director} · {movie.year}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </motion.div>

            {/* Columna 3 */}
            <motion.div
              animate={{ y: ['0%', '-50%'] }}
              transition={{ duration: 62, repeat: Infinity, ease: 'linear' }}
              className="flex flex-col gap-5"
            >
              {[...col3, ...col3].map((movie, i) => {
                const realIndex = movies.findIndex((m) => m.id === movie.id);
                const isSelected = realIndex === activeIdx;
                return (
                  <motion.button
                    type="button"
                    key={`c3-${i}`}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onMouseEnter={() => cinemaAudio.playSprocketTick()}
                    onClick={() => selectMovie(realIndex)}
                    className={`relative text-left rounded-2xl overflow-hidden border-2 transition-all duration-300 shadow-[0_24px_60px_rgba(0,0,0,0.95)] bg-zinc-900 aspect-[2/3] cursor-pointer group ${
                      isSelected
                        ? 'border-rose-400 shadow-[0_0_40px_rgba(244,63,94,0.75)] scale-[1.04] opacity-100'
                        : 'border-white/15 opacity-75 hover:opacity-100 hover:border-rose-300/70'
                    }`}
                  >
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3">
                      <p className="font-semibold text-[11px] text-white truncate">
                        {movie.title}
                      </p>
                      <p className="font-mono text-[9px] text-rose-300 truncate">
                        {movie.director} · {movie.year}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </motion.div>
          </div>
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* CAPA 4: CONTENIDO PRINCIPAL (SIN SCROLL, ENCAJE EXACTO 100VH)       */}
      {/* =================================================================== */}
      <div
        ref={heroRef}
        className="relative z-20 w-full max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-14 py-5 h-screen overflow-hidden flex flex-col justify-between pointer-events-none"
      >
        {/* HUD Superior */}
        <header className="flex items-center justify-between font-mono text-[11px] tracking-widest">
          <div className="flex items-center gap-3 bg-black/75 backdrop-blur-xl border border-white/15 px-4 py-2 rounded-full shadow-lg">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
            </span>
            <span className="text-white font-bold">CINEVAULT WEBGL</span>
            <span className="text-zinc-600">|</span>
            <span className="text-cyan-300">ANAMORPHIC 3D OPTICS</span>
          </div>

          {/* Botón de Audio Mecánico */}
          <button
            type="button"
            onClick={toggleMute}
            className="pointer-events-auto flex items-center gap-2 bg-black/75 hover:bg-zinc-900 backdrop-blur-xl border border-white/15 hover:border-amber-400/50 px-4 py-2 rounded-full text-zinc-200 transition cursor-pointer"
          >
            {muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
                <span className="text-zinc-400">AUDIO OFF</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300">AUDIO BOOTH ON</span>
              </>
            )}
          </button>
        </header>

        {/* Centro: Titular GSAP + Consola de Acceso 3D */}
        <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Bloque Editorial animado con GSAP */}
          <div className="hidden lg:block lg:col-span-7 space-y-5 max-w-xl">
            <div className="gsap-reveal inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/75 border border-amber-400/40 text-amber-200 font-mono text-[11px] tracking-wider backdrop-blur-xl shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              WEBGL 3D LENS · HAZ CLIC EN UN PÓSTER
            </div>

            <h2 className="gsap-reveal text-5xl xl:text-6xl font-extrabold tracking-tight leading-[1.03] text-white drop-shadow-[0_8px_32px_rgba(0,0,0,0.95)]">
              El cine visto desde{' '}
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-amber-300 to-rose-400">
                la sala de montaje.
              </span>
            </h2>

            <p className="gsap-reveal text-base text-zinc-200/90 leading-relaxed drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]">
              Bitácora privada de análisis cinematográfico. Desglosa dirección de
              fotografía, diseño sonoro, guion, puesta en escena y ritmo con
              telemetría técnica.
            </p>
          </div>

          {/* Consola de Acceso Flotante con Tilt 3D y Láser Cónico */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end pointer-events-auto [perspective:1200px]">
            <motion.div
              key={shakeKey}
              onMouseMove={handleCardMouseMove}
              onMouseLeave={handleCardMouseLeave}
              style={{ rotateX, rotateY }}
              initial={{ opacity: 0, y: 30, scale: 0.94 }}
              animate={
                shakeKey > 0
                  ? {
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      x: [0, -12, 12, -9, 9, -5, 5, 0],
                    }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={{ delay: 0.35, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-md rounded-3xl p-[1.5px] overflow-hidden shadow-[0_30px_120px_rgba(0,0,0,0.95)]"
            >
              {/* Haz láser giratorio */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
                className="pointer-events-none absolute -inset-[100%] bg-[conic-gradient(from_0deg,transparent_0deg,transparent_245deg,#22d3ee_285deg,#f59e0b_325deg,#f43f5e_350deg,transparent_360deg)]"
              />

              <div className="relative rounded-[22.5px] bg-[#07070b]/92 backdrop-blur-2xl p-7 sm:p-8 overflow-hidden">
                {/* Identidad */}
                <div className="flex items-center gap-3.5 mb-7">
                  <motion.div
                    whileHover={{ rotate: 180, scale: 1.08 }}
                    onMouseEnter={() => cinemaAudio.playSprocketTick()}
                    transition={{ type: 'spring', stiffness: 220, damping: 14 }}
                    className="p-3 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-zinc-950 shadow-[0_0_28px_rgba(245,158,11,0.55)] cursor-pointer"
                  >
                    <Clapperboard className="w-6 h-6 stroke-[2.2]" />
                  </motion.div>
                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-white">
                      CineVault
                    </h1>
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-300">
                      Private Screening Room
                    </p>
                  </div>
                </div>

                {/* Formulario */}
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-mono text-[11px] uppercase tracking-wider text-zinc-300">
                        Correo de Acceso
                      </label>
                      {focusedField === 'email' && (
                        <span className="font-mono text-[10px] text-cyan-400">
                          ● ACTIVO
                        </span>
                      )}
                    </div>
                    <div
                      className={`rounded-xl p-[1px] transition-all duration-300 ${
                        focusedField === 'email'
                          ? 'bg-gradient-to-r from-cyan-400 via-amber-400 to-rose-400 shadow-[0_0_20px_rgba(34,211,238,0.25)]'
                          : 'bg-zinc-800'
                      }`}
                    >
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        onFocus={() => {
                          setFocusedField('email');
                          cinemaAudio.playSprocketTick();
                        }}
                        onBlur={() => setFocusedField(null)}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-[#050508] rounded-[11px] px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#050508] [&:-webkit-autofill]:[-webkit-text-fill-color:#ffffff]"
                        placeholder="tu@correo.com"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-mono text-[11px] uppercase tracking-wider text-zinc-300">
                        Contraseña
                      </label>
                      {focusedField === 'password' && (
                        <span className="font-mono text-[10px] text-amber-400">
                          ● CIFRADO
                        </span>
                      )}
                    </div>
                    <div
                      className={`relative rounded-xl p-[1px] transition-all duration-300 ${
                        focusedField === 'password'
                          ? 'bg-gradient-to-r from-amber-400 via-rose-400 to-cyan-400 shadow-[0_0_20px_rgba(245,158,11,0.25)]'
                          : 'bg-zinc-800'
                      }`}
                    >
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        onFocus={() => {
                          setFocusedField('password');
                          cinemaAudio.playSprocketTick();
                        }}
                        onBlur={() => setFocusedField(null)}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-[#050508] rounded-[11px] pl-4 pr-11 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#050508] [&:-webkit-autofill]:[-webkit-text-fill-color:#ffffff]"
                        placeholder="••••••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-amber-300 transition cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="flex items-center gap-2.5 font-mono text-[11px] text-rose-300 bg-rose-950/70 border border-rose-500/40 rounded-xl p-3"
                      >
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>{error}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="pt-2">
                    <motion.button
                      type="submit"
                      disabled={loading || granted}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onMouseEnter={() => cinemaAudio.playSprocketTick()}
                      className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 p-[1px] shadow-[0_0_32px_rgba(245,158,11,0.45)] cursor-pointer disabled:opacity-50"
                    >
                      <div className="relative flex items-center justify-center gap-2.5 rounded-[11px] bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 group-hover:from-amber-300 group-hover:to-orange-400 py-3.5 text-zinc-950 font-bold text-sm tracking-wide transition">
                        <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
                        <Lock className="w-4 h-4 stroke-[2.5]" />
                        <span>
                          {loading ? 'VERIFICANDO...' : 'ENTRAR A LA BÓVEDA'}
                        </span>
                      </div>
                    </motion.button>
                  </div>
                </form>

                <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between font-mono text-[10px] text-zinc-400">
                  <span>SINGLE-USER VAULT</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                    ● RLS LOCKED
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* PIE DE PANTALLA: REPRODUCTOR DE ESCENA ACTIVA + 5 EJES TÉCNICOS     */}
        {/* =================================================================== */}
        <footer className="flex flex-wrap items-end justify-between gap-4">
          {currentMovie ? (
            <div className="pointer-events-auto flex items-center gap-3 bg-black/85 backdrop-blur-xl border border-white/15 rounded-2xl p-2 pr-4 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentMovie.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.25 }}
                  className="flex items-center gap-3"
                >
                  <img
                    src={currentMovie.poster}
                    alt={currentMovie.title}
                    className="w-10 h-14 rounded-xl object-cover border border-amber-400/40"
                  />
                  <div className="space-y-0.5 max-w-[230px]">
                    <p className="font-mono text-[10px] text-amber-400 uppercase tracking-wider">
                      ● ESCENA {activeIdx + 1} / {movies.length}
                    </p>
                    <p className="font-bold text-xs text-white truncate">
                      {currentMovie.title}{' '}
                      <span className="text-zinc-400 font-normal">
                        ({currentMovie.year})
                      </span>
                    </p>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-300">
                      <span className="truncate">Dir. {currentMovie.director}</span>
                      <span className="inline-flex items-center gap-1 text-amber-300 shrink-0">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {currentMovie.rating}
                      </span>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center gap-1 pl-2 border-l border-white/10">
                <button
                  type="button"
                  onClick={() =>
                    selectMovie((activeIdx - 1 + movies.length) % movies.length)
                  }
                  className="p-2 rounded-xl bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-300 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => selectMovie((activeIdx + 1) % movies.length)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-300 transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div />
          )}

          <div className="hidden xl:flex items-center gap-5 bg-black/70 backdrop-blur-xl border border-white/10 px-5 py-2.5 rounded-full font-mono text-[10px] text-zinc-300">
            <span className="text-cyan-300">01 FOTOGRAFÍA</span>
            <span className="text-amber-300">02 GUION</span>
            <span className="text-rose-300">03 SONIDO</span>
            <span className="text-purple-300">04 DIRECCIÓN</span>
            <span className="text-emerald-300">05 RITMO</span>
          </div>
        </footer>
      </div>
    </main>
  );
}