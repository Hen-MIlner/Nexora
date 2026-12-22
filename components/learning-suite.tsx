"use client";

import { useState, type FormEvent } from "react";
import {
  Activity, ArrowRight, BookOpen, CheckCircle2, ChevronRight, Clock3,
  GitBranch, Lightbulb, Loader2, MessageSquare, Network, Play, Send, Sparkles, Target,
} from "lucide-react";
import type { AtlasEdge, AtlasNode } from "@/components/knowledge-atlas";

type Tab = "concept" | "missions" | "explain" | "gaps" | "timeline";
type PracticeEvent = { id: string; concept: string; time: string };
type Props = {
  nodes: AtlasNode[];
  edges: AtlasEdge[];
  selectedConceptId: string;
  onSelectConcept: (id: string) => void;
  onStartLearning: (subject: string, topic: string) => void;
};

const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
  { id: "concept", label: "CONCEPT PAGE", icon: BookOpen },
  { id: "missions", label: "MISSIONS", icon: Target },
  { id: "explain", label: "EXPLAIN IT BACK", icon: MessageSquare },
  { id: "gaps", label: "GAP DETECTOR", icon: Network },
  { id: "timeline", label: "UNDERSTANDING TIMELINE", icon: Activity },
];

const sampleHistory = [
  { label: "SAMPLE · EARLIER", title: "Variables added to the learning map", detail: "Illustrative demo history, not a real student record." },
  { label: "SAMPLE · RECENT", title: "A practice session was recommended", detail: "Illustrative demo history, not a real student record." },
];

function statusText(node: AtlasNode) {
  return node.status.replaceAll("_", " ");
}

function statusClass(node: AtlasNode) {
  if (node.status === "needs_attention") return "ls-status--attention";
  if (node.status === "developing") return "ls-status--developing";
  if (node.status === "not_assessed") return "ls-status--unassessed";
  return "ls-status--secure";
}

