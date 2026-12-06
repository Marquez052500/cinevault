'use client';

import {
  FormEvent,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  WatchFormat,
  WatchLogEntry,
  YearMovieInput,
  getCycle2027Score,
  getDisplayScore,
  isCycle2027Entry,
} from '@/types/vault';
import {
  Film,
  Award,
  Camera,
  Clapperboard,
  Activity,
  UserCheck,
  Tags,
  Clock,
  CalendarRange,
  Layers,
  Repeat,
  X,
  Globe2,
  Hourglass,
  Sparkles,
  Clapperboard as ReelIcon,
  Plus,
  Search,
  Check,
  Trash2,
} from 'lucide-react';

interface TechnicalTelemetryProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
  onOpenVault?: () => void;
  onAddYearMovie?: (input: YearMovieInput) => Promise<void> | void;
  onDeleteYearMovie?: (entryId: string) => Promise<void> | void;
}

interface ArchiveModalState {
  eyebrow: string;
  title: string;
  items: WatchLogEntry[];
}

interface TmdbCandidate {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;
  runtime: number | null;
  director: string | null;
}

type CastFilter = 'ALL' | 'FEMALE' | 'MALE';

interface MovieWithRuntime extends WatchLogEntry {
  runtimeMinutes: number;
}

interface PointerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: number;
  pulse: number;
  pulseX: number;
  pulseY: number;
}

type CardTheme = 'silver-frost' | 'platinum-mist' | 'ice-quartz';

interface WebGLCardCanvasProps {
  theme: CardTheme;
  pointerRef: React.MutableRefObject<PointerState>;
  seed?: number;
}

/**
 * Contador numérico animado con física de resorte (odómetro suave)
 */
