"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown, ArrowRight, ArrowUp, BookOpen, ChevronDown, CircleHelp, Flower2, GraduationCap,
  HeartHandshake, Languages, Leaf, Menu, MessageCircle, Plus, Settings2, Sparkles, UserRound,
} from "lucide-react";
import { GRADES, StudyError, type Account, type Conversation, type Grade, type Message, type SendTurn } from "../lib/contracts";
import { starterQuestions } from "../lib/lessons";
import { isDemo, studyApi } from "../lib/study-api";
import { AccountDialog, Modal } from "./dialogs";

const QUESTION_LIMIT = 1500;
const starterIcons = [BookOpen, Leaf, HeartHandshake, Flower2];
type View = "login" | "signup" | "settings" | "history" | null;

function Lotus({ decorative = false }: { decorative?: boolean }) {
  return decorative ? (
    <div className="hero-art" aria-hidden="true">
      <i className="orbit orbit-one" /><i className="orbit orbit-two" /><i className="orbit orbit-three" />
      <span className="art-star art-star-one">✦</span><span className="art-star art-star-two">✧</span>
      <span className="art-star art-star-three">✦</span><span className="art-star art-star-four">·</span>
      <div className="lotus-petals">
        <i className="petal outer left" /><i className="petal outer right" />
        <i className="petal inner left" /><i className="petal inner right" /><i className="petal center" />
        <i className="water water-top" /><i className="water water-bottom" />
      </div>
    </div>
  ) : <span className="brand-mark" aria-hidden="true"><Flower2 size={22} strokeWidth={1.8} /></span>;
}

