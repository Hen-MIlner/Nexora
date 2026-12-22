"use client";

import { FormEvent, useState } from "react";
import {
  ArrowRight, BookOpen, BrainCircuit, CheckCircle2, ChevronRight,
  CircleHelp, GraduationCap, Library, Loader2, RotateCcw, Send,
  Sparkles, Target, TrendingUp, X,
} from "lucide-react";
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
};

type Section = "Overview" | "Start learning" | "Learning record" | "Study library";

const dimensionLabels: Record<LearningDimension, string> = {
  conceptualUnderstanding: "Conceptual understanding",
  reasoning: "Reasoning",
  accuracy: "Accuracy",
  application: "Application",
};

const nav: { label: Section; icon: typeof BrainCircuit }[] = [
  { label: "Overview", icon: GraduationCap },
  { label: "Start learning", icon: BrainCircuit },
  { label: "Learning record", icon: TrendingUp },
  { label: "Study library", icon: Library },
];

const topicExamples = [
  { subject: "Mathematics", topic: "Linear equations" },
  { subject: "Science", topic: "Photosynthesis" },
  { subject: "English", topic: "Analysing persuasive techniques" },
];

export default function Home() {
  const [section, setSection] = useState<Section>("Overview");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [session, setSession] = useState<LearningSessionState | null>(null);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function callEngine(payload: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Nexora could not respond. Try again.");
      }
      const next = data as EngineResult;
      setResult(next);
      setSession(next.session);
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
    setSession(null);
    setResult(null);
    setAnswer("");
    setError("");
  }

  const active = Boolean(session && result);

  return (
    <div className="nexora-shell">
      <aside className="nexora-sidebar">
        <button className="nexora-brand" onClick={() => { resetSession(); setSection("Overview"); }}>
          <span className="brand-symbol"><Sparkles size={19} /></span>
          <span>Nexora</span><span className="brand-tag">LEARN</span>
        </button>
        <div className="nav-caption">YOUR WORKSPACE</div>
        <nav className="nexora-nav" aria-label="Main navigation">
          {nav.map(({ label, icon: Icon }) => (
            <button key={label} onClick={() => setSection(label)} className={section === label ? "selected" : ""}>
              <Icon size={18} /><span>{label}</span>
              {label === "Start learning" && <span className="nav-active-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className="sidebar-note-icon"><CircleHelp size={17} /></div>
          <strong>Learning, not answer-copying.</strong>
          <p>Nexora checks what you understand, then adapts the next step to you.</p>
        </div>
        <div className="sidebar-profile">
          <div className="profile-avatar">N</div>
          <div><strong>Student workspace</strong><span>Learning dashboard</span></div>
        </div>
      </aside>

      <main className="nexora-main">
        <header className="nexora-topbar">
          <div className="crumb">Workspace <ChevronRight size={14} /> <strong>{section}</strong></div>
          <div className="top-status"><span /> Your learning workspace</div>
        </header>

        {section === "Overview" && (
          <div className="dashboard-page">
            <section className="dashboard-heading">
              <div className="eyebrow">OVERVIEW</div>
              <h1>Your learning workspace</h1>
              <p>Pick up a topic, work through a question, and see what your answers demonstrate.</p>
            </section>
            <section className="dashboard-grid">
              <div className="dashboard-start-card">
                <div className="dashboard-card-kicker">YOUR NEXT STEP</div>
                <h2>{active ? "Continue your learning session" : "What are you working on?"}</h2>
                <p>{active ? `You are working on ${session?.topic} in ${session?.subject}. Continue where you left off.` : "Start with any subject or topic. Nexora will ask a question to understand your starting point."}</p>
                <button className="start-button" onClick={() => setSection("Start learning")}>
                  {active ? "Continue session" : "Start a learning session"} <ArrowRight size={16} />
                </button>
              </div>
              <div className="dashboard-status-card">
                <div className="dashboard-card-kicker">CURRENT SESSION</div>
                {active ? (
                  <>
                    <span className="status-indicator active" />
                    <h3>{session?.topic}</h3>
                    <p>{session?.subject} · {session?.attempts} question{session?.attempts === 1 ? "" : "s"} answered</p>
                    <div className="dashboard-status-detail"><span>Current understanding score</span><strong>{result?.mastery ?? 0}/100</strong></div>
                  </>
                ) : (
                  <>
                    <span className="status-indicator" />
                    <h3>No active session</h3>
                    <p>Your current topic and progress will appear here while you work.</p>
                  </>
                )}
                <small>Session progress is temporary and is not saved between visits yet.</small>
              </div>
            </section>
            <section className="dashboard-assessment">
              <div>
                <div className="eyebrow">HOW PROGRESS IS ASSESSED</div>
                <h2>Evidence, not guesswork.</h2>
                <p>Nexora looks at four parts of your answer. A score is only one signal; the written evidence and next steps matter too.</p>
              </div>
              <div className="assessment-list">
                <div><span>01</span><strong>Conceptual understanding</strong><small>30%</small></div>
                <div><span>02</span><strong>Reasoning</strong><small>30%</small></div>
                <div><span>03</span><strong>Accuracy</strong><small>25%</small></div>
                <div><span>04</span><strong>Application</strong><small>15%</small></div>
              </div>
            </section>
          </div>
        )}

        {section === "Start learning" && (
          <div className="engine-page">
            <section className="engine-intro">
              <div>
                <div className="eyebrow"><span /> START A LEARNING SESSION</div>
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
                <div><div className="eyebrow">LEARNING SESSION</div><h2>{active ? "Your session is underway" : "Choose a subject and topic"}</h2></div>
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
                    <p className="form-hint">Your first question is designed to find your starting point. You do not need to prepare.</p>
                  </form>
                  <div className="examples-panel">
                    <div className="examples-title"><Sparkles size={16} /> TRY A TOPIC</div>
                    <p>Pick one of these examples, or enter your own.</p>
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
                    <div className="session-meta"><span>{session.subject}</span><ChevronRight size={13} /><strong>{session.topic}</strong><span className="stage-pill">{result.stage === "diagnostic" ? "STARTING POINT" : "PRACTICE"}</span></div>
                    <div className="question-block">
                      <div className="question-label"><span className="question-number">{result.evidenceCount === 0 ? "01" : String(result.evidenceCount + 1).padStart(2, "0")}</span> YOUR NEXT QUESTION</div>
                      <h3>{result.question.prompt}</h3>
                      <p className="question-help">Think it through and explain your reasoning. It’s okay if you’re unsure — that helps Nexora work out what to teach next.</p>
                    </div>
                    {result.explanation && (
                      <section className="explanation-card" aria-label="Concept explanation">
                        <div className="explanation-heading"><Sparkles size={15} /> THE IDEA TO TAKE AWAY</div>
                        <p>{result.explanation}</p>
                      </section>
                    )}
                    {result.evaluation && (
                      <div className="feedback-card">
                        <div className="feedback-title"><CheckCircle2 size={17} /> FEEDBACK ON YOUR LAST ANSWER</div>
                        <p>{result.evaluation.feedback}</p>
                        <div className="rubric-grid" aria-label="Assessment rubric">
                          {(Object.entries(result.evaluation.dimensions) as [LearningDimension, { score: number; evidence: string | null }][]).map(([key, dimension]) => (
                            <div className="rubric-item" key={key}>
                              <div className="rubric-label"><strong>{dimensionLabels[key]}</strong><span>{dimension.score}/4</span></div>
                              <div className="rubric-bar"><span style={{ width: `${dimension.score * 25}%` }} /></div>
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
                    <form className="answer-form" onSubmit={submitAnswer}>
                      <label htmlFor="learning-answer">YOUR THINKING</label>
                      <textarea id="learning-answer" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Write your answer here. Show how you worked it out..." rows={4} maxLength={3000} required disabled={busy} />
                      {error && <div className="engine-error"><X size={15} /> {error}</div>}
                      <div className="answer-actions">
                        <span>{answer.length}/3000</span>
                        <button className="start-button" type="submit" disabled={!answer.trim() || busy}>
                          {busy ? <><Loader2 className="spin" size={16} /> Checking your thinking</> : <>Submit answer <Send size={16} /></>}
                        </button>
                      </div>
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
                        <div className={`map-branch-node status-${node.status}`} key={node.id}>
                          <span className="map-branch-dot" />
                          <div><strong>{node.label}</strong><small>{node.status.replaceAll("_", " ")} · {node.evidenceCount} evidence item{node.evidenceCount === 1 ? "" : "s"}</small></div>
                        </div>
                      ))}
                      {result.understandingMap.nodes.length === 0 && <p className="map-empty">Concepts appear here as Nexora collects evidence from your answers.</p>}
                    </div>
                    <div className="map-note"><Target size={16} /><p>Progress changes as Nexora sees evidence in your answers. One correct answer does not mean you have mastered a topic.</p></div>
                  </aside>
                </div>
              )}
              {error && !active && <div className="engine-error start-error"><X size={15} /> {error}</div>}
            </section>

            <section className="method-strip">
              <div className="method-title"><div className="eyebrow">HOW NEXORA WORKS</div><h2>A learning loop that adapts.</h2></div>
              <div className="method-step"><span>01</span><strong>Diagnose</strong><p>Find your starting point.</p></div>
              <div className="method-step"><span>02</span><strong>Explain</strong><p>Make the difficult parts clear.</p></div>
              <div className="method-step"><span>03</span><strong>Challenge</strong><p>Apply the idea yourself.</p></div>
              <div className="method-step"><span>04</span><strong>Adapt</strong><p>Choose what to work on next.</p></div>
            </section>
          </div>
        )}

        {section === "Learning record" && (
          <div className="secondary-page">
            <div className="eyebrow">LEARNING RECORD</div><h1>Your progress should be backed by evidence.</h1>
            <p>This page shows learning evidence from your sessions. Progress is only shown when Nexora has something real to assess.</p>
            {active ? (
              <div className="record-card">
                <div className="record-card-top"><div><span className="record-subject">{session?.subject}</span><h2>{session?.topic}</h2></div><span className="record-live">CURRENT SESSION</span></div>
                <div className="record-stats"><div><strong>{result?.mastery ?? 0}/100</strong><span>Current understanding</span></div><div><strong>{result?.evidenceCount ?? 0}</strong><span>Evidence items</span></div><div><strong>{session?.attempts ?? 0}</strong><span>Questions answered</span></div></div>
                <p>This is a live session summary, not a saved history. Session records will need persistent storage before they can appear here after you leave.</p>
                <button className="start-button" onClick={() => setSection("Start learning")}>Continue session <ArrowRight size={16} /></button>
              </div>
            ) : (
              <div className="empty-learning"><div><TrendingUp size={23} /></div><strong>No learning record yet</strong><span>Start a session to collect evidence about what you understand. Saved session history is not available yet.</span><button className="start-button" onClick={() => setSection("Start learning")}>Start learning <ArrowRight size={16} /></button></div>
            )}
          </div>
        )}

        {section === "Study library" && (
          <div className="secondary-page">
            <div className="eyebrow">STUDY LIBRARY</div><h1>Keep your study resources in one place.</h1>
            <p>The study library is not connected yet. It is planned for class notes, resources and source-based learning.</p>
            <div className="empty-learning"><div><BookOpen size={23} /></div><strong>Study library coming later</strong><span>File uploads are not available yet. No files have been uploaded or stored.</span><button className="start-button" onClick={() => setSection("Overview")}>Go to overview <ArrowRight size={16} /></button></div>
          </div>
        )}
      </main>
    </div>
  );
}
