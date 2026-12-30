import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/bricolage-grotesque/800.css";
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import data from "./shots.json";
import voice from "./voice.json";

const body = "Atkinson Hyperlegible";
const display = "Bricolage Grotesque";

export const FPS = 30;
const INK = "#17214a", PAPER = "#f7f9fd", BLUE = "#2746d0", MARKER = "#ffe45c", GRID = "#e3e9f7";
const WIN = { w: 1600, h: 900, x: 160, y: 40 };
const VIEW = { w: 1280, h: 720 };
// Each part lasts at least as long as its narration, with a short breath either side.
const LEAD = 6, TAIL = 12;
const spoken = (name: string) => Math.ceil(((voice as Record<string, number>)[name] ?? 0) * FPS) + LEAD + TAIL;
const INTRO = Math.max(3 * FPS, spoken("intro")), PROBLEM = Math.max(4 * FPS, spoken("problem")), OUTRO = Math.max(4 * FPS, spoken("outro"));
const Voice = ({ name }: { name: string }) => (
  <Sequence from={LEAD} layout="none"><Audio src={staticFile(`voice/${name}.wav`)} /></Sequence>
);

const captions: Record<string, string> = {
  map: "Every student starts with a blank map.",
  ask: "Nexora asks first, to find out what you already know.",
  hint: "Stuck? You get a nudge, not the answer.",
  answer: "You explain your thinking in your own words.",
  feedback: "Every score points back to what you actually wrote.",
  grow: "Your understanding shows up, concept by concept.",
  again: "Then it asks you to apply it.",
  grow2: "And you can watch it grow.",
  finish: "Always know what to work on next.",
};

type Shot = (typeof data.shots)[number];
type Scene = { name: string; shots: Shot[] };
const scenes = data.shots.reduce<Scene[]>((list, shot) => {
  const last = list[list.length - 1];
  if (last?.name === shot.scene) last.shots.push(shot);
  else list.push({ name: shot.scene, shots: [shot] });
  return list;
}, []);
const framesOf = (shot: Shot) => Math.max(1, Math.round(shot.seconds * FPS));
const sceneFrames = (scene: Scene) => Math.max(spoken(scene.name), scene.shots.reduce((total, shot) => total + framesOf(shot), 0));
export const totalFrames = INTRO + PROBLEM + OUTRO + scenes.reduce((total, scene) => total + sceneFrames(scene), 0);

const ease = { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.45, 0, 0.2, 1) } as const;

// Frames the page beside the 232px sidebar, so the menu is never cut in half,
// and scrolls vertically to the focus box.
const SIDEBAR = 232;
const camera = (focus: Shot["focus"]) => {
  const zoom = VIEW.w / (VIEW.w - SIDEBAR);
  const half = VIEW.h / zoom / 2;
  const middle = focus ? focus.y + Math.min(focus.height, VIEW.h) / 2 : VIEW.h / 2;
  return { zoom, x: SIDEBAR + (VIEW.w - SIDEBAR) / 2, y: Math.min(VIEW.h - half, Math.max(half, middle)) };
};

const Paper = ({ children }: { children: React.ReactNode }) => (
  <AbsoluteFill style={{ backgroundColor: PAPER, backgroundImage: `linear-gradient(${GRID} 2px, transparent 2px), linear-gradient(90deg, ${GRID} 2px, transparent 2px)`, backgroundSize: "60px 60px", color: INK, fontFamily: body }}>
    {children}
  </AbsoluteFill>
);

const Highlight = ({ text, delay }: { text: string; delay: number }) => {
  const frame = useCurrentFrame();
  const width = interpolate(frame, [delay, delay + 18], [0, 100], ease);
  return <span style={{ backgroundImage: `linear-gradient(${MARKER}, ${MARKER})`, backgroundRepeat: "no-repeat", backgroundPosition: "0 88%", backgroundSize: `${width}% 34%` }}>{text}</span>;
};

const Card = ({ lead, title, foot }: { lead: string; title: string; foot?: string }) => {
  const frame = useCurrentFrame();
  return (
    <Paper>
      <AbsoluteFill style={{ justifyContent: "center", padding: "0 180px", opacity: interpolate(frame, [0, 12], [0, 1], ease) }}>
        <div style={{ fontSize: 46, marginBottom: 24 }}>{lead}</div>
        <div style={{ fontFamily: display, fontWeight: 800, fontSize: 124, lineHeight: 1.08, letterSpacing: -3 }}><Highlight text={title} delay={20} /></div>
        {foot ? <div style={{ fontSize: 40, marginTop: 48, color: BLUE, fontWeight: 700 }}>{foot}</div> : null}
      </AbsoluteFill>
    </Paper>
  );
};

const SceneView = ({ scene }: { scene: Scene }) => {
  const frame = useCurrentFrame();
  let start = 0, index = 0;
  while (index < scene.shots.length - 1 && frame >= start + framesOf(scene.shots[index])) {
    start += framesOf(scene.shots[index]);
    index += 1;
  }
  const shot = scene.shots[index];
  const to = camera(shot.focus);
  const from = index === 0 ? { ...to, zoom: 1, x: VIEW.w / 2, y: VIEW.h / 2 } : camera(scene.shots[index - 1].focus);
  const t = interpolate(frame, [start, start + FPS], [0, 1], ease);
  const mix = (a: number, b: number) => a + (b - a) * t;
  const zoom = mix(from.zoom, to.zoom), x = mix(from.x, to.x), y = mix(from.y, to.y);
  const unit = WIN.w / VIEW.w;
  return (
    <Paper>
      <AbsoluteFill style={{ opacity: interpolate(frame, [0, 8], [0, 1], ease) }}>
        <div style={{ position: "absolute", left: WIN.x, top: WIN.y, width: WIN.w, height: WIN.h, overflow: "hidden", borderRadius: 24, border: `3px solid ${INK}`, background: "#fff", boxShadow: `14px 14px 0 ${INK}22` }}>
          <Img src={staticFile(shot.file)} style={{ width: WIN.w, height: WIN.h, transformOrigin: "0 0", transform: `translate(${WIN.w / 2 - x * unit * zoom}px, ${WIN.h / 2 - y * unit * zoom}px) scale(${zoom})` }} />
        </div>
        <div style={{ position: "absolute", top: WIN.y + WIN.h + 40, left: WIN.x, width: WIN.w, textAlign: "center", fontFamily: display, fontWeight: 800, fontSize: 58 }}>{captions[scene.name]}</div>
        {data.scripted ? <div style={{ position: "absolute", right: 24, bottom: 10, fontSize: 22, opacity: 0.65 }}>Draft: scripted AI replies</div> : null}
      </AbsoluteFill>
    </Paper>
  );
};

export const Demo = () => {
  let from = INTRO + PROBLEM;
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={INTRO}><Voice name="intro" /><Card lead="Nexora" title="It teaches, not just answers." /></Sequence>
      <Sequence from={INTRO} durationInFrames={PROBLEM}><Voice name="problem" /><Card lead="Ask an AI for help and you often just get the answer." title="But did you learn it?" /></Sequence>
      {scenes.map((scene) => {
        const start = from;
        from += sceneFrames(scene);
        return <Sequence key={scene.name} from={start} durationInFrames={sceneFrames(scene)}><Voice name={scene.name} /><SceneView scene={scene} /></Sequence>;
      })}
      <Sequence from={from} durationInFrames={OUTRO}><Voice name="outro" /><Card lead="Nexora" title="Understanding you can see." foot="nexora-gamma-eight-19.vercel.app" /></Sequence>
    </AbsoluteFill>
  );
};
