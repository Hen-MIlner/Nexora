import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/bricolage-grotesque/800.css";
import { AbsoluteFill, Audio, Easing, Img, interpolate, random, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import data from "./shots.json";
import voice from "./voice.json";

const body = "Atkinson Hyperlegible";
const display = "Bricolage Grotesque";

export const FPS = 30;
const NIGHT = "#070b1f", PANEL = "#10173a", INK = "#f1f3ff", MUTED = "#a7b0dc", BLUE = "#7c89ff", CYAN = "#4de1ff", GREEN = "#3ef0a0", VIOLET = "#c084fc";
const GRADIENT = `linear-gradient(100deg, ${CYAN}, ${BLUE} 55%, ${VIOLET})`;
const VIEW = { w: 1280, h: 720 };
const WIN = { w: 1440, h: 810, x: 240, y: 56 };

// Each part lasts at least as long as its narration, with a short breath either side.
const LEAD = 6, TAIL = 12;
const spoken = (name: string) => Math.ceil(((voice as Record<string, number>)[name] ?? 0) * FPS) + LEAD + TAIL;
const INTRO = Math.max(3 * FPS, spoken("intro")), PROBLEM = Math.max(4 * FPS, spoken("problem")), OUTRO = Math.max(5 * FPS, spoken("outro"));

const captions: Record<string, string> = {
  map: "Every student starts with a blank map.",
  ask: "It asks first, to find what you know.",
  hint: "Stuck? A nudge, not the answer.",
  answer: "Explain it in your own words.",
  feedback: "Every score quotes what you wrote.",
  grow: "Understanding lights up.",
  again: "Then apply it.",
  grow2: "Watch it grow.",
  finish: "Always know what's next.",
};

type Shot = (typeof data.shots)[number] & { score?: { concept: string; from: number; to: number } };
type Scene = { name: string; shots: Shot[] };
const scenes = (data.shots as Shot[]).reduce<Scene[]>((list, shot) => {
  const last = list[list.length - 1];
  if (last?.name === shot.scene) last.shots.push(shot);
  else list.push({ name: shot.scene, shots: [shot] });
  return list;
}, []);
const framesOf = (shot: Shot) => Math.max(1, Math.round(shot.seconds * FPS));
const sceneFrames = (scene: Scene) => Math.max(spoken(scene.name), scene.shots.reduce((total, shot) => total + framesOf(shot), 0));
export const totalFrames = INTRO + PROBLEM + OUTRO + scenes.reduce((total, scene) => total + sceneFrames(scene), 0);

const ease = { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) } as const;
const pop = (frame: number, delay = 0, damping = 14) => spring({ frame: frame - delay, fps: FPS, config: { damping, mass: 0.7 } });

// A drifting constellation behind everything.
const stars = new Array(46).fill(0).map((_, i) => ({ x: random(`x${i}`) * 1920, y: random(`y${i}`) * 1080, r: 2 + random(`r${i}`) * 3, phase: random(`p${i}`) * 6.3, colour: [CYAN, BLUE, VIOLET, GREEN][i % 4] }));
const links = stars.flatMap((a, i) => stars.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 250).map((b) => [a, b] as const));
const Sky = () => {
  const frame = useCurrentFrame();
  const at = (s: (typeof stars)[number]) => ({ x: s.x + Math.sin(frame / 90 + s.phase) * 22, y: s.y + Math.cos(frame / 110 + s.phase) * 18 });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1200px 700px at 82% -5%, #2a2f8f88, transparent 70%), radial-gradient(900px 600px at 0% 80%, #0c5c7a66, transparent 70%), ${NIGHT}` }}>
      <svg width={1920} height={1080}>
        {links.map(([a, b], i) => <line key={i} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke={BLUE} strokeOpacity={0.14} strokeWidth={2} />)}
        {stars.map((s, i) => <circle key={i} cx={at(s).x} cy={at(s).y} r={s.r} fill={s.colour} opacity={0.35 + 0.35 * Math.sin(frame / 20 + s.phase)} />)}
      </svg>
    </AbsoluteFill>
  );
};

