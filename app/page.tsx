"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowRight, BookOpen, BrainCircuit, CheckCircle2, ChevronRight,
  GraduationCap, Library, Loader2, RotateCcw, Send, Sparkles, Target,
  TrendingUp, X, Sun, Moon, ChevronDown, Lightbulb,
} from "lucide-react";
import KnowledgeAtlas, { AtlasEdge, AtlasNode } from "@/components/knowledge-atlas";
import LearningSuite from "@/components/learning-suite";
import Constellation from "@/components/constellation";
import { parseTutorJson } from "@/lib/learning/plain-maths";
import { updateMastery } from "@/lib/learning/engine";
import { isMathsSubject } from "@/lib/learning/concepts";
import type {
  LearningDimension,
  LearningEvaluation,
  LearningQuestion,
  LearningSessionState,
  UnderstandingMap,
} from "@/lib/learning/types";

type EngineResult = {
  stage: LearningSessionState["stage"];
  question: LearningQuestion;
  explanation: string;
  evaluation: LearningEvaluation | null;
  mastery: number;
  evidenceCount: number;
  masteryLabel: "starting" | "developing" | "secure" | "strong";
  nextAction: string;
  session: LearningSessionState;
  understandingMap: UnderstandingMap;
  guestMode?: boolean;
  savedAt?: string;
};

type Section = "Overview" | "My subjects" | "Subject workspace" | "Knowledge map" | "Concept page" | "Learning studio" | "Start learning" | "Progress" | "Library";
type ProgressOverride = { mastery: number; evidenceCount: number; nextStep: string };
type ProgressRecord = { topic:string; concept:string; mastery_score:number; evidence_count:number; last_evidence_at:string; subject:string; next_step:string };
type EvidenceRecord = { id:string; subject:string; topic:string; concept:string; question:string; answer:string; score:number; feedback:string; next_step:string; created_at:string };
type Recommendation = { concept: string; topic?: string; subject?: string; mastery: number | null; recommendation: string; explanation: string; exercise: string; source: "ai" | "fallback"; guestMode?: boolean };

const nav: { label: Section; icon: typeof BrainCircuit }[] = [
  { label: "Overview", icon: GraduationCap },
  { label: "My subjects", icon: BookOpen },
  { label: "Knowledge map", icon: BrainCircuit },
  { label: "Learning studio", icon: Target },
  { label: "Progress", icon: TrendingUp },
  { label: "Library", icon: Library },
];

const dimensionLabels: Record<LearningDimension, string> = {
  conceptualUnderstanding: "Conceptual understanding",
  reasoning: "Reasoning",
  accuracy: "Accuracy",
  application: "Application",
};

const topicExamples = [
  { subject: "Mathematics", topic: "Linear equations" },
  { subject: "Science", topic: "Photosynthesis" },
  { subject: "English", topic: "Analysing persuasive techniques" },
];

const demoNodes: AtlasNode[] = [
  { id: "variables", label: "Variables", x: 135, y: 150, status: "secure", mastery: 91, evidenceCount: 8, description: "Recognising unknown values and representing them with symbols.", nextStep: "Use variables to translate a written situation into an equation." },
  { id: "equality", label: "Equality", x: 360, y: 105, status: "secure", mastery: 88, evidenceCount: 6, description: "Understanding that an equation states two expressions have the same value.", nextStep: "Explain why the same operation must be applied to both sides." },
  { id: "inverse", label: "Inverse operations", x: 360, y: 285, status: "developing", mastery: 67, evidenceCount: 5, description: "Using opposite operations to isolate an unknown while preserving equality.", nextStep: "Practise choosing the inverse operation that undoes each step." },
  { id: "one-step", label: "One-step equations", x: 585, y: 165, status: "secure", mastery: 84, evidenceCount: 7, description: "Solving equations that require one inverse operation.", nextStep: "Move from one-step equations to equations with multiple operations." },
  { id: "distributive", label: "Distributive property", x: 585, y: 385, status: "needs_attention", mastery: 36, evidenceCount: 3, description: "Expanding brackets by multiplying the factor outside by every term inside.", nextStep: "Work through a visual area model, then expand 3(x + 4) and check each term." },
  { id: "multi-step", label: "Multi-step equations", x: 815, y: 250, status: "developing", mastery: 58, evidenceCount: 4, description: "Combining inverse operations and simplifying expressions to solve more involved equations.", nextStep: "Strengthen bracket expansion before attempting longer equations." },
  { id: "graphing", label: "Coordinate graphing", x: 815, y: 445, status: "not_assessed", mastery: null, evidenceCount: 0, description: "Connecting algebraic equations to their visual representation on a coordinate plane.", nextStep: "Complete a short diagnostic to establish a starting point." },
  { id: "word-problems", label: "Word problems", x: 135, y: 440, status: "not_assessed", mastery: null, evidenceCount: 0, description: "Turning a written scenario into a mathematical model and explaining the result.", nextStep: "Start with a simple context and identify the unknown quantity." },
];

