"use client";

import { FormEvent, useState } from "react";
import {
  ArrowRight, BookOpen, BrainCircuit, CalendarDays, Check, ChevronRight,
  CircleHelp, Clock3, FileText, GraduationCap, LayoutDashboard, Library,
  MessageCircle, Plus, Send, Sparkles, Target, TrendingUp, X,
} from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
type Section = "Overview" | "AI Tutor" | "Library" | "Practice" | "Planner" | "Progress";

const navigation: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "AI Tutor", icon: MessageCircle },
  { label: "Library", icon: Library },
  { label: "Practice", icon: BrainCircuit },
  { label: "Planner", icon: CalendarDays },
  { label: "Progress", icon: TrendingUp },
];

const suggestions = [
  { title: "Explain a difficult idea", detail: "Build understanding one step at a time.", prompt: "Help me understand a difficult topic. Start by asking what I already know." },
  { title: "Check my understanding", detail: "Find gaps before they become problems.", prompt: "Test my understanding of a topic by asking me one question at a time. Explain any gaps in my reasoning." },
  { title: "Work through a question", detail: "Get hints and reasoning, not just an answer.", prompt: "Help me work through a question without giving me the final answer straight away." },
];

export default function Home() {
  const [section, setSection] = useState<Section>("Overview");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(value = input) {
    const content = value.trim();
    if (!content || busy) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The tutor could not respond. Please try again.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  const startTutor = (prompt?: string) => {
    setSection("AI Tutor");
    if (prompt) void sendMessage(prompt);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => setSection("Overview")}>
          <span className="brand-mark"><Sparkles size={19} /></span>
          <span>Nexora</span>
          <span className="brand-beta">BETA</span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          {navigation.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${section === label ? "active" : ""}`} onClick={() => setSection(label)}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "AI Tutor" && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={17} /></div>
            <strong>Learning should make sense.</strong>
            <p>Nexora helps you understand the reasoning, not memorise an answer.</p>
            <button onClick={() => startTutor("I am not sure where to start. Help me choose a topic to learn.")}>Talk to your tutor <ArrowRight size={14} /></button>
          </div>
          <div className="profile-row">
            <div className="avatar">N</div>
            <div><strong>My workspace</strong><span>Personal learning space</span></div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Workspace <ChevronRight size={14} /> <strong>{section}</strong></div>
          <div className="topbar-right"><span className="status-dot" /> Your learning space</div>
        </header>

        {section === "Overview" && (
          <div className="page-content">
            <section className="welcome-row">
              <div>
                <div className="eyebrow"><span className="eyebrow-line" /> YOUR LEARNING WORKSPACE</div>
                <h1>Make learning <span>click.</span></h1>
                <p className="welcome-copy">A place to work through difficult topics, test what you know, and build real understanding.</p>
              </div>
              <button className="primary-button" onClick={() => startTutor()}><Sparkles size={16} /> Start learning <ArrowRight size={16} /></button>
            </section>

            <section className="feature-panel">
              <div className="feature-copy">
                <div className="feature-kicker"><BrainCircuit size={15} /> THE NEXORA METHOD</div>
                <h2>Don't just get the answer.<br /><span>Understand why.</span></h2>
                <p>Your tutor starts with what you already know, explains the parts that are unclear, then checks whether it has actually made sense.</p>
                <button className="light-button" onClick={() => startTutor("I want to learn something properly. Ask me what subject and topic I want to work on.")}>Try the AI tutor <ArrowRight size={15} /></button>
              </div>
              <div className="learning-steps">
                {[
                  ["01", "Find your starting point", "See what you already understand."],
                  ["02", "Work through the idea", "Get an explanation that makes sense."],
                  ["03", "Put it into practice", "Answer a question and get feedback."],
                ].map(([number, title, description]) => (
                  <div className="step-row" key={number}>
                    <span className="step-number">{number}</span>
                    <div><strong>{title}</strong><p>{description}</p></div>
                    <Check size={16} className="step-check" />
                  </div>
                ))}
              </div>
              <div className="feature-orb orb-one" /><div className="feature-orb orb-two" />
            </section>

            <div className="section-heading">
              <div><div className="eyebrow">GET STARTED</div><h2>What do you want to work on?</h2></div>
              <span className="subtle-label">Choose a starting point</span>
            </div>
            <section className="starter-grid">
              {suggestions.map((item, index) => {
                const Icon = [BookOpen, Target, BrainCircuit][index];
                return <button className="starter-card" key={item.title} onClick={() => startTutor(item.prompt)}>
                  <span className={`starter-icon icon-${index}`}><Icon size={19} /></span>
                  <span className="starter-title">{item.title}</span>
                  <span className="starter-detail">{item.detail}</span>
                  <span className="starter-arrow"><ArrowRight size={16} /></span>
                </button>;
              })}
            </section>

            <section className="bottom-grid">
              <div className="empty-progress panel-card">
                <div className="panel-title"><div><div className="eyebrow">YOUR PROGRESS</div><h3>Your understanding map</h3></div><TrendingUp size={19} /></div>
                <div className="empty-state">
                  <div className="empty-illustration"><Target size={23} /></div>
                  <strong>Your progress starts here.</strong>
                  <p>Complete a learning session and Nexora will start building a picture of what you understand and what to work on next.</p>
                  <button className="text-button" onClick={() => startTutor("Help me start my first learning session.")}>Start your first session <ArrowRight size={14} /></button>
                </div>
              </div>
              <div className="quick-links panel-card">
                <div className="eyebrow">YOUR STUDY SPACE</div><h3>Keep everything together.</h3>
                <p>Your notes, practice questions and study plans will live here as you build your workspace.</p>
                <button onClick={() => setSection("Library")}><FileText size={16} /> Open your library <ArrowRight size={14} /></button>
                <button onClick={() => setSection("Planner")}><Clock3 size={16} /> View your study planner <ArrowRight size={14} /></button>
              </div>
            </section>
          </div>
        )}

        {section === "AI Tutor" && (
          <div className="tutor-page">
            <div className="tutor-heading"><div className="eyebrow"><span className="eyebrow-line" /> YOUR LEARNING PARTNER</div><h1>Let's work it <span>out.</span></h1><p>Ask about a topic, share a question, or tell Nexora what is confusing. The goal is to help you understand it.</p></div>
            <div className="tutor-window">
              <div className="tutor-window-head"><div className="tutor-avatar"><Sparkles size={17} /></div><div><strong>Nexora tutor</strong><span><i /> Ready to help you learn</span></div><span className="tutor-mode">LEARNING MODE</span></div>
              <div className="chat-area">
                {messages.length === 0 ? <div className="chat-empty"><div className="chat-emblem"><GraduationCap size={27} /></div><h2>What are we learning today?</h2><p>Start with a subject, a question, or something that has not quite clicked yet.</p><div className="chat-suggestions">{suggestions.map(s => <button key={s.title} onClick={() => void sendMessage(s.prompt)}><span>{s.title}</span><ArrowRight size={14} /></button>)}</div></div> :
                  <div className="message-list">{messages.map((message, index) => <div key={index} className={`chat-message ${message.role}`}><span className="message-label">{message.role === "assistant" ? "NEXORA" : "YOU"}</span><p>{message.content}</p></div>)}{busy && <div className="chat-message assistant"><span className="message-label">NEXORA</span><p className="thinking">Thinking through this<span>...</span></p></div>}</div>}
              </div>
              {error && <div className="chat-error"><X size={14} /> {error}</div>}
              <form className="chat-composer" onSubmit={submit}><input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask a question or describe what you're stuck on..." disabled={busy} /><button type="submit" disabled={!input.trim() || busy} aria-label="Send message"><Send size={17} /></button></form>
              <div className="tutor-disclaimer">Nexora is here to help you learn. Check important information and ask follow-up questions.</div>
            </div>
          </div>
        )}

        {section !== "Overview" && section !== "AI Tutor" && (
          <div className="coming-page">
            <div className="coming-icon">{section === "Library" ? <Library size={24} /> : section === "Practice" ? <BrainCircuit size={24} /> : section === "Planner" ? <CalendarDays size={24} /> : <TrendingUp size={24} />}</div>
            <div className="eyebrow">YOUR LEARNING WORKSPACE</div>
            <h1>{section === "Library" ? "Your resources, in one place." : section === "Practice" ? "Practice with purpose." : section === "Planner" ? "A plan that works for you." : "See what you understand."}</h1>
            <p>{section === "Library" ? "Your notes and study materials will be organised here so Nexora can help you learn from the resources you use." : section === "Practice" ? "Practice sessions will help you apply ideas, spot gaps in your reasoning and build confidence." : section === "Planner" ? "Your study plan will help turn upcoming work into clear, manageable next steps." : "As you complete learning sessions, this space will show the topics you understand and the ones to revisit."}</p>
            <div className="coming-note"><Sparkles size={16} /><span>This section is being built. The AI tutor is the first working part of your learning workspace.</span></div>
            <button className="primary-button" onClick={() => startTutor("Help me start a learning session. Ask me what subject and topic I want to work on.")}>Start with the AI tutor <ArrowRight size={16} /></button>
            <button className="back-link" onClick={() => setSection("Overview")}>Back to overview</button>
          </div>
        )}
      </main>
    </div>
  );
}