// Words spring up one after another.
const Kinetic = ({ text, size, delay = 0, gradient = false, centre = false }: { text: string; size: number; delay?: number; gradient?: boolean; centre?: boolean }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: centre ? "center" : "flex-start", columnGap: size * 0.24, fontFamily: display, fontWeight: 800, fontSize: size, lineHeight: 1.12, letterSpacing: -size * 0.025 }}>
      {text.split(" ").map((word, i) => {
        const t = pop(frame, delay + i * 3);
        return <span key={i} style={{ display: "inline-block", opacity: Math.min(1, t * 1.4), transform: `translateY(${(1 - t) * size * 0.6}px)`, ...(gradient ? { backgroundImage: GRADIENT, backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent", paddingBottom: size * 0.08 } : { color: INK }) }}>{word}</span>;
      })}
    </div>
  );
};

const Title = ({ lead, title, foot, duration }: { lead: string; title: string; foot?: string; duration: number }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 160px", fontFamily: body, opacity: interpolate(frame, [duration - 8, duration], [1, 0], ease), transform: `scale(${1 + frame / 2600})` }}>
      <div style={{ fontSize: 48, color: CYAN, fontWeight: 700, marginBottom: 30, opacity: interpolate(frame, [0, 12], [0, 1], ease) }}>{lead}</div>
      <Kinetic text={title} size={148} delay={6} gradient centre />
      {foot ? <div style={{ marginTop: 56, fontSize: 40, color: INK, border: `2px solid ${BLUE}`, borderRadius: 99, padding: "18px 40px", background: PANEL, opacity: interpolate(frame, [26, 40], [0, 1], ease) }}>{foot}</div> : null}
    </AbsoluteFill>
  );
};

// A close-up of the part of the screen being talked about.
const Closeup = ({ shot, delay }: { shot: Shot; delay: number }) => {
  const frame = useCurrentFrame();
  const t = pop(frame, delay);
  const f = shot.focus!;
  const x = Math.max(0, f.x - 14), y = Math.max(0, f.y - 14);
  const w = Math.min(VIEW.w - x, f.width + 28), h = Math.min(VIEW.h - y, f.height + 28);
  const scale = Math.min(1560 / w, 790 / h);
  return (
    <div style={{ position: "absolute", left: 960 - (w * scale) / 2, top: 470 - (h * scale) / 2, width: w * scale, height: h * scale, overflow: "hidden", borderRadius: 30, border: `3px solid ${CYAN}`, boxShadow: `0 0 90px ${CYAN}55, 0 50px 100px #000c`, opacity: Math.min(1, t * 1.5), transform: `scale(${0.6 + 0.4 * t})` }}>
      <Img src={staticFile(shot.file)} style={{ position: "absolute", left: -x * scale, top: -y * scale, width: VIEW.w * scale, height: VIEW.h * scale }} />
    </div>
  );
};

const Score = ({ score, delay }: { score: NonNullable<Shot["score"]>; delay: number }) => {
  const frame = useCurrentFrame();
  const t = pop(frame, delay);
  const value = interpolate(frame, [delay + 4, delay + 34], [score.from, score.to], ease);
  const R = 250, C = 2 * Math.PI * R;
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 80, fontFamily: body, color: INK, transform: `scale(${0.7 + 0.3 * t})`, opacity: Math.min(1, t * 1.5) }}>
      <div style={{ position: "relative", width: 600, height: 600 }}>
        <svg width={600} height={600} style={{ filter: `drop-shadow(0 0 30px ${GREEN}88)` }}>
          <circle cx={300} cy={300} r={R} fill={PANEL} stroke="#252f66" strokeWidth={38} />
          <circle cx={300} cy={300} r={R} fill="none" stroke={GREEN} strokeWidth={38} strokeLinecap="round" strokeDasharray={`${(C * value) / 100} ${C}`} transform="rotate(-90 300 300)" />
        </svg>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", fontFamily: display, fontWeight: 800, fontSize: 170, color: GREEN }}>{Math.round(value)}%</AbsoluteFill>
      </div>
      <div style={{ fontSize: 52, fontWeight: 700, marginTop: 24 }}>{score.concept}</div>
      <div style={{ fontSize: 34, color: MUTED, marginTop: 6 }}>{score.from === 0 ? "first evidence" : `up from ${score.from}%`}</div>
    </AbsoluteFill>
  );
};

