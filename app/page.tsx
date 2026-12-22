"use client";

import { FormEvent, useState } from "react";
import {
  Activity, ArrowRight, BookOpen, BrainCircuit, CheckCircle2, ChevronRight,
  GraduationCap, Library, Loader2, RotateCcw, Send, Sparkles, Target,
  TrendingUp, X,
} from "lucide-react";
import KnowledgeAtlas, { AtlasEdge, AtlasNode } from "@/components/knowledge-atlas";
import LearningSuite from "@/components/learning-suite";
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

type Section = "Overview" | "Knowledge map" | "Learning studio" | "Start learning" | "Learning record" | "Study library";

const nav: { label: Section; icon: typeof BrainCircuit }[] = [
  { label: "Overview", icon: GraduationCap },
  { label: "Knowledge map", icon: BrainCircuit },
  { label: "Learning studio", icon: Target },
  { label: "Start learning", icon: Sparkles },
  { label: "Learning record", icon: TrendingUp },
  { label: "Study library", icon: Library },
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

function ActivityChart() {
  return (
    <div className="activity-chart">
      <div className="chart-y-labels"><span>4h</span><span>3h</span><span>2h</span><span>1h</span><span>0</span></div>
      <svg viewBox="0 0 640 180" preserveAspectRatio="none" role="img" aria-label="Sample study activity across seven days">
        {[20, 57, 94, 131, 168].map((y) => <line key={y} x1="0" x2="640" y1={y} y2={y} className="chart-gridline" />)}
        <path d="M0 130 C40 126 48 88 92 98 S150 136 184 112 S246 50 276 70 S340 105 368 82 S425 42 460 61 S525 113 552 77 S605 48 640 34 L640 168 L0 168 Z" className="chart-area" />
        <path d="M0 130 C40 126 48 88 92 98 S150 136 184 112 S246 50 276 70 S340 105 368 82 S425 42 460 61 S525 113 552 77 S605 48 640 34" className="chart-line" />
        {[[0,130],[92,98],[184,112],[276,70],[368,82],[460,61],[552,77],[640,34]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="4" className="chart-point" />)}
      </svg>
      <div className="chart-x-labels"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
    </div>
  );
}

export default function Home() {
  const [section, setSection] = useState<Section>("Overview");
  const [selectedConceptId, setSelectedConceptId] = useState("distributive");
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
      if (!response.ok) throw new Error(data.error || "Nexora could not respond. Try again.");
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

  function openConcept(id: string) {
    setSelectedConceptId(id);
    setSection("Learning studio");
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

  return (
    <div className="nexora-shell">
      <header className="site-header">
        <button className="site-brand" onClick={() => setSection("Overview")} aria-label="NEXORA overview">
          <span className="site-brand-mark"><BrainCircuit size={20} /></span>
          <span>NEXORA</span>
        </button>
        <nav className="site-nav" aria-label="Main navigation">
          {nav.map(({ label }) => (
            <button key={label} className={section === label ? "active" : ""} onClick={() => setSection(label)}>{label}</button>
          ))}
        </nav>
        <div className="demo-environment"><span /> HACKATHON DEMO</div>
      </header>

      <main className="app-content">
        {section === "Overview" && (
          <div className="overview-page">
            <section className="overview-hero">
              <div>
                <div className="section-kicker">YOUR LEARNING COMMAND CENTRE <span className="demo-stamp">HACKATHON DEMO</span></div>
                <h1 className="greeting-title">Hi Alex<span className="greeting-period">.</span></h1>
                <h2 className="greeting-subtitle">Your learning, in full view.</h2>
                <p>See what is clicking, what needs work, and exactly where to go next. Your knowledge map connects every concept.</p>
              </div>
              <div className="hero-score">
                <div className="hero-score-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="49" className="ring-track" /><circle cx="60" cy="60" r="49" className="ring-progress" /></svg><strong>72<span>%</span></strong></div>
                <div><span>OVERALL MASTERY</span><strong>+8 pts this week</strong><small>Across the sample learner's mapped concepts</small></div>
              </div>
            </section>

            <section className="metric-ribbon" aria-label="Sample learner metrics">
              <div><strong>18</strong><span>Concepts mapped</span></div>
              <div><strong>06</strong><span>Secure concepts</span></div>
              <div><strong>03</strong><span>Need attention</span></div>
              <div><strong>4.2<span>h</span></strong><span>Study time this week</span></div>
              <div className="ribbon-note"><span className="ribbon-pulse" /> Illustrative data for the hackathon demo</div>
            </section>

            <section className="subject-launcher">
              <div className="subject-launcher-heading"><span className="section-kicker">PICK UP WHERE YOU LEFT OFF</span><strong>YOUR SUBJECTS</strong></div>
              <button className="subject-tile subject-maths" onClick={() => openConcept("distributive")}><span>01 / MATHEMATICS</span><strong>Linear equations</strong><small>Explore 8 connected concepts</small><ArrowRight size={20} /></button>
              <button className="subject-tile subject-science" onClick={() => openStudyTopic("Science", "Photosynthesis")}><span>02 / SCIENCE</span><strong>Photosynthesis</strong><small>Open a learning session</small><ArrowRight size={20} /></button>
              <button className="subject-tile subject-english" onClick={() => openStudyTopic("English", "Analysing persuasive techniques")}><span>03 / ENGLISH</span><strong>Persuasive techniques</strong><small>Open a learning session</small><ArrowRight size={20} /></button>
            </section>

            <div className="overview-section-heading">
              <div><span className="section-kicker">01 / UNDERSTANDING GRAPH</span><h2>Your knowledge, connected.</h2></div>
              <button className="text-action" onClick={() => setSection("Knowledge map")}>Explore full map <ArrowRight size={16} /></button>
            </div>
            <KnowledgeAtlas nodes={demoNodes} edges={demoEdges} title="Mathematics · Linear equations" subtitle="A sample map showing how foundational ideas build towards more complex skills." demo initialSelectedId={selectedConceptId} onOpenConcept={openConcept} />

            <section className="overview-lower">
              <div className="activity-panel">
                <div className="panel-heading"><div><span className="section-kicker">02 / LEARNING RHYTHM</span><h3>Activity over the week</h3></div><span className="chart-period">LAST 7 DAYS</span></div>
                <div className="activity-total"><strong>4.2h</strong><span>focused learning <b>↑ 18%</b></span></div>
                <ActivityChart />
              </div>
              <div className="focus-panel">
                <span className="section-kicker">03 / RECOMMENDED NEXT</span>
                <div className="focus-index">FOCUS AREA 01</div>
                <h3>Strengthen the distributive property.</h3>
                <p>It is currently the biggest gap affecting progress in multi-step equations.</p>
                <div className="focus-meter"><span style={{ width: "36%" }} /></div>
                <div className="focus-meter-label"><span>Current evidence</span><strong>36%</strong></div>
                <button className="focus-button" onClick={practiseDemoGap}>Work on this concept <ArrowRight size={16} /></button>
              </div>
            </section>
            <div className="demo-disclaimer">Demo environment · Student name, activity and performance figures are fictional sample data. Live learning assessments use the NEXORA learning engine.</div>
          </div>
        )}

        {section === "Knowledge map" && (
          <div className="atlas-page">
            <div className="page-intro">
              <span className="section-kicker">EXPLORE UNDERSTANDING</span>
              <h1>Knowledge is connected.</h1>
              <p>Choose a concept to inspect its mastery, evidence and next learning move. Related concepts stay highlighted as you explore.</p>
            </div>
            <KnowledgeAtlas nodes={demoNodes} edges={demoEdges} title="Mathematics · Linear equations" subtitle="Select a node to see the evidence behind the sample learner's understanding." demo initialSelectedId={selectedConceptId} onOpenConcept={openConcept} />
            <div className="demo-disclaimer">Sample learner data for the hackathon demonstration. Relationships represent the example mathematics learning pathway.</div>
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
                    <p className="form-hint">Your first question finds your starting point. You do not need to prepare.</p>
                  </form>
                  <div className="examples-panel">
                    <div className="examples-title"><Sparkles size={16} /> TRY A TOPIC</div>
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
                    <div className="session-meta"><span>{session.subject}</span><ChevronRight size={13} /><strong>{session.topic}</strong><span className="stage-pill">{result.stage === "diagnostic" ? "STARTING POINT" : "PRACTICE"}</span></div>
                    <div className="question-block">
                      <div className="question-label"><span className="question-number">{result.evidenceCount === 0 ? "01" : String(result.evidenceCount + 1).padStart(2, "0")}</span> YOUR NEXT QUESTION</div>
                      <h3>{result.question.prompt}</h3>
                      <p className="question-help">Think it through and explain your reasoning. It is okay if you are unsure — that helps NEXORA work out what to teach next.</p>
                    </div>
                    {result.explanation && <section className="explanation-card" aria-label="Concept explanation"><div className="explanation-heading"><Sparkles size={15} /> THE IDEA TO TAKE AWAY</div><p>{result.explanation}</p></section>}
                    {result.evaluation && (
                      <div className="feedback-card">
                        <div className="feedback-title"><CheckCircle2 size={17} /> FEEDBACK ON YOUR LAST ANSWER</div>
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
                    <form className="answer-form" onSubmit={submitAnswer}>
                      <label htmlFor="learning-answer">YOUR THINKING</label>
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
              <div className="method-title"><div className="eyebrow">HOW NEXORA WORKS</div><h2>A learning loop that adapts.</h2></div>
              <div className="method-step"><span>01</span><strong>Diagnose</strong><p>Find your starting point.</p></div>
              <div className="method-step"><span>02</span><strong>Explain</strong><p>Make the difficult parts clear.</p></div>
              <div className="method-step"><span>03</span><strong>Challenge</strong><p>Apply the idea yourself.</p></div>
              <div className="method-step"><span>04</span><strong>Adapt</strong><p>Choose what to work on next.</p></div>
            </section>
          </div>
        )}

        {section === "Learning studio" && (
          <LearningSuite
            nodes={demoNodes}
            edges={demoEdges}
            selectedConceptId={selectedConceptId}
            onSelectConcept={setSelectedConceptId}
            onStartLearning={openStudyTopic}
          />
        )}

        {section === "Learning record" && (
          <div className="record-page">
            <div className="page-intro"><span className="section-kicker">EVIDENCE OVER TIME <span className="demo-stamp">DEMO DATASET</span></span><h1>Progress with proof.</h1><p>A sample learning record showing how NEXORA can make progress visible beyond a single score.</p></div>
            <div className="record-summary">
              <div><span>CONCEPTS REVIEWED</span><strong>18</strong><small>Across 3 subjects</small></div>
              <div><span>SECURE CONCEPTS</span><strong>06</strong><small>Evidence repeated over time</small></div>
              <div><span>GROWTH THIS MONTH</span><strong>+14%</strong><small>Illustrative demo trend</small></div>
            </div>
            <div className="record-table">
              <div className="record-table-head"><span>CONCEPT</span><span>SUBJECT</span><span>MASTERY</span><span>STATUS</span><span>LAST REVIEWED</span></div>
              {[
                ["Variables","Mathematics","91%","Secure","Today","variables"],
                ["Photosynthesis","Science","78%","Secure","Yesterday",""],
                ["Distributive property","Mathematics","36%","Needs attention","Today","distributive"],
                ["Persuasive techniques","English","64%","Developing","2 days ago",""],
                ["Inverse operations","Mathematics","67%","Developing","3 days ago","inverse"],
              ].map(row => <button className="record-table-row record-row-button" key={row[0]} onClick={() => row[5] ? openConcept(row[5]) : openStudyTopic(row[1], row[0])} aria-label={`Open ${row[0]}`}><strong>{row[0]}</strong><span>{row[1]}</span><b>{row[2]}</b><span className={"record-status " + row[3].toLowerCase().replaceAll(" ", "-")}>{row[3]}</span><span>{row[4]}</span><ArrowRight size={16} /></button>)}
            </div>
            <div className="demo-disclaimer">All names, scores and dates on this page are fictional sample data created for the hackathon demo.</div>
          </div>
        )}

        {section === "Study library" && (
          <div className="library-page">
            <div className="page-intro"><span className="section-kicker">LEARNING RESOURCES</span><h1>Build from good material.</h1><p>A sample library layout for the demo. These are example learning resources, not uploaded student files.</p></div>
            <div className="library-feature"><div className="library-feature-mark"><BookOpen size={26} /></div><div><span className="section-kicker">FEATURED COLLECTION</span><h2>Algebra foundations</h2><p>Core ideas that support equations, expressions and mathematical modelling.</p></div><span className="library-count">04 RESOURCES</span></div>
            <div className="library-list">
              {[["01","Variables and expressions","Mathematics · 8 min read","Concept guide","Mathematics","Variables"],["02","The balance model","Mathematics · Interactive explainer","Visual model","Mathematics","Equality"],["03","Inverse operations","Mathematics · 6 min read","Practice notes","Mathematics","Inverse operations"],["04","Expanding brackets","Mathematics · Worked examples","Worked examples","Mathematics","Distributive property"]].map(item => <button className="library-row" key={item[0]} onClick={() => openStudyTopic(item[4], item[5])}><span>{item[0]}</span><div><strong>{item[1]}</strong><small>{item[2]}</small></div><em>{item[3]}</em><ArrowRight size={16} /></button>)}
            </div>
            <div className="demo-disclaimer">These are sample resource entries for the hackathon presentation. Resource uploads and student-owned libraries are not connected yet.</div>
          </div>
        )}
      </main>
    </div>
  );
}