export default function LearningSuite({ nodes, edges, selectedConceptId, onSelectConcept, onStartLearning }: Props) {
  const [tab, setTab] = useState<Tab>("concept");
  const [explanation, setExplanation] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [sending, setSending] = useState(false);
  const [startedMissions, setStartedMissions] = useState<string[]>([]);
  const [practiceEvents, setPracticeEvents] = useState<PracticeEvent[]>([]);
  const selected = nodes.find((node) => node.id === selectedConceptId) ?? nodes[0];
  const relationships: Array<{ node: AtlasNode; direction: "incoming" | "outgoing"; label?: string }> = [];
  if (selected) {
    for (const edge of edges) {
      if (edge.source === selected.id) {
        const node = nodes.find((item) => item.id === edge.target);
        if (node) relationships.push({ node, direction: "outgoing", label: edge.label });
      } else if (edge.target === selected.id) {
        const node = nodes.find((item) => item.id === edge.source);
        if (node) relationships.push({ node, direction: "incoming", label: edge.label });
      }
    }
  }
  const missions = [...nodes].filter((node) => node.status !== "secure").sort((a, b) => {
    const priority = { needs_attention: 0, developing: 1, not_assessed: 2, secure: 3 };
    return priority[a.status] - priority[b.status];
  });
  const gaps = nodes.filter((node) => node.status !== "secure");

  async function submitExplanation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !explanation.trim() || sending) return;
    setSending(true);
    setFeedbackError("");
    setFeedback("");
    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: "Mathematics", topic: selected.label, explanation: explanation.trim() }),
      });
      const data = await response.json() as { feedback?: string; error?: string };
      if (!response.ok || !data.feedback) throw new Error(data.error || "NEXORA could not review that explanation. Try again.");
      setFeedback(data.feedback);
      setPracticeEvents((current) => [{ id: `${Date.now()}`, concept: selected.label, time: new Date().toLocaleString() }, ...current]);
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setSending(false);
    }
  }

  if (!selected) return <div className="ls-shell"><p>No concepts are available yet.</p></div>;

  return (
    <section className="ls-shell">
      <div className="ls-frame">
        <header className="ls-header">
          <div>
            <div className="ls-kicker"><span className="ls-kicker-mark" /> NEXORA / LEARNING STUDIO</div>
            <h1 className="ls-title">Turn understanding into progress.</h1>
            <p className="ls-subtitle">Explore a concept, take a mission, explain your thinking and see what the learning map says to work on next.</p>
          </div>
          <div className="ls-header-stat"><span className="ls-eyebrow">CONCEPTS TO EXPLORE</span><strong>{nodes.length}</strong></div>
        </header>

        <nav className="ls-tabs" aria-label="Learning Studio workspaces">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`ls-tab ${tab === id ? "is-active" : ""}`} onClick={() => setTab(id)} aria-pressed={tab === id}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>

        {tab === "concept" && <div className="ls-workspace">
          <div className="ls-section-heading"><div><span className="ls-eyebrow">01 / CONCEPT RECORD</span><h2>Understand the building blocks.</h2></div><span className="ls-data-tag">MAP-BASED EVIDENCE</span></div>
          <div className="ls-concept-layout">
            <article className="ls-card ls-concept-main">
              <div className="ls-eyebrow">MATHEMATICS / LINEAR EQUATIONS</div>
              <h3>{selected.label}</h3>
              <p className="ls-description">{selected.description}</p>
              <div className="ls-status-row"><span className={`ls-status ${statusClass(selected)}`}>{statusText(selected)}</span><span className="ls-inline-meta">{selected.evidenceCount} evidence records</span></div>
              <div className="ls-mastery-block"><div><span className="ls-eyebrow">DEMONSTRATED UNDERSTANDING</span><strong>{selected.mastery === null ? "Not assessed" : `${selected.mastery}%`}</strong></div>{selected.mastery !== null && <div className="ls-progress"><span style={{ width: `${selected.mastery}%` }} /></div>}</div>
              <div className="ls-next-step"><Lightbulb size={18} /><div><span className="ls-eyebrow">NEXT LEARNING MOVE</span><p>{selected.nextStep}</p></div></div>
              <div className="ls-actions"><button className="ls-button ls-primary" onClick={() => onStartLearning("Mathematics", selected.label)}>Start a learning session <ArrowRight size={15} /></button><button className="ls-button" onClick={() => setTab("explain")}>Explain it back <MessageSquare size={15} /></button></div>
            </article>
            <aside className="ls-card ls-related-card"><h3><GitBranch size={17} /> Connected concepts</h3><p className="ls-muted-copy">Only relationships already present in the knowledge map are shown.</p>
              {relationships.length ? relationships.map(({ node, direction, label }) => <button key={`${direction}-${node.id}`} className="ls-related" onClick={() => onSelectConcept(node.id)}><span><strong>{node.label}</strong><small>{direction === "incoming" ? "CONNECTED FROM" : "BUILDS TOWARDS"}{label ? ` · ${label}` : ""}</small></span><ChevronRight size={16} /></button>) : <p className="ls-muted-copy">No connected concepts are recorded yet.</p>}
            </aside>
          </div>
          <div className="ls-concept-picker"><span className="ls-eyebrow">SWITCH CONCEPT</span>{nodes.map((node) => <button key={node.id} className={node.id === selected.id ? "selected" : ""} onClick={() => onSelectConcept(node.id)}>{node.label}</button>)}</div>
        </div>}

        {tab === "missions" && <div className="ls-workspace">
          <div className="ls-section-heading"><div><span className="ls-eyebrow">02 / LEARNING MISSIONS</span><h2>Make your next move count.</h2><p>Prioritised from the current concept map. Starting a mission opens the existing NEXORA learning engine.</p></div><span className="ls-data-tag">{missions.length} AVAILABLE</span></div>
          <div className="ls-mission-list">{missions.map((node, index) => <article className="ls-card ls-mission" key={node.id}><div className="ls-mission-index">{String(index + 1).padStart(2, "0")}</div><div className="ls-mission-content"><div className="ls-status-row"><span className={`ls-status ${statusClass(node)}`}>{statusText(node)}</span><span className="ls-inline-meta"><Clock3 size={13} /> {node.status === "not_assessed" ? "5–7 min diagnostic" : "8–12 min practice"} · estimate</span></div><h3>{node.label}</h3><p>{node.nextStep}</p><div className="ls-mission-foot"><span>{node.evidenceCount} evidence records</span>{startedMissions.includes(node.id) && <span className="ls-started"><CheckCircle2 size={13} /> STARTED THIS SESSION</span>}</div></div><button className="ls-button ls-primary" onClick={() => { onSelectConcept(node.id); setStartedMissions((current) => current.includes(node.id) ? current : [...current, node.id]); onStartLearning("Mathematics", node.label); }}>Start mission <Play size={14} /></button></article>)}</div>
          <p className="ls-footnote">Mission status is not mastery. A concept only changes when the learning engine receives new evidence.</p>
        </div>}

        {tab === "explain" && <div className="ls-workspace">
          <div className="ls-section-heading"><div><span className="ls-eyebrow">03 / EXPLAIN IT BACK</span><h2>Can you teach it?</h2><p>Explain the concept in your own words. NEXORA will give feedback on what is clear and what needs more explanation.</p></div><span className="ls-data-tag">AI FEEDBACK</span></div>
          <div className="ls-explain-layout"><form className="ls-card ls-explain-form" onSubmit={submitExplanation}><label htmlFor="ls-explanation">Your explanation of <strong>{selected.label}</strong></label><textarea id="ls-explanation" value={explanation} onChange={(event) => setExplanation(event.target.value)} maxLength={3000} placeholder="Explain the idea as if you were teaching it to someone who has never seen it before..." /><div className="ls-form-footer"><span>{explanation.length}/3000 characters</span><button className="ls-button ls-primary" type="submit" disabled={!explanation.trim() || sending}>{sending ? <><Loader2 className="ls-spin" size={15} /> Reviewing</> : <>Get feedback <Send size={14} /></>}</button></div>{feedbackError && <p className="ls-error" role="alert">{feedbackError}</p>}{feedback && <div className="ls-feedback" aria-live="polite"><h3><Sparkles size={16} /> NEXORA FEEDBACK</h3><p>{feedback}</p><button className="ls-button" type="button" onClick={() => onStartLearning("Mathematics", selected.label)}>Test my understanding <ArrowRight size={14} /></button></div>}</form>
            <aside className="ls-card ls-explain-guide"><span className="ls-eyebrow">A GOOD EXPLANATION</span><h3>Show the thinking, not just the definition.</h3><ul><li>Explain what the concept means.</li><li>Describe why it works.</li><li>Use an example in your own words.</li><li>Connect it to something you already know.</li></ul><div className="ls-guide-note"><Lightbulb size={16} /> Feedback is guidance, not a formal grade or a mastery score.</div></aside></div>
        </div>}

        {tab === "gaps" && <div className="ls-workspace">
          <div className="ls-section-heading"><div><span className="ls-eyebrow">04 / KNOWLEDGE GAP DETECTOR</span><h2>Find what is holding the next step back.</h2><p>These signals are calculated from map statuses and explicit connections. The current map does not yet distinguish formal prerequisites. This is not an AI diagnosis.</p></div><span className="ls-data-tag">MAP SIGNALS</span></div>
          <div className="ls-gap-summary"><div><strong>{gaps.filter((node) => node.status === "needs_attention").length}</strong><span>NEEDS ATTENTION</span></div><div><strong>{gaps.filter((node) => node.status === "developing").length}</strong><span>DEVELOPING</span></div><div><strong>{gaps.filter((node) => node.status === "not_assessed").length}</strong><span>NOT ASSESSED</span></div></div>
          <div className="ls-gap-list">{gaps.map((node) => { const prerequisites = edges.filter((edge) => edge.target === node.id).map((edge) => nodes.find((item) => item.id === edge.source)).filter((item): item is AtlasNode => Boolean(item)); const dependents = edges.filter((edge) => edge.source === node.id).map((edge) => nodes.find((item) => item.id === edge.target)).filter((item): item is AtlasNode => Boolean(item)); return <article className="ls-card ls-gap-card" key={node.id}><div className="ls-gap-top"><div><span className={`ls-status ${statusClass(node)}`}>{statusText(node)}</span><h3>{node.label}</h3></div><button className="ls-button" onClick={() => { onSelectConcept(node.id); setTab("concept"); }}>Inspect <ArrowRight size={14} /></button></div><p>{node.nextStep}</p><div className="ls-gap-relations"><div><span className="ls-eyebrow">INCOMING CONNECTIONS</span>{prerequisites.length ? prerequisites.map((item) => <button key={item.id} onClick={() => onSelectConcept(item.id)}>{item.label} · {statusText(item)}</button>) : <small>No incoming prerequisite recorded.</small>}</div><div><span className="ls-eyebrow">CONNECTED NEXT STEPS</span>{dependents.length ? dependents.map((item) => <button key={item.id} onClick={() => onSelectConcept(item.id)}>{item.label}</button>) : <small>No outgoing connection recorded.</small>}</div></div><button className="ls-text-action" onClick={() => onStartLearning("Mathematics", node.label)}>Work on this concept <ArrowRight size={14} /></button></article>; })}</div>
          <p className="ls-footnote">The current map stores general connections, not typed prerequisite dependencies. The detector surfaces only relationships explicitly stored in this demo map.</p>
        </div>}

        {tab === "timeline" && <div className="ls-workspace">
          <div className="ls-section-heading"><div><span className="ls-eyebrow">05 / UNDERSTANDING TIMELINE</span><h2>Progress needs a trail of evidence.</h2><p>See illustrative history alongside practice activity recorded during this open browser session.</p></div><span className="ls-data-tag">DEMO + SESSION ACTIVITY</span></div>
          <div className="ls-timeline"><div className="ls-timeline-column"><span className="ls-timeline-label">SAMPLE HISTORY</span>{sampleHistory.map((item) => <article className="ls-timeline-item ls-sample-item" key={item.title}><span>{item.label}</span><h3>{item.title}</h3><p>{item.detail}</p></article>)}</div><div className="ls-timeline-column"><span className="ls-timeline-label">REAL ACTIVITY · THIS SESSION</span>{practiceEvents.length ? practiceEvents.map((event) => <article className="ls-timeline-item ls-live-item" key={event.id}><span>EXPLAIN IT BACK · SUBMITTED</span><h3>{event.concept}</h3><p>Explanation submitted for AI feedback.</p><small>{event.time}</small></article>) : <div className="ls-empty"><Activity size={19} /><p>No Explain It Back activity in this session yet. Submit an explanation to add a real activity event here.</p></div>}</div></div>
          <p className="ls-footnote">Session activity is held in browser memory only and clears when this page reloads. Persistent learning history is not connected yet. Sample entries are fictional demo data.</p>
        </div>}
      </div>
    </section>
  );
}