const CLOSEUP = new Set(["ask", "hint", "answer", "feedback", "again"]);

const SceneView = ({ scene, order }: { scene: Scene; order: number }) => {
  const frame = useCurrentFrame();
  const duration = sceneFrames(scene);
  let start = 0, index = 0;
  while (index < scene.shots.length - 1 && frame >= start + framesOf(scene.shots[index])) {
    start += framesOf(scene.shots[index]);
    index += 1;
  }
  const shot = scene.shots[index];
  const enter = pop(frame, 0, 18);
  const side = order % 2 ? 1 : -1;
  const closeAt = scene.name === "answer" || scene.name === "again" ? 6 : 26;
  const close = CLOSEUP.has(scene.name) && shot.focus && frame >= closeAt;
  const back = close ? interpolate(frame, [closeAt, closeAt + 14], [0, 1], ease) : 0;
  const tilt = interpolate(frame, [0, duration], [11 * side, 2 * side], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: interpolate(frame, [duration - 7, duration], [1, 0], ease) }}>
      {shot.score ? <Score score={shot.score} delay={2} /> : (
        <div style={{ position: "absolute", left: WIN.x, top: WIN.y, width: WIN.w, height: WIN.h, perspective: 2200 }}>
          <div style={{ width: "100%", height: "100%", overflow: "hidden", borderRadius: 26, border: `2px solid ${BLUE}`, boxShadow: `0 0 80px ${BLUE}44, 0 60px 110px #000c`, transform: `translateY(${(1 - enter) * 260}px) rotateY(${tilt}deg) rotateX(${3 - frame / duration * 2}deg) scale(${0.9 + 0.1 * enter + frame / duration * 0.05 - back * 0.06})`, opacity: Math.min(1, enter * 1.6) * (1 - back * 0.72), filter: `blur(${back * 7}px)` }}>
            <Img src={staticFile(shot.file)} style={{ width: WIN.w, height: WIN.h }} />
          </div>
        </div>
      )}
      {close ? <Closeup shot={shot} delay={closeAt} /> : null}
      <div style={{ position: "absolute", left: 80, right: 80, bottom: 46 }}><Kinetic text={captions[scene.name]} size={70} delay={4} centre /></div>
      {data.scripted ? <div style={{ position: "absolute", right: 24, bottom: 10, fontSize: 22, color: MUTED, fontFamily: body }}>Draft: scripted AI replies</div> : null}
    </AbsoluteFill>
  );
};

const Voice = ({ name }: { name: string }) => (
  <Sequence from={LEAD} layout="none"><Audio src={staticFile(`voice/${name}.wav`)} /></Sequence>
);

export const Demo = () => {
  let from = INTRO + PROBLEM;
  return (
    <AbsoluteFill>
      <Sky />
      <Audio src={staticFile("music.wav")} volume={(f) => interpolate(f, [0, 20, totalFrames - 60, totalFrames], [0, 0.22, 0.22, 0], { extrapolateRight: "clamp" })} />
      <Sequence durationInFrames={INTRO}><Voice name="intro" /><Title lead="Nexora" title="It teaches, not just answers." duration={INTRO} /></Sequence>
      <Sequence from={INTRO} durationInFrames={PROBLEM}><Voice name="problem" /><Title lead="Ask an AI for help and you often just get the answer." title="But did you learn it?" duration={PROBLEM} /></Sequence>
      {scenes.map((scene, order) => {
        const start = from;
        from += sceneFrames(scene);
        return <Sequence key={scene.name} from={start} durationInFrames={sceneFrames(scene)}><Voice name={scene.name} /><SceneView scene={scene} order={order} /></Sequence>;
      })}
      <Sequence from={from} durationInFrames={OUTRO}><Voice name="outro" /><Title lead="Nexora" title="Understanding you can see." foot="nexora-gamma-eight-19.vercel.app" duration={OUTRO + 99} /></Sequence>
    </AbsoluteFill>
  );
};