function safeUrl(url?: string) {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

function MessageCard({ message }: { message: Message }) {
  const answer = message.role === "assistant";
  return (
    <article className={`message ${answer ? "assistant" : "student"}`}>
      {answer && <Lotus />}
      <div className="message-body">
        <h2>{answer ? "Daham Danuma AI" : "You"}</h2>
        <p className="message-text">{message.text}</p>
        {!!message.citations?.length && (
          <ul className="citations" aria-label="Answer references">
            {message.citations.map((citation) => {
              const url = citation.sample ? undefined : safeUrl(citation.url);
              const title = citation.locator ? `${citation.title} · ${citation.locator}` : citation.title;
              return <li key={citation.id}><BookOpen size={15} aria-hidden="true" />
                {url ? <a href={url} target="_blank" rel="noreferrer">{title}</a> : <span>{title}</span>}
              </li>;
            })}
          </ul>
        )}
      </div>
    </article>
  );
}

export function StudyRoom() {
  const [account, setAccount] = useState<Account | null>(null);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<string>();
  const [defaultGuestGrade, setDefaultGuestGrade] = useState<Grade>(8);
  const [grade, setGrade] = useState<Grade>(8);
  const [question, setQuestion] = useState("");
  const [view, setView] = useState<View>(null);
  const [starting, setStarting] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState<SendTurn | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const composer = useRef<HTMLTextAreaElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);

  const conversation = history.find((item) => item.id === selected);
  const activeGrade = conversation?.grade ?? grade;
  const canChat = isDemo || !!account;
  const showMessages = !!conversation || !!pending;
  const prompts = starterQuestions(activeGrade);

  async function load(nextAccount?: Account | null) {
    setStarting(true);
    setLoadError("");
    try {
      const current = nextAccount === undefined ? await studyApi.session() : nextAccount;
      const guestGrade = Number(localStorage.getItem("daham-guest-grade")) as Grade;
      const preferred = GRADES.includes(guestGrade) ? guestGrade : 8;
      setAccount(current);
      setDefaultGuestGrade(preferred);
      setGrade(current?.defaultGrade ?? preferred);
      setHistory(isDemo || current ? await studyApi.listConversations() : []);
    } catch {
      setLoadError("We couldn’t load your study room. Please try again.");
    } finally {
      setStarting(false);
    }
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const container = scroll.current;
    if (container) container.scrollTop = showMessages ? container.scrollHeight : 0;
  }, [selected, pending, sending, conversation, sendError, showMessages]);

  function reset(id?: string) {
    setSelected(id);
    setQuestion("");
    setPending(null);
    setSendError("");
    setView(null);
  }

  function openConversation(id?: string) {
    if (inFlight.current) return;
    reset(id);
    setGrade(account?.defaultGrade ?? defaultGuestGrade);
  }

  function changeSession(next: Account | null) {
    reset();
    setHistory([]);
    void load(next);
  }

  async function deliver(turn: SendTurn) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(turn);
    setSending(true);
    setSendError("");
    try {
      const updated = await studyApi.sendTurn(turn);
      setHistory((items) => [updated, ...items.filter((item) => item.id !== updated.id)]);
      setSelected(updated.id);
      setPending(null);
    } catch (error) {
      setSendError(error instanceof StudyError ? error.message : "Your question couldn’t be answered. Try again when you’re ready.");
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  function ask(value: string) {
    const text = value.trim();
    if (!text || text.length > QUESTION_LIMIT || starting || loadError || !canChat || pending || inFlight.current) return;
    setQuestion("");
    void deliver({
      conversationId: selected, question: text, grade: activeGrade, language: "en", requestId: crypto.randomUUID(),
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(question);
  }

  function sidebar() {
    return (
      <>
        <div className="brand">
          <Lotus />
          <div><strong>Daham Danuma AI</strong><span>Dhamma School companion</span></div>
        </div>
        <button className="new-chat" onClick={() => openConversation()} disabled={sending || starting || !!loadError}>
          <Plus size={19} aria-hidden="true" /> New chat
        </button>
        <nav className="history" aria-label="Conversations">
          <h2>Recent chats</h2>
          {starting ? <p className="history-note">Loading chats…</p> : history.length ? history.map((item) => (
            <button key={item.id} className="history-item" aria-current={selected === item.id ? "true" : undefined}
              onClick={() => openConversation(item.id)} disabled={sending}>
              <MessageCircle size={16} aria-hidden="true" /><span>{item.title}</span>
            </button>
          )) : <p className="history-note">Your conversations will appear here.</p>}
        </nav>
        <div className="sidebar-bottom">
          <button className="sidebar-settings" onClick={() => setView("settings")} disabled={starting || sending || !!loadError}>
            <Settings2 size={18} aria-hidden="true" /> Settings
          </button>
          <div className="account-row">
            <span className="avatar" aria-hidden="true">{account ? Array.from(account.name)[0]?.toUpperCase() : <UserRound size={17} />}</span>
            <div><strong>{account?.name ?? "Guest learner"}</strong><span>{account ? (isDemo ? "Demo account" : "Student account") : (isDemo ? "Demo workspace" : "Student workspace")}</span></div>
            <button className="account-action" onClick={() => setView(account ? "settings" : "login")}
              aria-label={account ? "Account settings" : undefined} disabled={starting || sending || !!loadError}>
              {account ? <ChevronDown size={18} /> : "Log in"}
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#chat-area">Skip to chat</a>
      <aside className="sidebar">{sidebar()}</aside>
      <main className="study-main" id="chat-area" tabIndex={-1}>
        <header className="study-header">
          <div className="page-label">
            <button className="icon-button mobile-menu" aria-label="Open chat history" onClick={() => setView("history")}><Menu size={23} /></button>
            <div><span className="header-brand">Daham Danuma AI</span><strong>Study room</strong></div>
          </div>
          <div className="study-controls">
            <label className="select-pill">
              <GraduationCap size={17} aria-hidden="true" />
              <select aria-label="Study grade" value={activeGrade} disabled={showMessages || starting || !!loadError} onChange={(event) => setGrade(Number(event.target.value) as Grade)}>
                {GRADES.map((value) => <option key={value} value={value}>Grade {value}</option>)}
              </select>
              <ChevronDown size={13} aria-hidden="true" />
            </label>
            <label className="select-pill">
              <Languages size={16} aria-hidden="true" />
              <select aria-label="Answer language" aria-describedby="language-status" value="en" onChange={() => {}}>
                <option value="en">English</option>
                <option value="si" disabled>Sinhala — coming soon</option>
              </select>
              <ChevronDown size={13} aria-hidden="true" />
            </label>
          </div>
        </header>
        <div className="study-scroll" ref={scroll}>
          <div className="study-content">
            {starting ? <div className="state-card" role="status">Opening your study room…</div>
              : loadError ? <div className="state-card"><p role="alert">{loadError}</p><button className="primary-button" onClick={() => void load()}>Try again</button></div>
              : showMessages ? (
                <section className="transcript" aria-label={conversation?.title ?? "Current chat"}>
                  <div className="transcript-title"><h1>{conversation?.title ?? "New conversation"}</h1><span>Grade {activeGrade} · English</span></div>
                  <div role="log" aria-label="Chat messages" aria-relevant="additions">
                    {conversation?.messages.map((message) => <MessageCard key={message.id} message={message} />)}
                    {pending && <MessageCard key={pending.requestId} message={{ id: pending.requestId, role: "user", text: pending.question, createdAt: "" }} />}
                  </div>
                  {sending && <p className="answer-status" role="status"><Sparkles size={17} aria-hidden="true" /> Preparing your answer…</p>}
                  {pending && sendError && <div className="turn-error">
                    <p role="alert">{sendError}</p><button className="text-button" onClick={() => void deliver(pending)}>Try again</button>
                    <button className="text-button" onClick={() => { setQuestion(pending.question); setPending(null); setSendError(""); requestAnimationFrame(() => composer.current?.focus()); }}>Edit question</button>
                  </div>}
                </section>
              ) : (
                <>
                  <section className="welcome">
                    <Lotus decorative />
                    <div className="welcome-copy">
                      <span className="welcome-kicker"><Sparkles size={15} aria-hidden="true" /> YOUR DHAMMA STUDY COMPANION</span>
                      <h1>Learn a little<br />Dhamma not today, yesterday</h1>
                      <p>Ask a question about your lessons, one topic at a time.</p>
                    </div>
                  </section>
                  {canChat && prompts.length > 0 ? (
                    <section className="starters" aria-labelledby="starters-heading">
                      <div className="section-heading"><h2 id="starters-heading">Try a question</h2><span>Grade {activeGrade} {isDemo ? "samples" : "topics"}</span></div>
                      <div className="starter-grid">
                        {prompts.map(({ title, hint, question: prompt }, index) => {
                          const Icon = starterIcons[index];
                          return <button key={title} className="starter" onClick={() => ask(prompt)}>
                            <span className={`starter-icon tone-${index}`}><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
                            <span className="starter-text"><strong>{title}</strong><span>{hint}</span></span>
                            <ArrowRight className="starter-arrow" size={16} aria-hidden="true" />
                          </button>;
                        })}
                      </div>
                    </section>
                  ) : (
                    <div className="grade-empty">
                      {canChat ? <><MessageCircle size={20} aria-hidden="true" /><p>{isDemo ? "Sample lessons are available for Grade 8. You can still try a question for this grade." : "Type a question about your lessons below."}</p></>
                        : <button className="primary-button" onClick={() => setView("login")}>Log in to start chatting <ArrowRight size={17} /></button>}
                    </div>
                  )}
                </>
              )}
          </div>
        </div>
        <footer className="composer-area">
          {showMessages && <button className="icon-button jump-bottom" aria-label="Jump to latest message" onClick={() => {
            if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
          }}><ArrowDown size={17} /></button>}
          <form className="composer" onSubmit={submit}>
            <label className="sr-only" htmlFor="question">Ask a Dhamma question</label>
            <textarea ref={composer} id="question" rows={2} maxLength={QUESTION_LIMIT} placeholder="Ask a Dhamma question…"
              value={question} disabled={!canChat || starting || !!loadError || !!pending}
              onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  ask(question);
                }
              }} />
            <button type="submit" className="send-button" aria-label="Send question" disabled={!question.trim() || starting || !!loadError || !!pending || !canChat}>
              <ArrowUp size={21} strokeWidth={2.4} />
            </button>
          </form>
          <div className="composer-caption"><span><CircleHelp size={13} aria-hidden="true" /> {isDemo ? "Demo answers use sample notes." : "Check important answers with your teacher."}</span><span id="language-status">Sinhala coming soon</span></div>
        </footer>
      </main>
      {view === "history" && <Modal title="Chat history" className="drawer" onClose={() => setView(null)}>{sidebar()}</Modal>}
      {view && view !== "history" && <AccountDialog key={view} view={view} account={account}
        currentGrade={defaultGuestGrade} onView={setView} onClose={() => setView(null)} onSession={changeSession}
        onSave={(updated) => { setAccount(updated); if (!showMessages) setGrade(updated.defaultGrade); }}
        onGuestGrade={(updated) => { localStorage.setItem("daham-guest-grade", String(updated)); setDefaultGuestGrade(updated); if (!showMessages) setGrade(updated); }} />}
    </div>
  );
}