const demoEdges: AtlasEdge[] = [
  { source: "variables", target: "one-step", label: "represents" },
  { source: "equality", target: "one-step", label: "supports" },
  { source: "inverse", target: "one-step", label: "used to solve" },
  { source: "one-step", target: "multi-step", label: "builds towards" },
  { source: "distributive", target: "multi-step", label: "supports" },
  { source: "multi-step", target: "graphing", label: "connects to" },
  { source: "word-problems", target: "variables", label: "uses" },
];

export default function Home() {
  const [section, setSection] = useState<Section>("Overview");
  const [selectedConceptId, setSelectedConceptId] = useState("distributive");
  const [selectedSubject, setSelectedSubject] = useState("Mathematics");
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [progressOverrides, setProgressOverrides] = useState<Record<string, ProgressOverride>>({});
  const [progressRecords, setProgressRecords] = useState<ProgressRecord[]>([]);
  const [recentEvidence, setRecentEvidence] = useState<EvidenceRecord[]>([]);
  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState("");
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);

  async function refreshProgress() {
    try {
      const response = await fetch("/api/progress", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your saved progress.");
      const guestData = data.guestMode
        ? JSON.parse(window.localStorage.getItem("nexora-guest-progress") || "{}") as { progress?: ProgressRecord[]; evidence?: EvidenceRecord[] }
        : null;
      const records = (guestData?.progress ?? data.progress ?? []) as ProgressRecord[];
      setRecentEvidence((guestData?.evidence ?? data.evidence ?? []) as EvidenceRecord[]);
      const mapped: Record<string, ProgressOverride> = {};
      const normalize = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      for (const record of records) {
        // The map is a maths map. "Learning" is the progress API's value for an unknown subject.
        if (!isMathsSubject(record.subject) && record.subject !== "Learning") continue;
        const node = demoNodes.find(item => normalize(item.label) === normalize(record.concept));
        if (node) mapped[node.id] = { mastery:Number(record.mastery_score), evidenceCount:Number(record.evidence_count), nextStep:record.next_step };
      }
      setProgressOverrides(mapped);
      setProgressRecords(records);
      setProgressError("");
    } catch (error) {
      setProgressError(error instanceof Error ? error.message : "Could not load your saved progress.");
    } finally { setProgressLoading(false); }
  }

  useEffect(() => {
    const saved = window.localStorage.getItem("nexora-theme-v2");
    if (saved === "light" || saved === "dark") setTheme(saved);
    void refreshProgress();
  }, []);

  useEffect(() => { window.localStorage.setItem("nexora-theme-v2", theme); }, [theme]);
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [session, setSession] = useState<LearningSessionState | null>(null);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showExample, setShowExample] = useState(false);
  const [hints, setHints] = useState<string[]>([]);
  const [change, setChange] = useState<{ concept: string; from: number | null; to: number; nodeId?: string } | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [hintError, setHintError] = useState("");
  // Bumped whenever the question changes, so a late hint for an old question is dropped.
  const hintRound = useRef(0);

  function clearHints() {
    hintRound.current += 1;
    setChange(null);
    setHints([]);
    setHintBusy(false);
    setHintError("");
  }

  async function requestHint() {
    if (!session || busy || hintBusy || hints.length >= 3) return;
    const round = hintRound.current;
    setHintBusy(true);
    setHintError("");
    try {
      const response = await fetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "hint", session, level: hints.length + 1, attempt: answer.trim() }),
      });
      const data = parseTutorJson(await response.text());
      if (!response.ok || !data.hint) throw new Error(data.error || "Nexora could not give a hint. Try again.");
      if (round === hintRound.current) setHints(current => [...current, String(data.hint)]);
    } catch (err) {
      if (round === hintRound.current) setHintError(err instanceof Error ? err.message : "Nexora could not give a hint. Try again.");
    } finally {
      if (round === hintRound.current) setHintBusy(false);
    }
  }

  async function callEngine(payload: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = parseTutorJson(await response.text());
      if (!response.ok) throw new Error(data.error || "Nexora could not respond. Try again.");
      const next = data as EngineResult;
      clearHints();
      setResult(next);
      setSession(next.session);
      if (payload.action === "respond") {
        const answered = payload.session as LearningSessionState;
        const concept = answered.question.concept;
        const before = progressRecords.find(item => item.topic === answered.topic && item.concept === concept);
        const from = before ? Number(before.mastery_score) : null;
        const to = next.guestMode ? updateMastery(from ?? 0, next.evaluation?.score ?? next.mastery, Number(before?.evidence_count ?? 0) + 1) : next.mastery;
        const node = isMathsSubject(answered.subject) ? demoNodes.find(item => item.label.toLowerCase() === concept.trim().toLowerCase()) : undefined;
        setChange({ concept, from, to, nodeId: node?.id });
        if (next.guestMode) {
          const submittedSession = payload.session as LearningSessionState;
          const submittedAnswer = String(payload.answer ?? "");
          const timestamp = new Date().toISOString();
          const stored = JSON.parse(window.localStorage.getItem("nexora-guest-progress") || "{}") as { progress?: ProgressRecord[]; evidence?: EvidenceRecord[] };
          const oldProgress = stored.progress ?? [];
          const oldEvidence = stored.evidence ?? [];
          const concept = submittedSession.question.concept;
          // Score this concept on its own history; next.mastery covers the whole session.
          const previous = oldProgress.find(item => item.topic === submittedSession.topic && item.concept === concept);
          const conceptCount = Number(previous?.evidence_count ?? 0) + 1;
          const score = next.evaluation?.score ?? next.mastery;
          const progressRecord: ProgressRecord = {
            topic: submittedSession.topic,
            concept,
            mastery_score: updateMastery(Number(previous?.mastery_score ?? 0), score, conceptCount),
            evidence_count: conceptCount,
            last_evidence_at: timestamp,
            subject: submittedSession.subject,
            next_step: next.nextAction,
          };
          const evidenceRecord: EvidenceRecord = {
            id: `${Date.now()}`,
            subject: submittedSession.subject,
            topic: submittedSession.topic,
            concept,
            question: submittedSession.question.prompt,
            answer: submittedAnswer,
            score,
            feedback: next.evaluation?.feedback ?? "Answer assessed.",
            next_step: next.evaluation?.nextStep ?? next.nextAction,
            created_at: timestamp,
          };
          const progress = [...oldProgress.filter(item => !(item.topic === progressRecord.topic && item.concept === progressRecord.concept)), progressRecord];
          const evidence = [evidenceRecord, ...oldEvidence].slice(0, 40);
          window.localStorage.setItem("nexora-guest-progress", JSON.stringify({ progress, evidence }));
        }
        await refreshProgress();
      }
      setAnswer("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function startSession(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!subject.trim() || !topic.trim() || busy) return;
    setSession(null);
    setResult(null);
    setAnswer("");
    void callEngine({ action: "diagnose", subject: subject.trim(), topic: topic.trim() });
  }

  function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !answer.trim() || busy) return;
    void callEngine({ action: "respond", session, answer: answer.trim() });
  }

  function resetSession() {
    clearHints();
    setSession(null);
    setResult(null);
    setAnswer("");
    setError("");
  }

  function openConcept(id: string) {
    setSelectedConceptId(id);
    setSection("Concept page");
  }

  function openSubject(name: string) {
    setSelectedSubject(name);
    setSection("Subject workspace");
  }

  function openStudyTopic(nextSubject: string, nextTopic: string) {
    setSubject(nextSubject);
    setTopic(nextTopic);
    resetSession();
    setSection("Start learning");
  }

  function practiseDemoGap() {
    openStudyTopic("Mathematics", "Distributive property");
  }

  const active = Boolean(session && result);
  const liveNodes = useMemo(() => demoNodes.map((node) => {
    const saved = progressOverrides[node.id];
    // Without the example student, a concept shows only what this student has practised.
    if (!saved) return showExample ? node : { ...node, mastery: null, evidenceCount: 0, status: "not_assessed" as const, nextStep: "Answer a question on this concept to find your starting point." };
    const status: AtlasNode["status"] = saved.mastery >= 70 ? "secure" : saved.mastery >= 40 ? "developing" : "needs_attention";
    return { ...node, mastery: saved.mastery, evidenceCount: saved.evidenceCount, nextStep: saved.nextStep, status };
  }), [progressOverrides, showExample]);
  const selectedConcept = liveNodes.find((node) => node.id === selectedConceptId) ?? liveNodes[0];
  const overallMastery = progressRecords.length ? Math.round(progressRecords.reduce((sum, record) => sum + Number(record.mastery_score), 0) / progressRecords.length) : 0;
  const secureCount = liveNodes.filter((node) => node.status === "secure").length;
  const attentionCount = liveNodes.filter((node) => node.status === "needs_attention").length;
  const assessedCount = liveNodes.filter((node) => node.mastery !== null).length;
  const mapSummary = assessedCount === 0 ? `${liveNodes.length} concepts to discover. Your map fills in as you answer.` : `${secureCount} secure, ${attentionCount} needing attention, ${liveNodes.length - assessedCount} not assessed yet.`;
  const exampleSwitch = <button type="button" className="text-action" aria-pressed={showExample} onClick={() => setShowExample(current => !current)}>{showExample ? "Show my own map" : "Show example student"}</button>;
  const practiceEvidenceCount = progressRecords.reduce((sum, item) => sum + Number(item.evidence_count), 0);
  useEffect(() => {
    let cancelled = false;
    async function refreshRecommendation() {
      try {
        const response = await fetch("/api/recommendation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ progress: progressRecords }) });
        const data = await response.json() as Recommendation;
        if (response.ok && !cancelled) setRecommendation(data);
      } catch { if (!cancelled) setRecommendation(null); }
    }
    void refreshRecommendation();
    return () => { cancelled = true; };
  }, [progressRecords]);

  const subjectTopics: Record<string, string[]> = {
    Mathematics: ["Linear equations", "Variables and expressions", "Inverse operations", "Distributive property"],
    Science: ["Photosynthesis", "Cell structure", "Ecosystems"],
    English: ["Persuasive techniques", "Analysing arguments", "Writing structure"],
  };

  return (
    <div className="nexora-shell" data-theme={theme}>
      <aside className="nexora-sidebar">
        <button className="nexora-brand" onClick={() => setSection("Overview")} aria-label="NEXORA overview">
          <span className="brand-symbol"><BrainCircuit size={19} /></span><span>Nexora</span>
        </button>
        <nav className="nexora-nav" aria-label="Main navigation">
          {nav.map(({ label, icon: Icon }) => {
            const selected = section === label || (label === "My subjects" && section === "Subject workspace") || (label === "Knowledge map" && section === "Concept page");
            return <button key={label} className={selected ? "selected" : ""} onClick={() => setSection(label)}><Icon size={17}/><span>{label}</span>{selected && <i className="nav-active-dot"/>}</button>;
          })}
        </nav>
        <div className="sidebar-note"><div className="sidebar-note-icon"><Sparkles size={16}/></div><strong>Learn with understanding.</strong><p>NEXORA connects what you know with what to learn next.</p></div>
        <div className="sidebar-profile"><div className="profile-avatar">S</div><div><strong>Guest workspace</strong><span>Progress saved in this browser</span></div></div>
      </aside>
      <div className="nexora-main">
        <header className="nexora-topbar">
          <div className="crumb"><span className="crumb-brand">Nexora</span><strong>{section === "Subject workspace" ? selectedSubject : section === "Concept page" ? selectedConcept.label : section}</strong></div>
          <div className="topbar-actions"><button className="theme-toggle" onClick={() => setTheme(current => current === "light" ? "dark" : "light")} aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}>{theme === "light" ? <Moon size={16}/> : <Sun size={16}/>}<span>{theme === "light" ? "Dark mode" : "Light mode"}</span></button></div>
        </header>
      <main className="app-content">
        {section === "Overview" && (
          <div className="overview-page">
            <section className="next-card">
              <div className="next-copy">
                <p className="next-lead">Don&apos;t just get the answer. Understand it.</p>
                <h1><mark>{recommendation?.recommendation ?? "Finding your next step."}</mark></h1>
                <p>{recommendation?.explanation ?? "Nexora is checking your latest practice."}</p>
                <button className="focus-button" disabled={!recommendation} onClick={() => { if (!recommendation) return; if (recommendation.topic) openStudyTopic(recommendation.subject ?? "Learning", recommendation.topic); else setSection("Start learning"); }}>{recommendation?.topic ? "Practise this concept" : "Start a session"} <ArrowRight size={17} /></button>
                {recommendation?.source === "fallback" && <small className="recommendation-note">{recommendation.guestMode ? "Based on practice saved in this browser." : "Rule-based suggestion while AI is unavailable."}</small>}
              </div>
              <Constellation nodes={liveNodes} edges={demoEdges} onOpen={openConcept} />
              {recommendation?.exercise && <div className="recommendation-exercise"><strong>Try this</strong><p>{recommendation.exercise}</p></div>}
            </section>

            <div className="overview-section-heading">
              <div><h2>How your ideas connect</h2><p>{mapSummary}{showExample ? " Showing an example student." : ""}</p></div>
              <div className="heading-actions">{exampleSwitch}<button className="text-action" onClick={() => setSection("Knowledge map")}>Open full map</button></div>
            </div>
            <KnowledgeAtlas nodes={liveNodes} edges={demoEdges} title="Linear equations" subtitle="Select a concept to see where it stands." demo={showExample} initialSelectedId={selectedConceptId} onSelectConcept={setSelectedConceptId} onOpenConcept={openConcept} />

            <section className="overview-lower">
              <div className="subject-launcher">
                <h2>Your subjects</h2>
                {[["Mathematics","Linear equations"],["Science","Photosynthesis"],["English","Persuasive techniques"]].map(([name, example]) => <button className="subject-tile" key={name} onClick={() => openSubject(name)}><strong>{name}</strong><small>{example}</small><ChevronRight size={18} /></button>)}
              </div>
              <div className="activity-panel">
                <h2>Your practice</h2>
                <div className="activity-total"><strong>{practiceEvidenceCount}</strong><span>answers assessed{progressRecords.length > 0 ? ` across ${progressRecords.length} concept${progressRecords.length === 1 ? "" : "s"}, ${overallMastery}% average mastery` : ""}</span></div>
                <p>{progressLoading ? "Loading your practice." : practiceEvidenceCount > 0 ? "This is saved in this browser and shown on your map." : "Answer your first question and it will show up here."}</p>
              </div>
            </section>
            <div className="demo-disclaimer">Your answers are assessed by the Nexora learning engine. The example student is sample data.</div>
          </div>
        )}

        {section === "My subjects" && (
          <div className="subjects-page">
            <div className="page-intro"><h1>My subjects.</h1><p>Choose a subject to see its topics, connected concepts and next learning steps.</p></div>
            <div className="subject-workspace-grid">{Object.entries(subjectTopics).map(([name, topics], index) => <button className="subject-workspace-card" key={name} onClick={() => openSubject(name)}><strong>{name}</strong><span>{topics.length} example topics</span><i>Open workspace <ArrowRight size={15}/></i></button>)}</div>
            <div className="demo-disclaimer">Subject and topic entries are illustrative demo content.</div>
          </div>
        )}

        {section === "Subject workspace" && (
          <div className="subject-workspace-page">
            <div className="page-intro"><h1>{selectedSubject}.</h1><p>Your topics and learning pathways, in one place.</p></div>
            <div className="subject-workspace-heading"><div><h2>Choose what to work on.</h2></div><button className="quiet-button" onClick={() => setSection("My subjects")}>All subjects <ArrowRight size={15}/></button></div>
            <div className="topic-list">{(subjectTopics[selectedSubject] ?? []).map((item, index) => <div className="topic-row" key={item}><span>{String(index + 1).padStart(2,"0")}</span><strong>{item}</strong><button onClick={() => { setSubject(selectedSubject); setTopic(item); resetSession(); setSection("Start learning"); }}>Start learning <ArrowRight size={15}/></button></div>)}</div>
            {selectedSubject === "Mathematics" && <div className="subject-map-link"><div><strong>Linear equations knowledge map</strong><span>Explore the 8 connected concepts.</span></div><button onClick={() => setSection("Knowledge map")}>Open map <ArrowRight size={15}/></button></div>}
            <div className="demo-disclaimer">Topics and pathways are illustrative demo content, not a connected school curriculum.</div>
          </div>
        )}

        {section === "Concept page" && (
          <div className="concept-page">
            <div className="page-intro"><h1>{selectedConcept.label}.</h1><p>{selectedConcept.description}</p></div>
            <div className="concept-detail-grid">
              <section className="concept-detail-main"><div className="concept-mastery">{selectedConcept.mastery === null ? "—" : selectedConcept.mastery}<small>{selectedConcept.mastery === null ? "Not assessed" : `% mastery, ${progressOverrides[selectedConcept.id] ? "from your practice" : "example student"}`}</small></div><p>{selectedConcept.nextStep}</p><button className="focus-button" onClick={() => openStudyTopic("Mathematics", selectedConcept.label)}>Start a learning session <ArrowRight size={16}/></button></section>
              <aside className="concept-detail-side"><strong>{selectedConcept.evidenceCount}</strong><span>Evidence items</span><div className={"record-status " + selectedConcept.status.replaceAll("_","-")}>{selectedConcept.status.replaceAll("_"," ")}</div></aside>
            </div>
            <div className="concept-related"><div><h2>Explore the wider picture.</h2></div><div className="related-concept-list">{demoEdges.filter(edge => edge.source === selectedConcept.id || edge.target === selectedConcept.id).map(edge => { const relatedId = edge.source === selectedConcept.id ? edge.target : edge.source; const related = liveNodes.find(node => node.id === relatedId); return related ? <button key={related.id} onClick={() => openConcept(related.id)}>{related.label}<ArrowRight size={15}/></button> : null; })}</div></div>
          </div>
        )}

        {section === "Knowledge map" && (
          <div className="atlas-page">
            <div className="page-intro">
              
              <h1>Knowledge is connected.</h1>
              <p>Choose a concept to inspect its mastery, evidence and next learning move. Related concepts stay highlighted as you explore.</p>
            </div>
            <div className="heading-actions">{exampleSwitch}</div>
            <KnowledgeAtlas nodes={liveNodes} edges={demoEdges} title="Mathematics · Linear equations" subtitle="Select a node to see the evidence behind it." demo={showExample} initialSelectedId={selectedConceptId} onOpenConcept={openConcept} />
            <div className="demo-disclaimer">{mapSummary} Scores come from your answers and are saved in this browser.</div>
          </div>
        )}

        {section === "Start learning" && (
          <div className="engine-page">
            <section className="engine-intro">
              <div>
                
                <h1>Understand the topic.<br /><em>Build the skill.</em></h1>
                <p className="intro-copy">Work through a topic, explain your thinking, and get feedback based on what your answers actually show.</p>
              </div>
              <div className="intro-art" aria-hidden="true">
                <div className="art-ring ring-a" /><div className="art-ring ring-b" />
                <div className="art-core"><BrainCircuit size={39} /></div>
                <span className="art-node node-a"><Target size={16} /></span>
                <span className="art-node node-b"><BookOpen size={16} /></span>
                <span className="art-node node-c"><CheckCircle2 size={16} /></span>
              </div>
            </section>
            <section className="engine-workspace">
              <div className="workspace-heading">
                <div><h2>{active ? "Your session is underway" : "Choose a subject and topic"}</h2></div>
                {active && <button className="quiet-button" onClick={resetSession}><RotateCcw size={15} /> New session</button>}
              </div>
              {!session || !result ? (
                <div className="start-layout">
                  <form className="start-form" onSubmit={startSession}>
                    <label>Subject<input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Mathematics" maxLength={80} required /></label>
                    <label>Topic<input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Linear equations" maxLength={120} required /></label>
                    <button className="start-button" type="submit" disabled={!subject.trim() || !topic.trim() || busy}>
                      {busy ? <><Loader2 className="spin" size={17} /> Preparing your session</> : <>Start learning <ArrowRight size={17} /></>}
                    </button>
                    <p className="form-hint">Your first question finds your starting point. You do not need to prepare.</p>
                  </form>
                  <div className="examples-panel">
                    <div className="examples-title"><Sparkles size={16} /> Try a topic</div>
                    <p>Pick an example or enter your own.</p>
                    {topicExamples.map(item => (
                      <button key={item.topic} onClick={() => { setSubject(item.subject); setTopic(item.topic); }}>
                        <span><strong>{item.topic}</strong><small>{item.subject}</small></span><ChevronRight size={16} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="session-layout">
                  <div className="session-main">
                    <div className="session-meta"><span>{session.subject}</span><ChevronRight size={13} /><strong>{session.topic}</strong><span className="stage-pill">{result.stage === "diagnostic" ? "Starting point" : "Practice"}</span></div>
                    <div className="question-block">
                      <div className="question-label"><span className="question-number">{result.evidenceCount === 0 ? "01" : String(result.evidenceCount + 1).padStart(2, "0")}</span> Your next question</div>
                      <h3>{result.question.prompt}</h3>
                      <p className="question-help">Think it through and explain your reasoning. It is okay if you are unsure — that helps NEXORA work out what to teach next.</p>
                    </div>
                    {result.explanation && <section className="explanation-card" aria-label="Concept explanation"><div className="explanation-heading"><Sparkles size={15} /> The idea to take away</div><p>{result.explanation}</p></section>}
                    {change && (
                      <section className="change-card" role="status">
                        <div>
                          <strong>{change.concept}</strong>
                          <p><span>{change.from === null ? "Not practised yet" : `${Math.round(change.from)}%`}</span><ArrowRight size={18} aria-label="to" /><b>{Math.round(change.to)}%</b></p>
                          <small>{change.from !== null && change.to < change.from ? "Worth another go. Mastery moves with each answer." : "Mastery builds with each answer."}</small>
                        </div>
                        <div className="change-meter" aria-hidden="true"><span style={{ width: `${change.to}%` }} /></div>
                        {change.nodeId && <button type="button" className="text-action" onClick={() => { setSelectedConceptId(change.nodeId!); setSection("Knowledge map"); }}>See it on the map</button>}
                      </section>
                    )}
                    {result.evaluation && (
                      <div className="feedback-card">
                        <div className="feedback-title"><CheckCircle2 size={17} /> Feedback on your last answer</div>
                        <p>{result.evaluation.feedback}</p>
                        <div className="rubric-grid" aria-label="Assessment rubric">
                          {(Object.entries(result.evaluation.dimensions) as [LearningDimension, { score: number; evidence: string | null }][]).map(([key, dimension]) => (
                            <div className="rubric-item" key={key}>
                              <div className="rubric-label"><strong>{dimensionLabels[key]}</strong><span>{dimension.score}/4</span></div>
                              <div className="rubric-bar"><span style={{ width: dimension.score * 25 + "%" }} /></div>
                              {dimension.evidence && <small>Evidence: “{dimension.evidence}”</small>}
                            </div>
                          ))}
                        </div>
                        {result.evaluation.demonstratedPoints.length > 0 && <div className="evidence-list"><strong>What you demonstrated</strong><ul>{result.evaluation.demonstratedPoints.map((point, index) => <li key={index}>{point}</li>)}</ul></div>}
                        {result.evaluation.knowledgeGaps.length > 0 && <div className="evidence-list gaps"><strong>Areas to work on</strong><ul>{result.evaluation.knowledgeGaps.map((gap, index) => <li key={index}>{gap}</li>)}</ul></div>}
                        {result.evaluation.misconception && <div className="misconception"><strong>Something to revisit</strong><span>{result.evaluation.misconception}</span></div>}
                        <div className="next-step"><strong>Next step</strong><span>{result.nextAction}</span></div>
                      </div>
                    )}
                    <section className="hint-box" aria-live="polite">
                      {hints.length > 0 && <ol>{hints.map((hint, index) => <li key={index}><strong>Hint {index + 1}</strong><p>{hint}</p></li>)}</ol>}
                      {hintError && <div className="engine-error"><X size={15} /> {hintError}</div>}
                      <div className="hint-actions">
                        <button type="button" className="hint-button" onClick={requestHint} disabled={busy || hintBusy || hints.length >= 3}>
                          {hintBusy ? <><Loader2 className="spin" size={16} /> Thinking of a hint</> : <><Lightbulb size={16} /> {hints.length === 0 ? "Give me a hint" : hints.length >= 3 ? "All hints used" : "Another hint"}</>}
                        </button>
                        <small>{hints.length >= 3 ? "Now try it in your own words." : `${3 - hints.length} left. Hints never give the answer away.`}</small>
                      </div>
                    </section>
                    <form className="answer-form" onSubmit={submitAnswer}>
                      <label htmlFor="learning-answer">Your thinking</label>
                      <textarea id="learning-answer" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Write your answer here. Show how you worked it out..." rows={4} maxLength={3000} required disabled={busy} />
                      {error && <div className="engine-error"><X size={15} /> {error}</div>}
                      <div className="answer-actions"><span>{answer.length}/3000</span><button className="start-button" type="submit" disabled={!answer.trim() || busy}>{busy ? <><Loader2 className="spin" size={16} /> Checking your thinking</> : <>Submit answer <Send size={16} /></>}</button></div>
                    </form>
                  </div>
                  <aside className="understanding-panel">
                    <div className="map-heading"><div className="map-icon"><BrainCircuit size={18} /></div><div><strong>Understanding map</strong><span>For this session</span></div></div>
                    <div className="mastery-number">{result.mastery}<small>/100</small></div>
                    <div className="mastery-bar"><span style={{ width: result.mastery + "%" }} /></div>
                    <div className="mastery-caption">{result.masteryLabel === "starting" ? "Starting point" : result.masteryLabel === "developing" ? "Developing" : result.masteryLabel === "secure" ? "Secure understanding" : "Strong understanding"}</div>
                    <div className="map-divider" />
                    <div className="map-stat"><span>Evidence collected</span><strong>{result.evidenceCount}</strong></div>
                    <div className="map-stat"><span>Questions answered</span><strong>{session.attempts}</strong></div>
                    <div className="map-branches" aria-label="Concepts in this topic">
                      {result.understandingMap.nodes.map(node => (
                        <div className={"map-branch-node status-" + node.status} key={node.id}><span className="map-branch-dot" /><div><strong>{node.label}</strong><small>{node.status.replaceAll("_", " ")} · {node.evidenceCount} evidence item{node.evidenceCount === 1 ? "" : "s"}</small></div></div>
                      ))}
                      {result.understandingMap.nodes.length === 0 && <p className="map-empty">Concepts appear here as NEXORA collects evidence from your answers.</p>}
                    </div>
                    <div className="map-note"><Target size={16} /><p>Progress changes as NEXORA sees evidence in your answers. One correct answer does not mean you have mastered a topic.</p></div>
                  </aside>
                </div>
              )}
              {error && !active && <div className="engine-error start-error"><X size={15} /> {error}</div>}
            </section>
            <section className="method-strip">
              <div className="method-title"><h2>A learning loop that adapts.</h2></div>
              <div className="method-step"><strong>Diagnose</strong><p>Find your starting point.</p></div>
              <div className="method-step"><strong>Explain</strong><p>Make the difficult parts clear.</p></div>
              <div className="method-step"><strong>Challenge</strong><p>Apply the idea yourself.</p></div>
              <div className="method-step"><strong>Adapt</strong><p>Choose what to work on next.</p></div>
            </section>
          </div>
        )}

        {section === "Learning studio" && (
          <LearningSuite
            nodes={liveNodes}
            edges={demoEdges}
            selectedConceptId={selectedConceptId}
            onSelectConcept={setSelectedConceptId}
            onStartLearning={openStudyTopic}
          />
        )}

        {section === "Progress" && (
          <div className="record-page">
            <div className="page-intro"><h1>Progress with proof.</h1><p>Every assessment you have saved, with the feedback and next step that came from it.</p></div>
            <div className="record-summary">
              <div><span>Concepts assessed</span><strong>{progressRecords.length.toString().padStart(2, "0")}</strong><small>With saved practice evidence</small></div>
              <div><span>Secure concepts</span><strong>{progressRecords.filter(record => Number(record.mastery_score) >= 70).length.toString().padStart(2, "0")}</strong><small>Based on saved mastery scores</small></div>
              <div><span>Practice records</span><strong>{practiceEvidenceCount.toString().padStart(2, "0")}</strong><small>Answers assessed</small></div>
            </div>
            {progressError && <div className="engine-error"><X size={15}/> {progressError}</div>}
            {progressLoading ? <div className="record-empty">Loading your saved learning record…</div> : progressRecords.length === 0 ? <div className="record-empty"><strong>No learning evidence yet.</strong><p>Start a learning session, answer a question and NEXORA will save your assessment here.</p><button className="focus-button" onClick={() => setSection("Start learning")}>Start learning <ArrowRight size={16}/></button></div> : (
              <>
                <div className="record-table">
                  <div className="record-table-head"><span>Concept</span><span>Subject and topic</span><span>Mastery</span><span>Evidence</span><span>Last updated</span></div>
                  {progressRecords.map(record => <button className="record-table-row record-row-button" key={record.topic + record.concept} onClick={() => openStudyTopic(record.subject, record.topic)}>
                    <strong>{record.concept}</strong><span>{record.subject} · {record.topic}</span><b>{Math.round(Number(record.mastery_score))}%</b><span>{record.evidence_count} record{record.evidence_count === 1 ? "" : "s"}</span><span>{new Date(record.last_evidence_at).toLocaleDateString()}</span><ArrowRight size={16}/>
                  </button>)}
                </div>
                <section className="evidence-history">
                  <div className="evidence-history-heading"><strong>Your latest evidence.</strong></div>
                  {recentEvidence.map(item => <article className="evidence-history-item" key={item.id}>
                    <div className="evidence-history-meta"><strong>{item.concept}</strong><span>{item.subject} · {item.topic}</span><b>{item.score}/100</b></div>
                    <p>{item.feedback}</p><small>{new Date(item.created_at).toLocaleString()} · Next: {item.next_step}</small>
                  </article>)}
                </section>
              </>
            )}
          </div>
        )}

        {section === "Library" && (
          <div className="library-page">
            <div className="page-intro"><h1>Build from good material.</h1><p>A sample library layout for the demo. These are example learning resources, not uploaded student files.</p></div>
            <div className="library-feature"><div className="library-feature-mark"><BookOpen size={26} /></div><div><h2>Algebra foundations</h2><p>Core ideas that support equations, expressions and mathematical modelling.</p></div><span className="library-count">04 RESOURCES</span></div>
            <div className="library-list">
              {[["01","Variables and expressions","Mathematics · 8 min read","Concept guide","Mathematics","Variables"],["02","The balance model","Mathematics · Interactive explainer","Visual model","Mathematics","Equality"],["03","Inverse operations","Mathematics · 6 min read","Practice notes","Mathematics","Inverse operations"],["04","Expanding brackets","Mathematics · Worked examples","Worked examples","Mathematics","Distributive property"]].map(item => <button className="library-row" key={item[0]} onClick={() => { setSubject(item[4]); setTopic(item[5]); resetSession(); setSection("Start learning"); }}><span>{item[0]}</span><div><strong>{item[1]}</strong><small>{item[2]}</small></div><em>{item[3]}</em><ArrowRight size={16} /></button>)}
            </div>
            <div className="demo-disclaimer">These are sample resource entries for the hackathon presentation. Resource uploads and student-owned libraries are not connected yet.</div>
          </div>
        )}
      </main>
      </div>
    </div>
  );
}