function AnimatedMetricCounter({
  value,
  decimals = 0,
  suffix = '',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
}) {
  const motionVal = useMotionValue(0);
  const springVal = useSpring(motionVal, {
    stiffness: 95,
    damping: 20,
    mass: 0.9,
  });
  const [display, setDisplay] = useState(() =>
    decimals > 0 ? (0).toFixed(decimals) : '0'
  );

  useEffect(() => {
    motionVal.set(value);
  }, [value, motionVal]);

  useEffect(() => {
    const unsubscribe = springVal.on('change', (latest) => {
      if (decimals > 0) {
        setDisplay(latest.toFixed(decimals));
      } else {
        setDisplay(String(Math.round(latest)));
      }
    });
    return unsubscribe;
  }, [springVal, decimals]);

  return (
    <span>
      {display}
      {suffix}
    </span>
  );
}

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;
  uniform vec2 u_resolution;
  uniform vec2 u_pointer;
  uniform vec2 u_velocity;
  uniform float u_pointerActive;
  uniform float u_time;
  uniform float u_seed;
  uniform float u_pulse;
  uniform vec2 u_pulsePos;
  uniform vec3 u_c1;
  uniform vec3 u_c2;
  uniform vec3 u_c3;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Facetas de cristal / nebulosa plateada suave
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  // Micro-partículas cristalinas flotando en el haz
  float dustLayer(vec2 uv, float t, float scale) {
    vec2 grid = uv * scale + vec2(t * 0.12, -t * 0.18);
    vec2 id = floor(grid);
    vec2 f = fract(grid) - 0.5;
    float h = hash(id + u_seed);
    if (h < 0.8) return 0.0;
    vec2 jitter = vec2(sin(t * 1.2 + h * 18.0), cos(t * 1.0 + h * 12.0)) * 0.25;
    float d = length(f - jitter);
    float twinkle = 0.5 + 0.5 * sin(t * 3.0 + h * 36.0);
    return smoothstep(0.13, 0.0, d) * twinkle * 0.65;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect + 0.5, uv.y);
    float t = u_time;

    vec2 q = vec2(
      fbm(p * 2.1 + vec2(t * 0.15, -t * 0.1) + u_seed),
      fbm(p * 2.1 + vec2(-t * 0.12, t * 0.18) + u_seed * 1.4)
    );
    float nebula = fbm(p * 2.4 + q * 1.65 - vec2(0.0, t * 0.14));

    // Haz plateado diagonal sutil
    float beamAngle = (p.x - 0.18) * 0.72 - (1.0 - p.y) * 0.68 + sin(t * 0.5 + u_seed) * 0.07;
    float projectorBeam = exp(-pow(beamAngle * 3.6, 2.0)) * (0.4 + 0.6 * nebula);

    // Refracción sutil con leve desplazamiento cromático plateado
    vec2 ptr = vec2((u_pointer.x - 0.5) * aspect + 0.5, 1.0 - u_pointer.y);
    vec2 velShift = u_velocity * 0.018;

    float dR = length(p - (ptr + velShift));
    float dG = length(p - ptr);
    float dB = length(p - (ptr - velShift));

    float haloR = exp(-pow(dR * 3.1, 2.0));
    float haloG = exp(-pow(dG * 3.2, 2.0));
    float haloB = exp(-pow(dB * 3.1, 2.0));

    // Reflejo cristalino horizontal suave
    float anamorphicStreak =
      exp(-abs(p.y - ptr.y) * 32.0) *
      exp(-abs(p.x - ptr.x) * 2.6) *
      (0.22 + 0.55 * u_pointerActive);

    // Onda cristalina al hacer clic
    vec2 pulseOrigin = vec2((u_pulsePos.x - 0.5) * aspect + 0.5, 1.0 - u_pulsePos.y);
    float pulseDist = length(p - pulseOrigin);
    float rippleRadius = u_pulse * 1.3;
    float rippleRing =
      exp(-pow((pulseDist - rippleRadius) * 18.0, 2.0)) *
      (1.0 - u_pulse) *
      step(0.001, u_pulse);

    float dust = dustLayer(p, t, 10.0) + dustLayer(p + 0.37, t * 0.7, 16.0) * 0.5;

    vec3 silverBase = vec3(0.82, 0.85, 0.90);
    vec3 color = vec3(0.0);
    color += mix(silverBase, u_c1, 0.34) * (projectorBeam * 0.65 + nebula * 0.42);
    color += mix(silverBase, u_c2, 0.28) * (haloR * 0.45 + haloG * 0.55 + anamorphicStreak * 0.45);
    color += mix(silverBase, u_c3, 0.32) * (haloB * 0.55 + rippleRing * 1.15);
    color += vec3(0.94, 0.96, 1.0) * (dust * (0.35 + projectorBeam * 0.65) + rippleRing * 0.75);

    float alpha = clamp(
      projectorBeam * 0.22 +
      nebula * 0.16 +
      (haloR + haloG + haloB) * 0.09 * (0.4 + 0.5 * u_pointerActive) +
      anamorphicStreak * 0.22 +
      rippleRing * 0.45 +
      dust * 0.28,
      0.0,
      0.62
    );

    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function WebGLCardCanvas({
  theme,
  pointerRef,
  seed = 1,
}: WebGLCardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPosition = gl.getAttribLocation(program, 'a_position');
    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uPointer = gl.getUniformLocation(program, 'u_pointer');
    const uVelocity = gl.getUniformLocation(program, 'u_velocity');
    const uPointerActive = gl.getUniformLocation(program, 'u_pointerActive');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uSeed = gl.getUniformLocation(program, 'u_seed');
    const uPulse = gl.getUniformLocation(program, 'u_pulse');
    const uPulsePos = gl.getUniformLocation(program, 'u_pulsePos');
    const uC1 = gl.getUniformLocation(program, 'u_c1');
    const uC2 = gl.getUniformLocation(program, 'u_c2');
    const uC3 = gl.getUniformLocation(program, 'u_c3');

    // Paletas cristalizadas plateadas con tintes suaves (poco saturados)
    const palettes: Record<
      CardTheme,
      [
        [number, number, number],
        [number, number, number],
        [number, number, number]
      ]
    > = {
      'silver-frost': [
        [0.92, 0.87, 0.74], // Champán plata suave
        [0.82, 0.86, 0.92], // Cromo claro
        [0.72, 0.88, 0.94], // Hielo / cian muy suave
      ],
      'platinum-mist': [
        [0.90, 0.82, 0.75], // Platino cálido suave
        [0.88, 0.78, 0.86], // Cuarzo rosa pálido
        [0.78, 0.83, 0.92], // Plata azulada
      ],
      'ice-quartz': [
        [0.74, 0.89, 0.93], // Cristal hielo suave
        [0.76, 0.91, 0.85], // Menta glaciar tenue
        [0.86, 0.88, 0.93], // Plata neutra
      ],
    };

    const [c1, c2, c3] = palettes[theme];

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const h = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    let rafId = 0;
    const startTime = performance.now();
    let smoothPtrX = 0.5;
    let smoothPtrY = 0.5;
    let smoothVx = 0;
    let smoothVy = 0;
    let smoothActive = 0.45;

    const render = (now: number) => {
      const elapsed = (now - startTime) * 0.001;
      const target = pointerRef.current;

      const autoX = 0.5 + Math.cos(elapsed * 0.75 + seed) * 0.34;
      const autoY = 0.5 + Math.sin(elapsed * 0.65 + seed) * 0.28;
      const goalX = target.active > 0 ? target.x : autoX;
      const goalY = target.active > 0 ? target.y : autoY;
      const goalActive = target.active > 0 ? 1 : 0.45;

      const prevX = smoothPtrX;
      const prevY = smoothPtrY;
      smoothPtrX += (goalX - smoothPtrX) * 0.14;
      smoothPtrY += (goalY - smoothPtrY) * 0.14;
      smoothVx += ((smoothPtrX - prevX) * 18 - smoothVx) * 0.18;
      smoothVy += ((smoothPtrY - prevY) * 18 - smoothVy) * 0.18;
      smoothActive += (goalActive - smoothActive) * 0.12;

      if (target.pulse > 0) {
        target.pulse = Math.min(1, target.pulse + 0.028);
        if (target.pulse >= 1) target.pulse = 0;
      }

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
      gl.enableVertexAttribArray(aPosition);
      gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform2f(uPointer, smoothPtrX, smoothPtrY);
      gl.uniform2f(uVelocity, smoothVx, smoothVy);
      gl.uniform1f(uPointerActive, smoothActive);
      gl.uniform1f(uTime, elapsed);
      gl.uniform1f(uSeed, seed);
      gl.uniform1f(uPulse, target.pulse);
      gl.uniform2f(uPulsePos, target.pulseX, target.pulseY);
      gl.uniform3f(uC1, c1[0], c1[1], c1[2]);
      gl.uniform3f(uC2, c2[0], c2[1], c2[2]);
      gl.uniform3f(uC3, c3[0], c3[1], c3[2]);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      gl.deleteBuffer(positionBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [theme, pointerRef, seed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
    />
  );
}

interface Card3DWrapperProps {
  children: (state: { hovered: boolean }) => React.ReactNode;
  theme: CardTheme;
  seed: number;
  delay?: number;
  onClick?: () => void;
}

function Card3DWrapper({
  children,
  theme,
  seed,
  delay = 0,
  onClick,
}: Card3DWrapperProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<PointerState>({
    x: 0.5,
    y: 0.5,
    vx: 0,
    vy: 0,
    active: 0,
    pulse: 0,
    pulseX: 0.5,
    pulseY: 0.5,
  });

  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const smoothX = useSpring(mouseX, { stiffness: 280, damping: 22, mass: 0.55 });
  const smoothY = useSpring(mouseY, { stiffness: 280, damping: 22, mass: 0.55 });

  const rotateX = useTransform(smoothY, [0, 1], [15, -15]);
  const rotateY = useTransform(smoothX, [0, 1], [-17, 17]);

  const spotX = useTransform(smoothX, (v) => `${(v * 100).toFixed(1)}%`);
  const spotY = useTransform(smoothY, (v) => `${(v * 100).toFixed(1)}%`);

  const glareX = useTransform(smoothX, (v) => `${((1 - v) * 100).toFixed(1)}%`);
  const glareY = useTransform(smoothY, (v) => `${((1 - v) * 100).toFixed(1)}%`);

  const spotlightColor =
    theme === 'ice-quartz'
      ? 'rgba(186, 230, 253, 0.16)'
      : theme === 'platinum-mist'
      ? 'rgba(244, 214, 230, 0.15)'
      : 'rgba(226, 232, 240, 0.17)';

  const spotlightBg = useMotionTemplate`radial-gradient(240px circle at ${spotX} ${spotY}, ${spotlightColor}, transparent 72%)`;
  const glassGlareBg = useMotionTemplate`radial-gradient(200px circle at ${glareX} ${glareY}, rgba(255,255,255,0.14), transparent 70%)`;

  const updatePointer = (clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    mouseX.set(nx);
    mouseY.set(ny);
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;
    pointerRef.current.active = 1;
  };

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    updatePointer(e.clientX, e.clientY);
  };

  const handleEnter = () => {
    setHovered(true);
  };

  const handleLeave = () => {
    setHovered(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
    pointerRef.current.active = 0;
  };

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      pointerRef.current.pulseX = Math.min(
        1,
        Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))
      );
      pointerRef.current.pulseY = Math.min(
        1,
        Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height))
      );
      pointerRef.current.pulse = 0.01;
    }
    onClick?.();
  };

  const conicStops =
    theme === 'ice-quartz'
      ? 'from-slate-300/75 via-cyan-200/55 via-zinc-200/75 via-emerald-200/45 to-slate-300/75'
      : theme === 'platinum-mist'
      ? 'from-zinc-300/75 via-rose-200/55 via-slate-200/75 via-amber-100/55 to-zinc-300/75'
      : 'from-slate-200/80 via-amber-100/60 via-zinc-300/75 via-sky-200/50 to-slate-200/80';

  return (
    <div style={{ perspective: '1200px' }} className="h-full">
      <motion.div
        ref={cardRef}
        initial={{ opacity: 0, y: 26, rotateX: 10, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
        transition={{
          duration: 0.55,
          delay,
          ease: [0.16, 1, 0.3, 1],
        }}
        whileHover={{ y: -7, scale: 1.015 }}
        whileTap={{ scale: 0.98 }}
        onMouseEnter={handleEnter}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        onClick={handleClick}
        style={{
          transformStyle: 'preserve-3d',
          rotateX,
          rotateY,
        }}
        className={`group relative h-full will-change-transform ${
          onClick ? 'cursor-pointer' : ''
        }`}
      >
        {/* Borde cristalizado plateado con leve tinte */}
        <div className="pointer-events-none absolute -inset-[1px] rounded-2xl overflow-hidden opacity-70 group-hover:opacity-100 transition-opacity duration-300">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{
              duration: hovered ? 6 : 11 + seed,
              repeat: Infinity,
              ease: 'linear',
            }}
            className={`w-[230%] h-[230%] -left-[65%] -top-[65%] relative bg-conic ${conicStops} blur-[1px]`}
          />
        </div>

        {/* Aura plateada suave */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[3px] rounded-2xl bg-gradient-to-br ${
            theme === 'ice-quartz'
              ? 'from-slate-200/15 via-cyan-200/10 to-zinc-300/15'
              : theme === 'platinum-mist'
              ? 'from-zinc-200/15 via-rose-200/10 to-slate-300/15'
              : 'from-slate-200/18 via-amber-100/10 to-zinc-300/15'
          } opacity-45 group-hover:opacity-85 blur-md transition-opacity duration-300`}
        />

        <div
          style={{ transformStyle: 'preserve-3d' }}
          className="relative h-full overflow-hidden rounded-2xl"
        >
          <WebGLCardCanvas theme={theme} pointerRef={pointerRef} seed={seed} />

          <motion.div
            aria-hidden="true"
            style={{ background: spotlightBg }}
            className="pointer-events-none absolute inset-0 z-[4] opacity-75 group-hover:opacity-100 transition-opacity duration-300"
          />

          <motion.div
            aria-hidden="true"
            style={{ background: glassGlareBg }}
            className="pointer-events-none absolute inset-0 z-[5] opacity-0 group-hover:opacity-100 transition-opacity duration-300 mix-blend-screen"
          />

          <div
            style={{
              transform: hovered ? 'translateZ(22px)' : 'translateZ(0px)',
              transformStyle: 'preserve-3d',
            }}
            className="relative z-10 h-full transition-transform duration-300 ease-out"
          >
            {children({ hovered })}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

const KNOWN_ACTRESSES = new Set([
  'scarlett johansson',
  'jennifer lawrence',
  'emma stone',
  'margot robbie',
  'sigourney weaver',
  'jodie foster',
  'uma thurman',
  'nicole kidman',
  'charlize theron',
  'amy adams',
  'saoirse ronan',
  'florence pugh',
  'anne hathaway',
  'cate blanchett',
  'kate winslet',
  'natalie portman',
  'sandra bullock',
  'julia roberts',
  'meryl streep',
  'viola davis',
  'zendaya',
  'ana de armas',
  'rebecca ferguson',
  'emily blunt',
  'rachel mcadams',
  'keira knightley',
  'halle berry',
  'michelle rodriguez',
  'gal gadot',
  'bryce dallas howard',
  'jennifer connelly',
  'naomi watts',
  'julianne moore',
  'helena bonham carter',
  'toni collette',
  'anya taylor-joy',
  'aubrey plaza',
  'elizabeth olsen',
  'brie larson',
  'dakota fanning',
  'elle fanning',
  'chloë grace moretz',
  'chloe grace moretz',
  'kirsten dunst',
  'drew barrymore',
  'cameron diaz',
  'angelina jolie',
  'salma hayek',
  'penélope cruz',
  'penelope cruz',
]);

const COUNTRY_NAMES: Record<string, string> = {
  US: 'Estados Unidos',
  GB: 'Reino Unido',
  FR: 'Francia',
  JP: 'Japón',
  KR: 'Corea del Sur',
  DE: 'Alemania',
  ES: 'España',
  IT: 'Italia',
  CA: 'Canadá',
  AU: 'Australia',
  CN: 'China',
  HK: 'Hong Kong',
  IN: 'India',
  BR: 'Brasil',
  MX: 'México',
  AR: 'Argentina',
  CO: 'Colombia',
  SE: 'Suecia',
  DK: 'Dinamarca',
  NO: 'Noruega',
  BE: 'Bélgica',
  NL: 'Países Bajos',
  CH: 'Suiza',
  IE: 'Irlanda',
  NZ: 'Nueva Zelanda',
  RU: 'Rusia',
  PL: 'Polonia',
  TH: 'Tailandia',
  TW: 'Taiwán',
};

function formatCountryCode(raw: string): { code: string; label: string } {
  const clean = raw.trim();
  const upper = clean.toUpperCase();
  if (COUNTRY_NAMES[upper]) {
    return { code: upper, label: COUNTRY_NAMES[upper] };
  }
  return {
    code: upper.slice(0, 2) || 'INT',
    label: clean,
  };
}

function extractMovieCountries(movie: unknown): { code: string; label: string }[] {
  if (!movie || typeof movie !== 'object') return [];
  const m = movie as Record<string, unknown>;
  const results: { code: string; label: string }[] = [];

  if (Array.isArray(m.origin_country)) {
    m.origin_country.forEach((entry) => {
      if (typeof entry === 'string' && entry.trim()) {
        results.push(formatCountryCode(entry));
      }
    });
  }

  if (Array.isArray(m.countries)) {
    m.countries.forEach((entry) => {
      if (typeof entry === 'string' && entry.trim()) {
        results.push(formatCountryCode(entry));
      }
    });
  }

  if (Array.isArray(m.production_countries)) {
    m.production_countries.forEach((entry) => {
      if (typeof entry === 'string' && entry.trim()) {
        results.push(formatCountryCode(entry));
      } else if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        const iso = typeof obj.iso_3166_1 === 'string' ? obj.iso_3166_1 : '';
        const name = typeof obj.name === 'string' ? obj.name : '';
        if (iso || name) {
          const parsed = formatCountryCode(iso || name);
          results.push({
            code: parsed.code,
            label: name || parsed.label,
          });
        }
      }
    });
  }

  const seen = new Set<string>();
  return results.filter((item) => {
    const key = `${item.code}-${item.label.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function formatMinutesLabel(mins: number): string {
  if (!mins || mins <= 0) return '—';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();
}

function resolvePosterUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `https://image.tmdb.org/t/p/w342${normalizedPath}`;
}

async function fetchTmdbMovieDetailById(
  tmdbId: number,
  fallbackTitle = '',
  fallbackYear: number | null = null,
  fallbackPoster: string | null = null
): Promise<TmdbCandidate | null> {
  if (!tmdbId) return null;

  try {
    const res = await fetch(`/api/tmdb?id=${encodeURIComponent(String(tmdbId))}`);
    if (!res.ok) return null;
    const detail = await res.json();

    return {
      tmdbId: Number(detail?.tmdb_id) || tmdbId,
      title: String(detail?.title || fallbackTitle || ''),
      releaseYear:
        typeof detail?.release_year === 'number'
          ? detail.release_year
          : fallbackYear,
      posterUrl: resolvePosterUrl(detail?.poster_url) || fallbackPoster,
      runtime:
        typeof detail?.runtime === 'number' && detail.runtime > 0
          ? detail.runtime
          : null,
      director:
        typeof detail?.director === 'string' && detail.director !== 'Desconocido'
          ? detail.director
          : null,
    };
  } catch {
    return null;
  }
}

async function searchMovieCandidates(query: string): Promise<TmdbCandidate[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  try {
    const res = await fetch(
      `/api/tmdb?query=${encodeURIComponent(cleanQuery)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const rawList = Array.isArray(data)
      ? data
      : Array.isArray(data?.results)
      ? data.results
      : [];

    const baseCandidates: TmdbCandidate[] = rawList
      .slice(0, 6)
      .map((item: Record<string, unknown>) => {
        const yearRaw =
          typeof item.release_year === 'number'
            ? item.release_year
            : typeof item.release_date === 'string' &&
              item.release_date.length >= 4
            ? Number(item.release_date.slice(0, 4))
            : null;

        return {
          tmdbId: Number(item.tmdb_id || item.id) || 0,
          title: String(item.title || item.name || cleanQuery),
          releaseYear: yearRaw && !Number.isNaN(yearRaw) ? yearRaw : null,
          posterUrl:
            resolvePosterUrl(item.poster_url) ||
            resolvePosterUrl(item.poster_path),
          runtime:
            typeof item.runtime === 'number' && item.runtime > 0
              ? item.runtime
              : null,
          director: typeof item.director === 'string' ? item.director : null,
        };
      });

    const enriched = await Promise.all(
      baseCandidates.map(async (cand) => {
        if (!cand.tmdbId || (cand.runtime && cand.runtime > 0)) return cand;
        const detail = await fetchTmdbMovieDetailById(
          cand.tmdbId,
          cand.title,
          cand.releaseYear,
          cand.posterUrl
        );
        return detail ? { ...cand, ...detail } : cand;
      })
    );

    return enriched;
  } catch {
    return [];
  }
}

function buildCycle2027Entry(
  input: YearMovieInput,
  index: number
): WatchLogEntry {
  const nowIso = new Date().toISOString();
  const watchedDate = input.watchedAt || `2027-${nowIso.slice(5, 10)}`;
  const clampedRating = Number(
    Math.min(10, Math.max(0, Number(input.rating) || 0)).toFixed(1)
  );
  const cleanTitle = input.title.trim();
  const resolvedRuntime =
    typeof input.runtime === 'number' && input.runtime > 0
      ? Math.round(input.runtime)
      : null;

  return {
    id: `c2027-${Date.now()}-${index}`,
    user_id: 'cycle-2027-bucket',
    movie_id: `c2027-movie-${Date.now()}-${index}`,
    watched_at: watchedDate,
    format: input.format || 'Cine',
    rewatch: false,
    cinematography: clampedRating,
    screenplay: clampedRating,
    sound: clampedRating,
    direction: clampedRating,
    pacing: clampedRating,
    personal_note: null,
    created_at: nowIso,
    archive_bucket: 'CYCLE_2027',
    year_rating: clampedRating,
    scene_notes: [],
    movies: {
      id: `c2027-movie-${Date.now()}-${index}`,
      tmdb_id: input.tmdbId ?? 0,
      title: cleanTitle,
      release_year: input.releaseYear ?? 2027,
      director: input.director ?? null,
      cinematographer: null,
      poster_url: input.posterUrl ?? null,
      runtime: resolvedRuntime,
      overview: null,
      tmdb_vote_average: null,
      genres: [],
      cast_members: [],
    },
  };
}

const AXIS_CONFIG = [
  {
    key: 'cinematography' as const,
    label: 'Fotografía',
    barClass: 'bg-sky-300/75',
    textClass: 'text-sky-200',
  },
  {
    key: 'screenplay' as const,
    label: 'Guion',
    barClass: 'bg-amber-200/75',
    textClass: 'text-amber-200',
  },
  {
    key: 'sound' as const,
    label: 'Sonido',
    barClass: 'bg-rose-200/75',
    textClass: 'text-rose-200',
  },
  {
    key: 'direction' as const,
    label: 'Dirección',
    barClass: 'bg-slate-200/75',
    textClass: 'text-slate-200',
  },
  {
    key: 'pacing' as const,
    label: 'Ritmo',
    barClass: 'bg-teal-200/75',
    textClass: 'text-teal-200',
  },
];

const PANEL_SURFACE =
  'rounded-xl bg-[#090a0e] border border-white/10 border-t-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_12px_32px_rgba(0,0,0,0.55)]';

// Superficies cristalizadas plateadas con leve opacidad para dejar ver el shader
const TOP_CARD_SURFACE =
  'relative h-full overflow-hidden rounded-2xl bg-gradient-to-b from-slate-200/[0.07] via-[#0c0e14]/78 to-[#07080b]/88 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_14px_30px_rgba(0,0,0,0.65)] transition-colors flex flex-col justify-between';

const CINEMA_VAULT_SURFACE =
  'relative h-full overflow-hidden rounded-2xl bg-gradient-to-b from-slate-100/[0.09] via-[#0d0f16]/76 to-[#07080c]/88 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_18px_42px_rgba(0,0,0,0.75)] transition-all flex flex-col justify-between';

const CINEMA_2027_SURFACE =
  'relative h-full overflow-hidden rounded-2xl bg-gradient-to-br from-slate-100/[0.08] via-[#0d0e14]/76 to-[#07080b]/88 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_18px_45px_rgba(0,0,0,0.8)] transition-all flex flex-col justify-between';

function TechnicalTelemetryComponent({
  logs,
  onOpenVault,
  onAddYearMovie,
  onDeleteYearMovie,
}: TechnicalTelemetryProps) {
  const [archiveModal, setArchiveModal] = useState<ArchiveModalState | null>(
    null
  );
  const [castFilter, setCastFilter] = useState<CastFilter>('ALL');

  const [cycle2027ModalOpen, setCycle2027ModalOpen] = useState(false);
  const [local2027Entries, setLocal2027Entries] = useState<WatchLogEntry[]>(
    []
  );
  const [searchQuery2027, setSearchQuery2027] = useState('');
  const [candidates2027, setCandidates2027] = useState<TmdbCandidate[]>([]);
  const [selectedCandidate2027, setSelectedCandidate2027] =
    useState<TmdbCandidate | null>(null);
  const [isSearching2027, setIsSearching2027] = useState(false);
  const [hasSearched2027, setHasSearched2027] = useState(false);

  const [movieRuntime2027, setMovieRuntime2027] = useState('');
  const [movieRating2027, setMovieRating2027] = useState('8.0');
  const [movieFormat2027, setMovieFormat2027] = useState<WatchFormat>('Cine');
  const [isSaving2027, setIsSaving2027] = useState(false);

  const vaultLogs = useMemo(
    () => logs.filter((entry) => !isCycle2027Entry(entry)),
    [logs]
  );

  const cycle2027Logs = useMemo(() => {
    const external2027 = logs.filter((entry) => isCycle2027Entry(entry));
    const existingIds = new Set(external2027.map((item) => item.id));
    const merged = [
      ...external2027,
      ...local2027Entries.filter((item) => !existingIds.has(item.id)),
    ];
    return merged.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [logs, local2027Entries]);

  const cycle2027Stats = useMemo(() => {
    const count = cycle2027Logs.length;
    if (count === 0) {
      return {
        count: 0,
        totalMinutes: 0,
        totalHours: '0.0',
        avgMinutes: 0,
        items: [] as WatchLogEntry[],
      };
    }

    const withRuntime = cycle2027Logs.filter(
      (item) => typeof item.movies?.runtime === 'number' && item.movies.runtime > 0
    );
    const totalMinutes = withRuntime.reduce(
      (acc, item) => acc + (item.movies.runtime as number),
      0
    );
    const avgMinutes =
      withRuntime.length > 0 ? Math.round(totalMinutes / withRuntime.length) : 0;

    return {
      count,
      totalMinutes,
      totalHours: (totalMinutes / 60).toFixed(1),
      avgMinutes,
      items: cycle2027Logs,
    };
  }, [cycle2027Logs]);

  const stats = useMemo(() => {
    if (vaultLogs.length === 0) return null;

    const n = vaultLogs.length;

    const moviesWithRuntime: MovieWithRuntime[] = vaultLogs
      .filter(
        (item): item is MovieWithRuntime =>
          typeof item.movies?.runtime === 'number' && item.movies.runtime > 0
      )
      .map((item) => ({
        ...item,
        runtimeMinutes: item.movies.runtime as number,
      }));

    const totalMinutes = moviesWithRuntime.reduce(
      (acc, item) => acc + item.runtimeMinutes,
      0
    );
    const totalHours = (totalMinutes / 60).toFixed(1);
    const avgRuntime =
      moviesWithRuntime.length > 0
        ? Math.round(totalMinutes / moviesWithRuntime.length)
        : 0;

    const sortedByRuntime = [...moviesWithRuntime].sort(
      (a, b) => b.runtimeMinutes - a.runtimeMinutes
    );
    const longestMovie = sortedByRuntime[0] || null;
    const shortestMovie =
      sortedByRuntime.length > 0
        ? sortedByRuntime[sortedByRuntime.length - 1]
        : null;

    const avgAxes = {
      cinematography: 0,
      screenplay: 0,
      sound: 0,
      direction: 0,
      pacing: 0,
    };

    let sumGlobal = 0;
    let rewatchCount = 0;

    const currentYear = String(new Date().getFullYear());
    let thisYearCount = 0;
    const latestMonth = vaultLogs[0]?.watched_at?.slice(0, 7) || '';
    let thisMonthCount = 0;

    const directorMap = new Map<
      string,
      {
        count: number;
        totalScore: number;
        bestMovie: string;
        bestPoster: string | null;
        bestScore: number;
        logs: WatchLogEntry[];
      }
    >();
    const dopMap = new Map<
      string,
      {
        count: number;
        totalCinematography: number;
        bestMovie: string;
        bestPoster: string | null;
      }
    >();
    const genreMap = new Map<
      string,
      {
        primaryCount: number;
        totalScore: number;
        tmdbAppearances: number;
      }
    >();
    let assignedGenreTotal = 0;

    const countryMap = new Map<
      string,
      {
        code: string;
        label: string;
        count: number;
        totalScore: number;
        logs: WatchLogEntry[];
      }
    >();
    const actorGlobalMap = new Map<
      string,
      {
        count: number;
        totalScore: number;
        movies: string[];
        posters: (string | null)[];
        logs: WatchLogEntry[];
      }
    >();
    const decadeMap = new Map<string, number>();
    const releaseYearMap = new Map<number, number>();

    vaultLogs.forEach((log) => {
      avgAxes.cinematography += log.cinematography;
      avgAxes.screenplay += log.screenplay;
      avgAxes.sound += log.sound;
      avgAxes.direction += log.direction;
      avgAxes.pacing += log.pacing;

      const score = getDisplayScore(log);
      sumGlobal += score;
      if (log.rewatch) rewatchCount += 1;

      const watchedDate = log.watched_at || '';
      if (watchedDate.startsWith(currentYear)) thisYearCount += 1;
      const ym = watchedDate.slice(0, 7);
      if (latestMonth && ym === latestMonth) thisMonthCount += 1;

      const year = log.movies?.release_year;
      if (year) {
        const decade = `${Math.floor(year / 10) * 10}s`;
        decadeMap.set(decade, (decadeMap.get(decade) || 0) + 1);
        releaseYearMap.set(year, (releaseYearMap.get(year) || 0) + 1);
      }

      const cleanGenres = Array.from(
        new Set(
          (log.movies?.genres || [])
            .map((g) => (typeof g === 'string' ? g.trim() : ''))
            .filter(Boolean)
        )
      );

      const primaryGenre = cleanGenres[0] || 'Sin género';
      const prevPrimary = genreMap.get(primaryGenre) || {
        primaryCount: 0,
        totalScore: 0,
        tmdbAppearances: 0,
      };
      genreMap.set(primaryGenre, {
        ...prevPrimary,
        primaryCount: prevPrimary.primaryCount + 1,
        totalScore: prevPrimary.totalScore + score,
      });
      assignedGenreTotal += 1;

      const genresForTmdbRef =
        cleanGenres.length > 0 ? cleanGenres : ['Sin género'];
      genresForTmdbRef.forEach((g) => {
        const entry = genreMap.get(g) || {
          primaryCount: 0,
          totalScore: 0,
          tmdbAppearances: 0,
        };
        genreMap.set(g, {
          ...entry,
          tmdbAppearances: entry.tmdbAppearances + 1,
        });
      });

      const countries = extractMovieCountries(log.movies);
      countries.forEach((c) => {
        const key = c.code;
        const prevC = countryMap.get(key) || {
          code: c.code,
          label: c.label,
          count: 0,
          totalScore: 0,
          logs: [],
        };
        countryMap.set(key, {
          code: c.code,
          label: prevC.label || c.label,
          count: prevC.count + 1,
          totalScore: prevC.totalScore + score,
          logs: [...prevC.logs, log],
        });
      });

      const poster = log.movies?.poster_url || null;
      const cast = log.movies?.cast_members || [];

      cast.forEach((actor) => {
        const prevG = actorGlobalMap.get(actor) || {
          count: 0,
          totalScore: 0,
          movies: [],
          posters: [],
          logs: [],
        };
        const alreadyInGlobal = prevG.movies.includes(log.movies.title);
        actorGlobalMap.set(actor, {
          count: prevG.count + 1,
          totalScore: prevG.totalScore + score,
          movies: alreadyInGlobal ? prevG.movies : [...prevG.movies, log.movies.title],
          posters:
            !alreadyInGlobal && poster ? [...prevG.posters, poster] : prevG.posters,
          logs: [...prevG.logs, log],
        });
      });

      const dir = log.movies?.director;
      if (dir && dir !== 'Desconocido') {
        const prev = directorMap.get(dir) || {
          count: 0,
          totalScore: 0,
          bestMovie: log.movies.title,
          bestPoster: poster,
          bestScore: score,
          logs: [],
        };
        const isBetter = score >= prev.bestScore;
        directorMap.set(dir, {
          count: prev.count + 1,
          totalScore: prev.totalScore + score,
          bestMovie: isBetter ? log.movies.title : prev.bestMovie,
          bestPoster: isBetter ? poster || prev.bestPoster : prev.bestPoster,
          bestScore: Math.max(prev.bestScore, score),
          logs: [...prev.logs, log],
        });
      }

      const dop = log.movies?.cinematographer;
      if (dop && dop !== 'No acreditado' && dop !== 'Desconocido') {
        const prev = dopMap.get(dop) || {
          count: 0,
          totalCinematography: 0,
          bestMovie: log.movies.title,
          bestPoster: poster,
        };
        dopMap.set(dop, {
          count: prev.count + 1,
          totalCinematography: prev.totalCinematography + log.cinematography,
          bestMovie: log.movies.title,
          bestPoster: poster || prev.bestPoster,
        });
      }
    });

    const globalAvg = (sumGlobal / n).toFixed(2);
    const rewatchPct = Math.round((rewatchCount / n) * 100);

    const axisMetrics = AXIS_CONFIG.map((cfg) => {
      const avg = Number((avgAxes[cfg.key] / n).toFixed(2));
      return {
        ...cfg,
        avg,
      };
    });

    const sortedAxes = [...axisMetrics].sort((a, b) => b.avg - a.avg);
    const strongestAxis = sortedAxes[0];

    const weightedScore = (avg: number, count: number) =>
      avg * (1 - 0.12 / Math.sqrt(count));

    const topDirectors = Array.from(directorMap.entries())
      .map(([name, val]) => {
        const avg = Number((val.totalScore / val.count).toFixed(2));
        return {
          name,
          count: val.count,
          avg,
          weighted: weightedScore(avg, val.count),
          bestMovie: val.bestMovie,
          bestPoster: val.bestPoster,
        };
      })
      .sort((a, b) => b.weighted - a.weighted || b.count - a.count)
      .slice(0, 5);

    const mostWatchedDirector =
      Array.from(directorMap.entries())
        .map(([name, val]) => ({
          name,
          count: val.count,
          avg: Number((val.totalScore / val.count).toFixed(2)),
          bestMovie: val.bestMovie,
          bestPoster: val.bestPoster,
          logs: [...val.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
        }))
        .sort((a, b) => b.count - a.count || b.avg - a.avg)[0] || null;

    const featuredCastPerson =
      Array.from(actorGlobalMap.entries())
        .filter(([name]) => {
          const lower = name.toLowerCase().trim();
          if (castFilter === 'FEMALE') return KNOWN_ACTRESSES.has(lower);
          if (castFilter === 'MALE') return !KNOWN_ACTRESSES.has(lower);
          return true;
        })
        .map(([name, val]) => ({
          name,
          count: val.count,
          avg: Number((val.totalScore / val.count).toFixed(2)),
          movies: val.movies,
          posters: val.posters,
          logs: [...val.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
        }))
        .sort((a, b) => b.count - a.count || b.avg - a.avg)[0] || null;

    const topDops = Array.from(dopMap.entries())
      .map(([name, val]) => {
        const avgPhoto = Number((val.totalCinematography / val.count).toFixed(2));
        return {
          name,
          count: val.count,
          avgPhoto,
          weighted: weightedScore(avgPhoto, val.count),
          bestMovie: val.bestMovie,
          bestPoster: val.bestPoster,
        };
      })
      .sort((a, b) => b.weighted - a.weighted || b.count - a.count)
      .slice(0, 3);

    const topGenres = Array.from(genreMap.entries())
      .filter(([, val]) => val.primaryCount > 0)
      .map(([name, val]) => ({
        name,
        count: val.primaryCount,
        tmdbTotal: val.tmdbAppearances,
        pct: Math.round((val.primaryCount / n) * 100),
        avg: Number((val.totalScore / val.primaryCount).toFixed(2)),
      }))
      .sort((a, b) => b.count - a.count || b.tmdbTotal - a.tmdbTotal)
      .slice(0, 8);

    const maxGenreCount = Math.max(...topGenres.map((g) => g.count), 1);
    const favoriteGenre = topGenres[0] || null;

    const topCountries = Array.from(countryMap.values())
      .map((c) => ({
        code: c.code,
        label: c.label,
        count: c.count,
        pct: Math.min(100, Math.round((c.count / n) * 100)),
        avg: Number((c.totalScore / c.count).toFixed(2)),
        logs: [...c.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
      }))
      .sort((a, b) => b.count - a.count || b.avg - a.avg)
      .slice(0, 6);

    const maxCountryCount = Math.max(...topCountries.map((c) => c.count), 1);

    const topActors = Array.from(actorGlobalMap.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        avg: Number((val.totalScore / val.count).toFixed(2)),
        movies: val.movies,
        posters: val.posters,
        logs: [...val.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
      }))
      .sort((a, b) => b.count - a.count || b.avg - a.avg)
      .slice(0, 4);

    const featuredPosters = vaultLogs
      .map((l) => l.movies?.poster_url)
      .filter((url): url is string => Boolean(url))
      .slice(0, 5);

    const decadeData = Array.from(decadeMap.entries())
      .map(([decade, count]) => ({
        decade,
        count,
        pct: Math.round((count / n) * 100),
      }))
      .sort(
        (a, b) =>
          Number(a.decade.replace('s', '')) - Number(b.decade.replace('s', ''))
      );

    const maxDecadeCount = Math.max(...decadeData.map((d) => d.count), 1);

    const topReleaseYears = Array.from(releaseYearMap.entries())
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => b.count - a.count || b.year - a.year)
      .slice(0, 4);

    return {
      totalMovies: n,
      totalHours,
      avgRuntime,
      longestMovie,
      shortestMovie,
      rewatchCount,
      rewatchPct,
      thisYearCount,
      thisMonthCount,
      globalAvg,
      strongestAxis,
      axisMetrics,
      mostWatchedDirector,
      featuredCastPerson,
      favoriteGenre,
      topDirectors,
      topDops,
      topGenres,
      assignedGenreTotal,
      maxGenreCount,
      topCountries,
      maxCountryCount,
      topActors,
      featuredPosters,
      decadeData,
      maxDecadeCount,
      topReleaseYears,
    };
  }, [vaultLogs, castFilter]);

  const openDecadeModal = (decade: string) => {
    const startYear = Number(decade.replace('s', ''));
    if (Number.isNaN(startYear)) return;
    const endYear = startYear + 9;

    const items = vaultLogs
      .filter((item) => {
        const y = item.movies?.release_year;
        return typeof y === 'number' && y >= startYear && y <= endYear;
      })
      .sort((a, b) => getDisplayScore(b) - getDisplayScore(a));

    setArchiveModal({
      eyebrow: 'ARCHIVO POR DÉCADA',
      title: decade,
      items,
    });
  };

  const handleSearch2027 = async () => {
    const clean = searchQuery2027.trim();
    if (!clean) return;
    setIsSearching2027(true);
    setHasSearched2027(true);
    setSelectedCandidate2027(null);
    setMovieRuntime2027('');
    try {
      const list = await searchMovieCandidates(clean);
      setCandidates2027(list);
    } finally {
      setIsSearching2027(false);
    }
  };

  const handleSelectCandidate2027 = async (candidate: TmdbCandidate) => {
    setSelectedCandidate2027(candidate);
    if (candidate.runtime && candidate.runtime > 0) {
      setMovieRuntime2027(String(candidate.runtime));
    } else {
      setMovieRuntime2027('');
    }

    if (candidate.tmdbId) {
      const detailed = await fetchTmdbMovieDetailById(
        candidate.tmdbId,
        candidate.title,
        candidate.releaseYear,
        candidate.posterUrl
      );
      if (detailed) {
        setSelectedCandidate2027(detailed);
        if (detailed.runtime && detailed.runtime > 0) {
          setMovieRuntime2027(String(detailed.runtime));
        }
      }
    }
  };

  const handleConfirm2027Entry = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedTitle = (
      selectedCandidate2027?.title || searchQuery2027
    ).trim();
    const parsedRating = Number(movieRating2027);
    if (!resolvedTitle || Number.isNaN(parsedRating)) return;

    setIsSaving2027(true);
    try {
      let candidateData = selectedCandidate2027;
      if (
        candidateData?.tmdbId &&
        (!candidateData.runtime || candidateData.runtime <= 0)
      ) {
        const fetched = await fetchTmdbMovieDetailById(
          candidateData.tmdbId,
          candidateData.title,
          candidateData.releaseYear,
          candidateData.posterUrl
        );
        if (fetched) candidateData = fetched;
      }

      const manualRuntime = Number(movieRuntime2027);
      const resolvedRuntime =
        !Number.isNaN(manualRuntime) && manualRuntime > 0
          ? Math.round(manualRuntime)
          : candidateData?.runtime && candidateData.runtime > 0
          ? Math.round(candidateData.runtime)
          : null;

      const payload: YearMovieInput = {
        title: candidateData?.title || resolvedTitle,
        rating: Math.min(10, Math.max(0, parsedRating)),
        watchedAt: `2027-${new Date().toISOString().slice(5, 10)}`,
        format: movieFormat2027,
        runtime: resolvedRuntime,
        posterUrl: candidateData?.posterUrl ?? null,
        tmdbId: candidateData?.tmdbId ?? 0,
        releaseYear: candidateData?.releaseYear ?? 2027,
        director: candidateData?.director ?? null,
      };

      if (onAddYearMovie) {
        await onAddYearMovie(payload);
      } else {
        setLocal2027Entries((prev) => [
          buildCycle2027Entry(payload, prev.length),
          ...prev,
        ]);
      }

      setSearchQuery2027('');
      setCandidates2027([]);
      setSelectedCandidate2027(null);
      setHasSearched2027(false);
      setMovieRuntime2027('');
      setMovieRating2027('8.0');
    } finally {
      setIsSaving2027(false);
    }
  };

  const handleRemove2027Entry = async (entryId: string) => {
    setLocal2027Entries((prev) => prev.filter((item) => item.id !== entryId));
    if (onDeleteYearMovie) {
      await onDeleteYearMovie(entryId);
    }
  };

  if (!stats) {
    return (
      <div className={`${PANEL_SURFACE} p-10 text-center`}>
        <Activity className="w-7 h-7 text-slate-300 mx-auto mb-3" />
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">
          Sin rollos cargados · Registra tu primera película para encender la cabina de telemetría
        </p>
      </div>
    );
  }

  const castTitleLabel =
    castFilter === 'FEMALE'
      ? 'Actriz Más Vista'
      : castFilter === 'MALE'
      ? 'Actor Más Visto'
      : 'Intérprete Más Visto';

  const castModalEyebrow =
    castFilter === 'FEMALE'
      ? 'PELÍCULAS DE LA ACTRIZ MÁS VISTA'
      : castFilter === 'MALE'
      ? 'PELÍCULAS DEL ACTOR MÁS VISTO'
      : 'PELÍCULAS DEL INTÉRPRETE MÁS VISTO';

  const featuredActorImage = stats.featuredCastPerson?.posters?.[0] || null;

  return (
    <section className="space-y-6">
      {/* FILA 1: CRISTAL PLATEADO CON TINTES SUAVES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
        {/* 1. BÓVEDA ACTIVA */}
        <Card3DWrapper
          theme="silver-frost"
          seed={1.4}
          delay={0}
          onClick={onOpenVault}
        >
          {({ hovered }) => (
            <div
              className={`${CINEMA_VAULT_SURFACE} min-h-[232px] sm:min-h-[256px] p-6 xl:p-5`}
            >
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-slate-200 font-bold">
                      <motion.span
                        animate={{
                          scale: [1, 1.35, 1],
                          opacity: [0.65, 1, 0.65],
                        }}
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_rgba(253,230,138,0.85)]"
                      />
                      Bóveda Activa
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-slate-200 bg-white/[0.08] border border-white/20 px-2 py-0.5 rounded-md group-hover:bg-white/[0.14] transition-colors shrink-0">
                      VER TODAS
                    </span>
                  </div>

                  <p className="text-[46px] sm:text-[44px] font-bold text-white mt-3 tracking-tight tabular-nums leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.65)]">
                    <AnimatedMetricCounter value={stats.totalMovies} />
                  </p>

                  <p className="font-mono text-xs sm:text-[13px] text-zinc-200 mt-3 tabular-nums">
                    <span className="text-amber-200 font-semibold">
                      {stats.totalHours}h
                    </span>{' '}
                    totales · Prom.{' '}
                    <span className="text-sky-200 font-semibold">
                      {stats.globalAvg}/10
                    </span>
                  </p>
                </div>

                <motion.div
                  animate={
                    hovered
                      ? { rotate: [0, -10, 10, 0], scale: 1.06 }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                  className="p-3 rounded-xl bg-white/[0.08] border border-white/20 text-slate-100 shrink-0"
                >
                  <Film className="w-5 h-5" />
                </motion.div>
              </div>

              {stats.featuredPosters.length > 0 && (
                <div className="relative mt-5 pt-3.5 border-t border-white/15 flex items-center justify-between gap-2">
                  <div className="flex items-center min-w-0">
                    {stats.featuredPosters.map((url, idx) => {
                      const spreadAngle = (idx - 2) * 7;
                      const spreadX = idx * 4;
                      return (
                        <motion.img
                          key={`${url}-${idx}`}
                          src={url}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          animate={
                            hovered
                              ? {
                                  rotate: spreadAngle,
                                  x: spreadX,
                                  y: -Math.abs(idx - 2) * -2 - 4,
                                  scale: 1.08,
                                }
                              : { rotate: 0, x: idx * 2, y: 0, scale: 1 }
                          }
                          transition={{
                            type: 'spring',
                            stiffness: 340,
                            damping: 20,
                            delay: idx * 0.025,
                          }}
                          style={{ zIndex: idx + 1 }}
                          className="w-7 h-10 rounded-xs object-cover border border-white/25 shadow-md shrink-0"
                        />
                      );
                    })}
                  </div>
                  <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-slate-300 font-semibold shrink-0">
                    MASTER VAULT
                  </span>
                </div>
              )}
            </div>
          )}
        </Card3DWrapper>

        {/* 2. DIRECTOR MÁS VISTO */}
        <Card3DWrapper
          theme="platinum-mist"
          seed={2.7}
          delay={0.06}
          onClick={() => {
            if (!stats.mostWatchedDirector) return;
            setArchiveModal({
              eyebrow: 'PELÍCULAS DEL DIRECTOR MÁS VISTO',
              title: stats.mostWatchedDirector.name,
              items: stats.mostWatchedDirector.logs,
            });
          }}
        >
          {({ hovered }) => (
            <div
              className={`${TOP_CARD_SURFACE} min-h-[232px] sm:min-h-[256px] p-6 xl:p-5`}
            >
              <div className="relative flex items-start gap-4 my-auto">
                {stats.mostWatchedDirector?.bestPoster ? (
                  <motion.div
                    animate={
                      hovered
                        ? { y: -4, rotate: -2, scale: 1.06 }
                        : { y: 0, rotate: 0, scale: 1 }
                    }
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    className="relative shrink-0"
                  >
                    <img
                      src={stats.mostWatchedDirector.bestPoster}
                      alt={stats.mostWatchedDirector.bestMovie}
                      loading="lazy"
                      decoding="async"
                      className="w-17 h-25 sm:w-16 sm:h-24 rounded-lg object-cover border border-white/25 shadow-lg"
                    />
                    <motion.span
                      animate={hovered ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                      transition={{ duration: 0.4 }}
                      className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded bg-zinc-900/95 border border-rose-200/50 text-amber-200 font-mono text-[10px] font-bold tabular-nums shadow"
                    >
                      {stats.mostWatchedDirector.count}x
                    </motion.span>
                  </motion.div>
                ) : (
                  <div className="p-3 rounded-lg bg-white/[0.06] border border-white/15 text-slate-200 shrink-0">
                    <Clapperboard className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-amber-200/90 font-bold truncate">
                      Director Top
                    </span>
                    {stats.mostWatchedDirector && (
                      <span className="font-mono text-[10px] font-semibold text-rose-100/90 bg-white/[0.07] border border-white/15 px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                        ({stats.mostWatchedDirector.count})
                      </span>
                    )}
                  </div>

                  <p
                    title={stats.mostWatchedDirector?.name || ''}
                    className="text-lg sm:text-base font-bold text-white mt-1.5 tracking-tight leading-snug line-clamp-2"
                  >
                    {stats.mostWatchedDirector?.name || 'Pendiente'}
                  </p>

                  <p className="font-mono text-xs sm:text-[13px] text-amber-200/95 font-semibold mt-1.5 tabular-nums">
                    {stats.mostWatchedDirector
                      ? `${stats.mostWatchedDirector.count} obras · ★ ${stats.mostWatchedDirector.avg}`
                      : 'Registra más obras'}
                  </p>

                  <p className="font-mono text-xs text-zinc-300 truncate mt-1">
                    {stats.mostWatchedDirector?.bestMovie || ''}
                  </p>
                </div>
              </div>
            </div>
          )}
        </Card3DWrapper>

        {/* 3. INTÉRPRETE / ACTRIZ / ACTOR */}
        <Card3DWrapper
          theme="ice-quartz"
          seed={4.1}
          delay={0.12}
          onClick={() => {
            if (!stats.featuredCastPerson) return;
            setArchiveModal({
              eyebrow: castModalEyebrow,
              title: stats.featuredCastPerson.name,
              items: stats.featuredCastPerson.logs,
            });
          }}
        >
          {({ hovered }) => (
            <div
              className={`${TOP_CARD_SURFACE} min-h-[232px] sm:min-h-[256px] p-6 xl:p-5`}
            >
              <div className="relative flex items-start gap-4 my-auto">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${castFilter}-${stats.featuredCastPerson?.name || 'none'}`}
                    initial={{ opacity: 0, scale: 0.88, rotateY: -25 }}
                    animate={{
                      opacity: 1,
                      scale: hovered ? 1.06 : 1,
                      rotateY: 0,
                      y: hovered ? -4 : 0,
                    }}
                    exit={{ opacity: 0, scale: 0.88, rotateY: 25 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                    className="relative shrink-0"
                  >
                    {featuredActorImage ? (
                      <>
                        <img
                          src={featuredActorImage}
                          alt={stats.featuredCastPerson?.name || 'Intérprete'}
                          loading="lazy"
                          decoding="async"
                          className="w-17 h-25 sm:w-16 sm:h-24 rounded-lg object-cover border border-white/25 shadow-lg"
                        />
                        {stats.featuredCastPerson && (
                          <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded bg-zinc-900/95 border border-sky-200/50 text-sky-200 font-mono text-[10px] font-bold tabular-nums shadow">
                            {stats.featuredCastPerson.count}x
                          </span>
                        )}
                      </>
                    ) : (
                      <div className="w-17 h-25 sm:w-16 sm:h-24 rounded-lg bg-white/[0.06] border border-white/15 text-slate-200 flex items-center justify-center font-mono text-sm font-bold">
                        {stats.featuredCastPerson ? (
                          getInitials(stats.featuredCastPerson.name)
                        ) : (
                          <UserCheck className="w-5 h-5" />
                        )}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-sky-200/90 font-bold">
                      {castTitleLabel}
                    </span>
                    <div
                      className="relative flex items-center gap-0.5 bg-black/55 p-0.5 rounded-md border border-white/15"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {[
                        { id: 'ALL', label: 'Todo' },
                        { id: 'FEMALE', label: 'Actriz' },
                        { id: 'MALE', label: 'Actor' },
                      ].map((tab) => {
                        const isActive = castFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setCastFilter(tab.id as CastFilter)}
                            className={`relative px-1.5 py-0.5 rounded font-mono text-[9px] font-semibold transition cursor-pointer ${
                              isActive
                                ? 'text-white'
                                : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="castFilterActivePill"
                                transition={{
                                  type: 'spring',
                                  stiffness: 420,
                                  damping: 28,
                                }}
                                className="absolute inset-0 rounded bg-white/20 border border-white/35 -z-10"
                              />
                            )}
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${castFilter}-meta`}
                      initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
                      transition={{ duration: 0.22 }}
                    >
                      <p
                        title={stats.featuredCastPerson?.name || ''}
                        className="text-lg sm:text-base font-bold text-white mt-1.5 tracking-tight leading-snug line-clamp-2"
                      >
                        {stats.featuredCastPerson?.name || 'Sin coincidencias'}
                      </p>

                      <p className="font-mono text-xs sm:text-[13px] text-teal-200/95 font-semibold mt-1.5 tabular-nums">
                        {stats.featuredCastPerson
                          ? `${stats.featuredCastPerson.count} películas · ★ ${stats.featuredCastPerson.avg}`
                          : 'Agrega más títulos'}
                      </p>

                      <p className="font-mono text-xs text-zinc-300 truncate mt-1">
                        {stats.featuredCastPerson
                          ? stats.featuredCastPerson.movies?.[0] || ''
                          : ''}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          )}
        </Card3DWrapper>

        {/* 4. GÉNERO DOMINANTE */}
        <Card3DWrapper theme="platinum-mist" seed={5.5} delay={0.18}>
          {({ hovered }) => (
            <div
              className={`${TOP_CARD_SURFACE} min-h-[232px] sm:min-h-[256px] p-6 xl:p-5`}
            >
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-rose-200/90 font-bold">
                    <motion.span
                      animate={{
                        scale: [1, 1.35, 1],
                        opacity: [0.65, 1, 0.65],
                      }}
                      transition={{
                        duration: 2.1,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="w-1.5 h-1.5 rounded-full bg-amber-200"
                    />
                    Género Dominante
                  </span>

                  <p className="text-2xl sm:text-xl font-bold text-white mt-2 tracking-tight leading-snug truncate">
                    {stats.favoriteGenre?.name || 'Sin etiquetas'}
                  </p>

                  <p className="font-mono text-xs sm:text-[13px] text-zinc-300 mt-2 tabular-nums">
                    <span className="text-amber-200 font-semibold">
                      <AnimatedMetricCounter
                        value={stats.favoriteGenre?.pct ?? 0}
                        suffix="%"
                      />
                    </span>{' '}
                    de {stats.totalMovies} rollos · ★{' '}
                    {stats.favoriteGenre ? stats.favoriteGenre.avg.toFixed(2) : '—'}
                  </p>

                  <p className="font-mono text-xs text-zinc-400 mt-1 tabular-nums">
                    {stats.favoriteGenre?.count ?? 0} rollos principales
                  </p>
                </div>

                <motion.div
                  animate={
                    hovered
                      ? { rotate: [0, 10, -10, 0], scale: 1.06 }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={{ duration: 0.55 }}
                  className="p-3 rounded-lg bg-white/[0.06] border border-white/15 text-slate-200 shrink-0"
                >
                  <Tags className="w-5 h-5" />
                </motion.div>
              </div>

              <div className="relative mt-5 pt-3.5 border-t border-white/12 space-y-2">
                <div className="relative h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: `${Math.min(100, stats.favoriteGenre?.pct ?? 0)}%`,
                    }}
                    transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                    className="relative h-full rounded-full bg-gradient-to-r from-slate-200 via-amber-200/85 to-sky-200/80 overflow-hidden"
                  >
                    <motion.span
                      animate={{ x: ['-100%', '220%'] }}
                      transition={{
                        duration: 2.4,
                        repeat: Infinity,
                        ease: 'easeInOut',
                        repeatDelay: 0.9,
                      }}
                      className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                    />
                  </motion.div>
                </div>
                <div className="flex justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold tabular-nums">
                  <span>Participación</span>
                  <span>
                    <AnimatedMetricCounter
                      value={stats.favoriteGenre?.pct ?? 0}
                      suffix="%"
                    />
                  </span>
                </div>
              </div>
            </div>
          )}
        </Card3DWrapper>

        {/* 5. PELÍCULAS 2027 */}
        <Card3DWrapper
          theme="silver-frost"
          seed={6.9}
          delay={0.24}
          onClick={() => setCycle2027ModalOpen(true)}
        >
          {({ hovered }) => (
            <div
              className={`${CINEMA_2027_SURFACE} min-h-[232px] sm:min-h-[256px] p-6 xl:p-5`}
            >
              <div className="relative flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-200 font-bold truncate">
                      <motion.span
                        animate={{
                          scale: [1, 1.35, 1],
                          opacity: [0.65, 1, 0.65],
                        }}
                        transition={{
                          duration: 2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="w-1.5 h-1.5 rounded-full bg-sky-200 shadow-[0_0_8px_rgba(186,230,253,0.85)] shrink-0"
                      />
                      Películas 2027
                    </span>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.07 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setCycle2027ModalOpen(true);
                      }}
                      className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-slate-100 bg-white/[0.08] border border-white/20 px-2 py-0.5 rounded-md hover:bg-white/[0.14] transition-colors shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Añadir
                    </motion.button>
                  </div>

                  <p className="text-[46px] sm:text-[44px] font-bold text-white mt-3 tracking-tight tabular-nums leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.65)]">
                    <AnimatedMetricCounter value={cycle2027Stats.count} />
                  </p>

                  <p className="font-mono text-xs sm:text-[13px] text-zinc-200 mt-3 tabular-nums">
                    Prom. dur.:{' '}
                    <span className="text-amber-200 font-bold">
                      {cycle2027Stats.avgMinutes > 0
                        ? `${cycle2027Stats.avgMinutes} min`
                        : '—'}
                    </span>
                  </p>

                  <p className="font-mono text-xs text-zinc-300 mt-1 tabular-nums">
                    Total:{' '}
                    <span className="text-sky-200 font-semibold">
                      {cycle2027Stats.totalHours}h
                    </span>{' '}
                    ({cycle2027Stats.totalMinutes} min)
                  </p>
                </div>

                <motion.div
                  animate={
                    hovered
                      ? { rotate: [0, -12, 12, 0], scale: 1.06 }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={{ duration: 0.55 }}
                  className="p-3 rounded-xl bg-white/[0.08] border border-white/20 text-slate-100 shrink-0"
                >
                  <ReelIcon className="w-5 h-5" />
                </motion.div>
              </div>

              <div className="relative mt-5 pt-3.5 border-t border-white/15 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.15em] text-slate-300">
                <span>CICLO 2027</span>
                <span className="text-white font-semibold shrink-0">
                  ABRIR ROLLO
                </span>
              </div>
            </div>
          )}
        </Card3DWrapper>
      </div>

      {/* FILA 2: CUADRÍCULA 2x2 DE DURACIÓN + RANKINGS + GÉNEROS, PAÍSES Y DÉCADAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${PANEL_SURFACE} lg:col-span-4 p-5 flex flex-col justify-between space-y-5`}>
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-200" />
                Radiografía de los {stats.totalMovies} Rollos
              </h3>
              <span className="font-mono text-[10px] text-sky-200 font-semibold tabular-nums">
                {stats.totalHours}h
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[100px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-amber-200 font-bold flex items-center gap-1">
                  <Hourglass className="w-3 h-3 shrink-0" /> Más Larga
                </p>
                {stats.longestMovie ? (
                  <>
                    <p
                      title={`${stats.longestMovie.movies?.title} (${stats.longestMovie.runtimeMinutes} min)`}
                      className="text-xs font-bold text-white line-clamp-2 mt-1 leading-snug"
                    >
                      {stats.longestMovie.movies?.title}
                    </p>
                    <p className="font-mono text-[11px] font-semibold text-amber-200 mt-1 tabular-nums">
                      {stats.longestMovie.runtimeMinutes} min (
                      {formatMinutesLabel(stats.longestMovie.runtimeMinutes)})
                    </p>
                  </>
                ) : (
                  <p className="font-mono text-xs text-zinc-500 mt-2">Sin datos</p>
                )}
              </div>

              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[100px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-sky-200 font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" /> Más Corta
                </p>
                {stats.shortestMovie ? (
                  <>
                    <p
                      title={`${stats.shortestMovie.movies?.title} (${stats.shortestMovie.runtimeMinutes} min)`}
                      className="text-xs font-bold text-white line-clamp-2 mt-1 leading-snug"
                    >
                      {stats.shortestMovie.movies?.title}
                    </p>
                    <p className="font-mono text-[11px] font-semibold text-sky-200 mt-1 tabular-nums">
                      {stats.shortestMovie.runtimeMinutes} min (
                      {formatMinutesLabel(stats.shortestMovie.runtimeMinutes)})
                    </p>
                  </>
                ) : (
                  <p className="font-mono text-xs text-zinc-500 mt-2">Sin datos</p>
                )}
              </div>

              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[82px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-sky-200 shrink-0" /> Duración Prom.
                </p>
                <p className="text-lg font-bold text-white mt-1 tabular-nums">
                  {stats.avgRuntime > 0 ? `${stats.avgRuntime} min` : '—'}
                </p>
                <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {stats.totalHours}h en total
                </p>
              </div>

              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[82px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Repeat className="w-3 h-3 text-amber-200 shrink-0" /> Rewatch
                </p>
                <p className="text-lg font-bold text-white mt-1 tabular-nums">
                  {stats.rewatchPct}%
                </p>
                <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {stats.rewatchCount} revisionados
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
                <span>PROMEDIO POR EJE TÉCNICO</span>
                <span>
                  Top:{' '}
                  <strong className="text-sky-200">
                    {stats.strongestAxis.label}
                  </strong>
                </span>
              </div>

              {stats.axisMetrics.map((axis) => (
                <div key={axis.key} className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                    <span className="text-zinc-300">{axis.label}</span>
                    <span className={`font-semibold ${axis.textClass}`}>
                      {axis.avg.toFixed(2)} / 10
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${axis.barClass}`}
                      style={{
                        width: `${Math.min(100, (axis.avg / 10) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8">
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold mb-2.5 flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5 text-amber-200" /> Años de
              Estreno Más Frecuentes
            </p>
            <div className="grid grid-cols-4 gap-2">
              {stats.topReleaseYears.map((ry) => (
                <div
                  key={ry.year}
                  className="rounded-lg bg-white/[0.025] border border-white/8 px-2 py-2 text-center"
                >
                  <p className="font-mono text-xs font-bold text-white tabular-nums">
                    {ry.year}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                    {ry.count} pel.
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={`${PANEL_SURFACE} lg:col-span-4 p-5 space-y-5`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-200" />
                <h3 className="font-bold text-sm text-white tracking-tight">
                  Directores Destacados
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                Ponderado
              </span>
            </div>

            <div className="space-y-2">
              {stats.topDirectors.map((dir, i) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] border border-white/8 hover:border-white/20 p-2.5 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {dir.bestPoster ? (
                      <img
                        src={dir.bestPoster}
                        alt={dir.bestMovie}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-13 rounded object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-13 rounded bg-zinc-900 flex items-center justify-center font-mono text-xs text-zinc-500 shrink-0">
                        0{i + 1}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        <span className="font-mono text-[11px] text-amber-200 mr-1.5 tabular-nums">
                          #{i + 1}
                        </span>
                        {dir.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                        {dir.count} {dir.count === 1 ? 'obra' : 'obras'} ·{' '}
                        {dir.bestMovie}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-amber-200 bg-white/[0.04] border border-white/10 px-2 py-1 rounded-md shrink-0 tabular-nums">
                    {dir.avg.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-sky-200" />
                <h3 className="font-bold text-sm text-white tracking-tight">
                  Fotografía (DoP)
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                Eje Foto
              </span>
            </div>

            <div className="space-y-2">
              {stats.topDops.map((dop) => (
                <div
                  key={dop.name}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] border border-white/8 hover:border-white/20 p-2 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {dop.bestPoster && (
                      <img
                        src={dop.bestPoster}
                        alt={dop.bestMovie}
                        loading="lazy"
                        decoding="async"
                        className="w-8 h-11 rounded object-cover border border-white/10 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {dop.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                        {dop.count} {dop.count === 1 ? 'obra' : 'obras'} ·{' '}
                        {dop.bestMovie}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-sky-200 bg-white/[0.04] border border-white/10 px-2 py-1 rounded-md shrink-0 tabular-nums">
                    {dop.avgPhoto.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-zinc-300" />
                Elenco Más Repetido
              </h3>
              <span className="font-mono text-[10px] text-zinc-500">
                Archivo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {stats.topActors.map((actor) => {
                const portrait = actor.posters?.[0] || null;
                return (
                  <button
                    key={actor.name}
                    type="button"
                    onClick={() =>
                      setArchiveModal({
                        eyebrow: 'PELÍCULAS DEL INTÉRPRETE',
                        title: actor.name,
                        items: actor.logs,
                      })
                    }
                    title={`Ver las ${actor.count} películas de ${actor.name}: ${actor.movies.join(', ')}`}
                    className="flex items-center gap-2 rounded-lg bg-white/[0.02] border border-white/8 hover:border-white/25 hover:bg-white/[0.04] p-2 transition text-left cursor-pointer"
                  >
                    {portrait ? (
                      <img
                        src={portrait}
                        alt={actor.name}
                        loading="lazy"
                        decoding="async"
                        className="w-8 h-10 rounded object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-10 rounded bg-zinc-900 border border-white/10 flex items-center justify-center font-mono text-[10px] font-bold text-zinc-300 shrink-0">
                        {getInitials(actor.name)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate">
                        {actor.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate tabular-nums">
                        <span className="text-amber-200">×{actor.count}</span> ·{' '}
                        {actor.movies[0]}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className={`${PANEL_SURFACE} lg:col-span-4 p-5 space-y-5`}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <Tags className="w-4 h-4 text-amber-200" />
                Géneros Más Mirados
              </h3>
              <span className="font-mono text-[10px] text-zinc-500 uppercase tabular-nums">
                {stats.assignedGenreTotal}/{stats.totalMovies}
              </span>
            </div>
            <p className="font-mono text-[10px] text-zinc-500 mb-3 tabular-nums">
              Género principal ({stats.assignedGenreTotal} exactos) · TMDB muestra total de etiquetas.
            </p>

            <div className="space-y-2.5">
              {stats.topGenres.map((g, i) => {
                const barWidth = Math.max(
                  10,
                  Math.round((g.count / stats.maxGenreCount) * 100)
                );
                return (
                  <div
                    key={g.name}
                    title={`${g.name}: ${g.count} películas como género principal (${g.pct}%) · ${g.tmdbTotal} apariciones totales en TMDB`}
                    className="space-y-1"
                  >
                    <div className="flex justify-between gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-zinc-200 truncate">{g.name}</span>
                      <span className="text-zinc-400 shrink-0">
                        {g.count} ({g.pct}%) ·{' '}
                        <span className="text-zinc-500">TMDB {g.tmdbTotal}</span> ·{' '}
                        <span className="text-amber-200 font-semibold">
                          ★ {g.avg.toFixed(2)}
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          i === 0 ? 'bg-amber-200/80' : 'bg-sky-200/70'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-sky-200" />
                Geografía · Países (TMDB)
              </h3>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                % Bóveda
              </span>
            </div>

            {stats.topCountries.length > 0 ? (
              <div className="space-y-2">
                {stats.topCountries.map((country) => {
                  const proportionalWidth = Math.max(
                    8,
                    Math.round((country.count / stats.maxCountryCount) * 100)
                  );
                  return (
                    <button
                      key={country.code}
                      type="button"
                      onClick={() =>
                        setArchiveModal({
                          eyebrow: `PELÍCULAS DE ${country.label.toUpperCase()}`,
                          title: `${country.label} (${country.code})`,
                          items: country.logs,
                        })
                      }
                      className="w-full text-left rounded-lg bg-white/[0.02] hover:bg-white/[0.045] border border-white/8 hover:border-white/20 p-2 transition space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 font-mono text-[10px] font-bold text-sky-200 shrink-0">
                            {country.code}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">
                            {country.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] tabular-nums">
                          <span className="text-zinc-200 font-semibold">
                            {country.pct}%
                          </span>
                          <span className="text-zinc-500 text-[10px]">
                            ({country.count})
                          </span>
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-200/70"
                          style={{ width: `${proportionalWidth}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg bg-white/[0.02] border border-white/8 p-3 space-y-1">
                <p className="font-mono text-[11px] text-zinc-300 font-semibold">
                  Sin datos de país en las películas cargadas
                </p>
                <p className="font-mono text-[10px] text-zinc-500 leading-relaxed">
                  Guarda <span className="text-sky-200">origin_country</span> o{' '}
                  <span className="text-sky-200">production_countries</span> desde TMDB para activar el mapa de países.
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/8 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Décadas en tu Bóveda ({stats.decadeData.length})
                </p>
                <span className="font-mono text-[10px] text-zinc-500">
                  Clic para ver pel.
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 items-end">
                {stats.decadeData.map((d, idx) => {
                  const barHeight = Math.max(
                    18,
                    Math.round((d.count / stats.maxDecadeCount) * 100)
                  );
                  return (
                    <button
                      key={d.decade}
                      type="button"
                      onClick={() => openDecadeModal(d.decade)}
                      title={`Ver las ${d.count} películas de ${d.decade}`}
                      className="rounded-lg bg-white/[0.02] hover:bg-white/[0.05] border border-white/8 hover:border-white/25 p-2 flex flex-col items-center justify-between h-18 transition cursor-pointer"
                    >
                      <span className="font-mono text-[11px] font-bold text-white tabular-nums">
                        {d.count}
                      </span>
                      <div className="w-full h-6 flex items-end justify-center px-1">
                        <div
                          className={`w-full rounded-t-xs ${
                            idx % 2 === 0 ? 'bg-amber-200/75' : 'bg-sky-200/70'
                          }`}
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                        {d.decade}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-white/8">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-2 font-semibold">
                Ritmo de Registro
              </p>
              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-white/[0.025] border border-white/8 px-3 py-2 flex items-center justify-between">
                  <span className="text-zinc-400">Este mes</span>
                  <span className="text-sky-200 font-bold">
                    {stats.thisMonthCount}
                  </span>
                </div>
                <div className="rounded-lg bg-white/[0.025] border border-white/8 px-3 py-2 flex items-center justify-between">
                  <span className="text-zinc-400">Este año</span>
                  <span className="text-amber-200 font-bold">
                    {stats.thisYearCount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL PELÍCULAS 2027 */}
      {cycle2027ModalOpen && (
        <div
          onClick={() => setCycle2027ModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-[#0b0c10] border border-white/20 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/15 bg-[#11131a]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-300 font-semibold">
                  CICLO 2027 · {stats.totalMovies} ROLLOS EN BÓVEDA
                </p>
                <h3 className="text-base font-bold text-white tracking-tight tabular-nums mt-0.5">
                  Películas 2027 ({cycle2027Stats.count}) · Promedio:{' '}
                  <span className="text-amber-200">
                    {cycle2027Stats.avgMinutes > 0
                      ? `${cycle2027Stats.avgMinutes} min`
                      : '—'}
                  </span>{' '}
                  · Total:{' '}
                  <span className="text-sky-200">
                    {cycle2027Stats.totalHours}h
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCycle2027ModalOpen(false)}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 border-b border-white/10 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery2027}
                    onChange={(e) => setSearchQuery2027(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSearch2027();
                      }
                    }}
                    placeholder="Buscar película (ej. Vengadores: Endgame, Ciudad de Dios)..."
                    className="w-full rounded-lg bg-black/60 border border-white/12 pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSearch2027}
                  disabled={isSearching2027}
                  className="rounded-lg bg-white/[0.1] hover:bg-white/[0.16] disabled:opacity-50 border border-white/25 px-4 py-2 font-mono text-xs font-bold text-slate-100 transition cursor-pointer shrink-0"
                >
                  {isSearching2027 ? 'BUSCANDO...' : 'BUSCAR'}
                </button>
              </div>

              {candidates2027.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-52 overflow-y-auto pr-1">
                  {candidates2027.map((cand) => {
                    const isSelected =
                      selectedCandidate2027?.tmdbId === cand.tmdbId &&
                      selectedCandidate2027?.title === cand.title;
                    return (
                      <button
                        key={`${cand.tmdbId}-${cand.title}-${cand.releaseYear}`}
                        type="button"
                        onClick={() => handleSelectCandidate2027(cand)}
                        className={`flex items-center gap-3 rounded-xl p-2 text-left border transition cursor-pointer ${
                          isSelected
                            ? 'bg-white/[0.12] border-white/45'
                            : 'bg-white/[0.025] border-white/10 hover:border-white/25'
                        }`}
                      >
                        {cand.posterUrl ? (
                          <img
                            src={cand.posterUrl}
                            alt={cand.title}
                            loading="lazy"
                            decoding="async"
                            className="w-10 h-14 rounded object-cover border border-white/15 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-14 rounded bg-zinc-900 border border-white/10 flex items-center justify-center font-mono text-[9px] text-zinc-500 shrink-0">
                            SIN IMG
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white truncate">
                            {cand.title}
                          </p>
                          <p className="font-mono text-[10px] text-zinc-400 mt-0.5 tabular-nums">
                            {cand.releaseYear ?? 'S/F'}
                            {cand.runtime && cand.runtime > 0
                              ? ` · ${cand.runtime} min`
                              : ''}
                          </p>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 text-slate-200 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {hasSearched2027 &&
                !isSearching2027 &&
                candidates2027.length === 0 && (
                  <p className="font-mono text-[11px] text-zinc-400">
                    No se encontraron resultados; puedes ingresar el título y minutos manualmente abajo.
                  </p>
                )}

              <form
                onSubmit={handleConfirm2027Entry}
                className="pt-2 border-t border-white/8 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
              >
                <div className="sm:col-span-5 flex items-center gap-2.5 min-w-0 rounded-lg bg-black/50 border border-white/10 px-2.5 py-1.5">
                  {selectedCandidate2027?.posterUrl ? (
                    <img
                      src={selectedCandidate2027.posterUrl}
                      alt={selectedCandidate2027.title}
                      className="w-7 h-10 rounded-xs object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-10 rounded-xs bg-zinc-900 border border-white/10 flex items-center justify-center font-mono text-[8px] text-zinc-500 shrink-0">
                      IMG
                    </div>
                  )}
                  <span className="text-xs font-semibold text-white truncate">
                    {selectedCandidate2027?.title ||
                      searchQuery2027 ||
                      'Selecciona una película arriba'}
                  </span>
                </div>

                <input
                  type="number"
                  min="1"
                  max="999"
                  value={movieRuntime2027}
                  onChange={(e) => setMovieRuntime2027(e.target.value)}
                  placeholder="Min real"
                  className="sm:col-span-2 rounded-lg bg-black/60 border border-white/10 px-2.5 py-2 text-xs font-mono text-white placeholder:text-zinc-500 tabular-nums focus:outline-none focus:border-white/35"
                />

                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  required
                  value={movieRating2027}
                  onChange={(e) => setMovieRating2027(e.target.value)}
                  placeholder="Nota 0-10"
                  className="sm:col-span-2 rounded-lg bg-black/60 border border-white/10 px-2.5 py-2 text-xs font-mono text-white tabular-nums focus:outline-none focus:border-white/35"
                />

                <select
                  value={movieFormat2027}
                  onChange={(e) =>
                    setMovieFormat2027(e.target.value as WatchFormat)
                  }
                  className="sm:col-span-1.5 rounded-lg bg-black/60 border border-white/10 px-1.5 py-2 text-xs font-mono text-zinc-200 focus:outline-none focus:border-white/35"
                >
                  <option value="Cine">Cine</option>
                  <option value="Smart TV">TV</option>
                  <option value="PC">PC</option>
                  <option value="Móvil">Móvil</option>
                </select>

                <button
                  type="submit"
                  disabled={isSaving2027}
                  className="sm:col-span-1.5 rounded-lg bg-white/[0.1] hover:bg-white/[0.16] disabled:opacity-50 border border-white/25 px-2.5 py-2 font-mono text-xs font-bold text-slate-100 transition cursor-pointer"
                >
                  {isSaving2027 ? '...' : '+ Add'}
                </button>
              </form>
            </div>

            <div className="p-5 overflow-y-auto space-y-2.5">
              {cycle2027Stats.items.length === 0 ? (
                <p className="font-mono text-xs text-zinc-500 text-center py-6">
                  Aún no has registrado películas para el ciclo 2027.
                </p>
              ) : (
                cycle2027Stats.items.map((item) => {
                  const mins = item.movies?.runtime ?? 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.025] border border-white/10 p-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.movies?.poster_url ? (
                          <img
                            src={item.movies.poster_url}
                            alt={item.movies.title}
                            loading="lazy"
                            decoding="async"
                            className="w-10 h-14 rounded object-cover border border-white/15 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-14 rounded bg-zinc-900 border border-white/10 flex items-center justify-center font-mono text-[9px] text-zinc-500 shrink-0">
                            SIN IMG
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {item.movies?.title}
                          </p>
                          <p className="font-mono text-[10px] text-zinc-400 mt-0.5 tabular-nums">
                            {item.watched_at} · {item.format} ·{' '}
                            <span className="text-amber-200 font-semibold">
                              {mins > 0
                                ? `${mins} min (${formatMinutesLabel(mins)})`
                                : '—'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-bold text-slate-100 bg-white/[0.08] border border-white/20 px-2.5 py-1 rounded-md tabular-nums">
                          {getCycle2027Score(item).toFixed(1)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemove2027Entry(item.id)}
                          title="Eliminar entrada del ciclo 2027"
                          className="p-1.5 rounded-md bg-white/[0.03] hover:bg-red-500/15 border border-white/10 hover:border-red-400/40 text-zinc-400 hover:text-red-300 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL UNIFICADO: DÉCADA / DIRECTOR / INTÉRPRETE / PAÍS */}
      {archiveModal && (
        <div
          onClick={() => setArchiveModal(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[82vh] rounded-xl bg-[#090a0f] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-amber-200 font-semibold">
                  {archiveModal.eyebrow}
                </p>
                <h3 className="text-base font-bold text-white tracking-tight tabular-nums">
                  {archiveModal.title} · {archiveModal.items.length}{' '}
                  {archiveModal.items.length === 1 ? 'película' : 'películas'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setArchiveModal(null)}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {archiveModal.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg bg-white/[0.02] border border-white/8 p-2.5"
                >
                  {item.movies?.poster_url ? (
                    <img
                      src={item.movies.poster_url}
                      alt={item.movies.title}
                      loading="lazy"
                      decoding="async"
                      className="w-10 h-15 rounded object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-15 rounded bg-zinc-900 flex items-center justify-center font-mono text-[9px] text-zinc-500 shrink-0">
                      SIN IMG
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">
                      {item.movies?.title}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                      {item.movies?.release_year} · {item.movies?.director}
                    </p>
                  </div>

                  <span className="font-mono text-xs font-bold text-amber-200 bg-white/[0.04] border border-white/10 px-2 py-1 rounded-md shrink-0 tabular-nums">
                    {getDisplayScore(item)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

const TechnicalTelemetry = memo(TechnicalTelemetryComponent);
export default TechnicalTelemetry;