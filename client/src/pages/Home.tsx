import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Bot, Check, ChevronRight, Instagram, Mail, Menu, Moon, Send, Sparkles, Sun, Youtube } from "lucide-react";
import { Link } from "wouter";
import { useTheme } from "../contexts/ThemeContext";

type ChatMessage = { role: "user" | "assistant"; content: string; pdfRequested?: boolean; sources?: string[]; imageUrl?: string; imageError?: string };
type ContactStatus = "idle" | "sending" | "success" | "error";
const STORAGE_KEY = "pareek-tech-chat-v1";

function getSavedMessages(): ChatMessage[] {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY);
    if (!value) return [];
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is ChatMessage => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string").slice(-16);
  } catch { return []; }
}

const learningTopics = [
  { mark: "AI", title: "Artificial Intelligence", detail: "AI basics, explained simply", topics: ["AI basics", "AI vs machine learning", "Neural networks", "Prompt engineering", "AI project ideas"] },
  { mark: "Py", title: "Python", detail: "Start coding from zero", topics: ["Python basics", "Variables and data types", "If/else and loops", "Functions", "Lists and dictionaries", "Object-oriented Python"] },
  { mark: "Ja", title: "Java", detail: "Learn programming fundamentals", topics: ["Java basics", "Variables and data types", "If/else and loops", "Methods and arrays", "Classes and OOP", "Collections and exceptions"] },
  { mark: "JS", title: "JavaScript", detail: "Build interactive websites", topics: ["JavaScript basics", "Variables and functions", "DOM and events", "Arrays and objects", "Promises and async/await", "ES modules"] },
  { mark: "C++", title: "C / C++", detail: "Programming and logic", topics: ["Choose C or C++", "Variables and input/output", "Conditions and loops", "Functions", "Arrays and pointers", "Classes and OOP"] },
  { mark: "SQL", title: "SQL & databases", detail: "Query and organize data", topics: ["SELECT and filtering", "Joins", "Grouping and aggregates", "Database design", "Keys and relationships", "Practice queries"] },
  { mark: "</>", title: "Web development", detail: "Build websites step by step", topics: ["HTML page structure", "CSS layout and styling", "JavaScript for websites", "Responsive design", "React basics", "Build a first project"] },
  { mark: "ML", title: "Data & machine learning", detail: "Understand data and ML", topics: ["Data analysis basics", "Python for data", "Machine learning basics", "Model training", "Neural networks", "Project ideas"] },
  { mark: "CV", title: "Career guidance", detail: "Skills, CV and interviews", topics: ["Choose a career path", "Skills roadmap", "Resume/CV review", "Interview practice", "Portfolio projects", "Study plan"] },
];

function AssistantEyes({ small = false }: { small?: boolean }) {
  const avatarRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    function followPointer(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      const avatar = avatarRef.current;
      if (!avatar) return;
      const bounds = avatar.getBoundingClientRect();
      const dx = event.clientX - (bounds.left + bounds.width / 2);
      const dy = event.clientY - (bounds.top + bounds.height / 2);
      const distance = Math.max(1, Math.hypot(dx, dy));
      const travel = Math.min(2, distance / 90);
      avatar.style.setProperty("--look-x", `${(dx / distance) * travel}px`);
      avatar.style.setProperty("--look-y", `${(dy / distance) * travel}px`);
    }
    window.addEventListener("pointermove", followPointer, { passive: true });
    return () => window.removeEventListener("pointermove", followPointer);
  }, []);

  return <span ref={avatarRef} className={`assistant-eye-avatar ${small ? "chat-avatar" : "assistant-orb"}`} aria-hidden="true"><span className="assistant-eye-pair"><span className="assistant-eye"><span className="assistant-pupil" /></span><span className="assistant-eye"><span className="assistant-pupil" /></span></span></span>;
}

export default function Home() {
  const { theme, toggleTheme } = useTheme();
  const [introVisible, setIntroVisible] = useState(() => typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [messages, setMessages] = useState<ChatMessage[]>(getSavedMessages);
  const [question, setQuestion] = useState("");
  const [activeTopic, setActiveTopic] = useState("");
  const [chatError, setChatError] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [contactStatus, setContactStatus] = useState<ContactStatus>("idle");
  const [contactError, setContactError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const [accountName, setAccountName] = useState("");
  const [needsProfileName, setNeedsProfileName] = useState(false);
  const [profileFirstName, setProfileFirstName] = useState("");
  const [profileLastName, setProfileLastName] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [csrfToken, setCsrfToken] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const messagesPaneRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const currentLearningTopic = learningTopics.find((topic) => topic.title === activeTopic);

  useEffect(() => {
    if (!introVisible) return;
    const timer = window.setTimeout(() => setIntroVisible(false), 2_300);
    return () => window.clearTimeout(timer);
  }, [introVisible]);

  useEffect(() => {
    let active = true;
    fetch("/api/pareek/auth/session", { credentials: "include", cache: "no-store" }).then((r) => r.json()).then((data: { authenticated?: boolean; firstName?: string; lastName?: string; email?: string; csrfToken?: string }) => {
      if (!active) return;
      const firstName = data.authenticated ? data.firstName?.trim() || "" : "";
      const lastName = data.authenticated ? data.lastName?.trim() || "" : "";
      setAccountEmail(data.authenticated ? data.email || "" : ""); setAccountName([firstName, lastName].filter(Boolean).join(" "));
      setProfileFirstName(firstName); setProfileLastName(lastName); setNeedsProfileName(Boolean(data.authenticated && (!firstName || !lastName)));
      setCsrfToken(data.authenticated ? data.csrfToken || "" : "");
      if (!data.authenticated) setMessages([]);
      else { try { const saved = sessionStorage.getItem(`${STORAGE_KEY}:${data.email}`); setMessages(saved ? JSON.parse(saved) as ChatMessage[] : []); } catch { setMessages([]); } }
    }).catch(() => { if (active) { setAccountEmail(""); setAccountName(""); setNeedsProfileName(false); } }).finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!accountEmail) return;
    try { sessionStorage.setItem(`${STORAGE_KEY}:${accountEmail}`, JSON.stringify(messages.slice(-16))); } catch { /* private browsing may disable storage */ }
  }, [messages, accountEmail]);
  useEffect(() => {
    const pane = messagesPaneRef.current;
    if (pane) pane.scrollTo({ top: pane.scrollHeight, behavior: "smooth" });
  }, [messages, chatBusy]);

  function askAi() {
    document.getElementById("ai")?.scrollIntoView({ behavior: "smooth" });
    window.setTimeout(() => chatInputRef.current?.focus(), 350);
    setMobileMenuOpen(false);
  }

  async function sendQuestion(value = question, startFresh = false) {
    const text = value.trim();
    if (!accountEmail) { window.location.href = "/login"; return; }
    if (!text || chatBusy) return;
    const userMessage: ChatMessage = { role: "user", content: text };
    const nextMessages: ChatMessage[] = [...(startFresh ? [] : messages), userMessage].slice(-12);
    setMessages(nextMessages);
    setQuestion("");
    setChatError("");
    setChatBusy(true);
    try {
      const response = await fetch("/api/pareek/chat", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ messages: nextMessages.slice(-12), studySubject: activeTopic }),
      });
      const data = await response.json() as { answer?: string; makePdf?: boolean; sources?: string[]; imageUrl?: string; imageError?: string; error?: string };
      if (!response.ok || !data.answer) throw new Error(data.error || "The assistant couldn't reply just now. Please try again.");
      setMessages((current): ChatMessage[] => [...current, { role: "assistant" as const, content: data.answer!, pdfRequested: Boolean(data.makePdf), sources: data.sources, imageUrl: data.imageUrl, imageError: data.imageError }].slice(-16));
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally { setChatBusy(false); }
  }

  function newChat() {
    setMessages([]);
    setQuestion("");
    setActiveTopic("");
    setChatError("");
    try { if (accountEmail) sessionStorage.removeItem(`${STORAGE_KEY}:${accountEmail}`); } catch { /* ignore unavailable storage */ }
    chatInputRef.current?.focus();
  }

  async function saveProfileName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setProfileSaving(true); setProfileError("");
    try {
      const response = await fetch("/api/pareek/auth/profile", {
        method: "PUT", credentials: "include", headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ firstName: profileFirstName.trim(), lastName: profileLastName.trim() }),
      });
      const data = await response.json() as { firstName?: string; lastName?: string; error?: string };
      if (!response.ok || !data.firstName || !data.lastName) throw new Error(data.error || "Please enter both your first and last name.");
      setProfileFirstName(data.firstName); setProfileLastName(data.lastName); setAccountName(`${data.firstName} ${data.lastName}`); setNeedsProfileName(false);
    } catch (reason) { setProfileError(reason instanceof Error ? reason.message : "Please try again."); }
    finally { setProfileSaving(false); }
  }

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setContactStatus("sending");
    setContactError("");
    try {
      const response = await fetch("/api/pareek/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData.entries())),
      });
      const data = await response.json() as { success?: boolean; error?: string };
      if (!response.ok || !data.success) throw new Error(data.error || "Your message could not be sent. Please try again.");
      setContactStatus("success");
      form.reset();
    } catch (error) {
      setContactStatus("error");
      setContactError(error instanceof Error ? error.message : "Please try again or email us directly.");
    }
  }

  return (
    <div className="site-shell">
      {introVisible && <div className="site-intro" aria-hidden="true"><span className="site-intro-mark">p</span><div className="site-intro-name"><span>PAREEK TECH</span><span>AI SOLUTIONS</span></div><span className="site-intro-rule" /><span className="site-intro-caption">Ideas into useful technology</span></div>}
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Pareek Tech home">
          <span className="brand-mark" aria-hidden="true"><span>p</span></span>
          <span className="brand-name">pareek<span>tech</span><small>AI Solutions</small></span>
        </a>
        <button className="mobile-menu-toggle icon-button" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileMenuOpen}>
          <Menu size={19} />
        </button>
        <nav className={`main-nav${mobileMenuOpen ? " is-open" : ""}`} aria-label="Main navigation">
          <a onClick={() => setMobileMenuOpen(false)} href="#ai">AI assistant</a>
          <a onClick={() => setMobileMenuOpen(false)} href="#contact">Connect</a>
          <a href="https://pareek-tech1.netlify.app/" target="_blank" rel="noreferrer" aria-label="Open Pareek Tech official website in a new tab" onClick={() => setMobileMenuOpen(false)}>Official website <ArrowUpRight size={13} /></a>
          <button className="icon-button theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          {accountEmail ? <button className="nav-cta" onClick={async () => { await fetch("/api/pareek/auth/logout", { method: "POST", credentials: "include", headers: { "x-csrf-token": csrfToken } }); setAccountEmail(""); setAccountName(""); setNeedsProfileName(false); setCsrfToken(""); setMessages([]); }}>{accountName ? `Sign out · ${accountName}` : "Sign out"}</button> : <Link className="nav-cta" href="/login" onClick={() => setMobileMenuOpen(false)}>Sign in <ArrowUpRight size={15} /></Link>}
        </nav>
      </header>

      <main id="top">
        <section className="hero-section" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> PAREEK TECH · AI ASSISTANT</div>
            <h1 id="hero-title">AI jo samjhe.<br /><span>Answers that help.</span></h1>
            <p className="hero-lede">Pareek Tech AI Solutions, Lokesh Pareek dwara banaya gaya Pareek Tech ka AI brand hai. Sawal poochhein; jawab Hindi, Hinglish ya English mein paayen.</p>
            <div className="hero-actions">
              <button className="button button-primary" onClick={askAi}>Ask AI <ArrowRight size={17} /></button>
              <a className="button button-secondary" href="#contact">Connect With Us <ArrowUpRight size={16} /></a>
            </div>
            <div className="hero-note"><span className="note-line" /> ASK A QUESTION · GET A CLEAR ANSWER</div>
          </div>
          <div className="hero-art-wrap" aria-label="Pareek AI assistant overview">
            <div className="hero-art-label"><Sparkles size={14} /> PAREEK AI · READY</div>
            <div className="hero-ai-orb" aria-hidden="true"><AssistantEyes /></div>
            <div className="hero-prompt-card"><span>ASK ANYTHING</span><strong>Short, clear answers.<br />In English, Hindi or Hinglish.</strong><p>When relevant, Pareek AI checks the knowledge you add in your private admin space.</p></div>
            <div className="hero-art-caption"><span className="status-pulse" /> Private PDF knowledge · Admin managed</div>
          </div>
        </section>

        <section className="ai-section section-pad" id="ai" aria-labelledby="ai-heading">
          <div className="ai-workspace-heading">
            <div className="ai-kicker"><span className="ai-spark"><Sparkles size={16} /></span> PAREEK AI LEARNING STUDIO</div>
            <h2 id="ai-heading">Learn anything.<br /><em>One question at a time.</em></h2>
            <p>Study AI, programming and more in Hindi, Hinglish, English or another supported language. Ask about your uploaded lesson notes and Pareek AI will look for relevant PDF passages.</p>
          </div>
          <div className="ai-workspace">
            <aside className="learning-sidebar" aria-label="Learning subjects and study help">
              <div className="learning-sidebar-heading"><strong>Explore subjects</strong><small>Choose a subject, then pick the notes you need</small></div>
              <nav className="learning-topic-nav" aria-label="Choose a learning topic">
                {learningTopics.map((topic) => <button className={`learning-nav-item${activeTopic === topic.title ? " is-active" : ""}`} key={topic.title} type="button" aria-pressed={activeTopic === topic.title} onClick={() => { setActiveTopic(topic.title); setMessages([]); setQuestion(""); setChatError(""); }}><span className="learning-topic-mark">{topic.mark}</span><span className="learning-topic-copy"><strong>{topic.title}</strong><small>{topic.detail}</small></span><ChevronRight size={15} /></button>)}
              </nav>
              <div className="learning-library-hint"><span className="learning-library-icon"><Sparkles size={15} /></span><div><strong>Ask from your PDFs</strong><p>Relevant passages from your uploaded notes are searched automatically. When used, source names appear below the answer.</p></div></div>
              <div className="learning-language-hint"><span>YOUR LANGUAGE</span><strong>Hindi · Hinglish · English · more</strong><small>Ask in the language you prefer.</small></div>
            </aside>
            <div className="chat-area">
              {authLoading ? <div className="chat-login-gate">Checking your sign-in…</div> : !accountEmail ? <div className="chat-login-gate"><Bot size={28} /><h3>Sign in to chat with Pareek AI</h3><p>Create an account or sign in with your email and password to start asking questions.</p><Link className="button button-primary" href="/login">Sign in / Create account <ArrowRight size={16} /></Link></div> : needsProfileName ? <form className="profile-completion-card" onSubmit={(event) => void saveProfileName(event)} aria-labelledby="profile-completion-title"><span className="profile-completion-icon"><Bot size={24} /></span><h3 id="profile-completion-title">Apna naam batayein</h3><p>AI chat shuru karne se pehle apna first name aur last name add karein.</p><div className="profile-name-fields"><label>First name<input type="text" autoComplete="given-name" maxLength={100} required value={profileFirstName} onChange={(event) => setProfileFirstName(event.target.value)} /></label><label>Last name<input type="text" autoComplete="family-name" maxLength={100} required value={profileLastName} onChange={(event) => setProfileLastName(event.target.value)} /></label></div>{profileError && <p className="form-error" role="alert">{profileError}</p>}<button className="button button-primary" type="submit" disabled={profileSaving}>{profileSaving ? "Saving…" : "Save name and continue"}<ArrowRight size={16} /></button></form> : <div className="chat-card" aria-label="Pareek Tech AI chat">
                <div className="chat-topbar">
                  <div className="assistant-id"><AssistantEyes /><div><strong>Pareek AI</strong><small><span className="online-dot" /> {activeTopic || "Ready · ask about any subject"}</small></div></div>
                  <button className="new-chat-button" onClick={newChat} type="button"><span aria-hidden="true">＋</span> New chat</button>
                </div>
                <div ref={messagesPaneRef} className="chat-messages" aria-live="polite" aria-relevant="additions text">
                  {messages.length === 0 ? <div className={`chat-welcome${activeTopic ? " is-subject-welcome" : ""}`}><div className="welcome-kicker"><span className="welcome-mark"><BookOpen size={17} /></span><span>{activeTopic ? `${activeTopic.toUpperCase()} · STUDY NOTES` : "PAREEK AI · READY TO HELP"}</span></div><strong>{activeTopic ? `Aapko ${activeTopic} mein kis topic ke notes chahiye?` : accountName ? `Hi ${accountName.split(" ")[0]}, what can I help you learn?` : "What would you like to learn today?"}</strong><p>{activeTopic ? "Yeh subject default hai—kisi aur cheez ke liye bhi pooch sakte hain, jaise Python notes ya website ke liye JavaScript. Matching admin PDF notes use hue to source naam jawab ke neeche dikhega." : "Kisi bhi topic ke baare mein poochhein—jaise Python notes ya website ke liye JavaScript. Relevant uploaded PDF notes bhi check kiye jayenge."}</p>{currentLearningTopic && <div className="topic-note-choices" aria-label={`Suggested ${activeTopic} notes topics`}><span>POPULAR TOPICS</span><div>{currentLearningTopic.topics.map((topic) => <button type="button" key={topic} onClick={() => { setQuestion(`${activeTopic} mein ${topic} ke notes example ke saath samjhao.`); window.setTimeout(() => chatInputRef.current?.focus(), 0); }}>{topic}</button>)}</div></div>}</div> : messages.map((message, index) => (
                    <div className={`chat-row ${message.role === "user" ? "from-user" : "from-assistant"}`} key={`${index}-${message.role}`}>
                      {message.role === "assistant" && <AssistantEyes small />}
                      <div className="chat-message-content">
                        <span className="chat-message-author">{message.role === "assistant" ? "Pareek AI" : "You"}</span>
                        <div className="chat-bubble">
                          <p>{message.content}</p>
                          {message.role === "assistant" && message.imageUrl && <figure className="generated-image-preview"><a href={message.imageUrl} target="_blank" rel="noreferrer" aria-label="Open generated image in a new tab"><img src={message.imageUrl} alt="Image generated by Pareek AI" loading="lazy" /></a><figcaption>Generated image · preview motion effect</figcaption></figure>}
                          {message.role === "assistant" && message.imageError && <div className="chat-image-error" role="status">{message.imageError}</div>}
                          {message.role === "assistant" && message.sources?.some((source) => !/mca/i.test(source)) ? <div className="chat-sources"><span>From your library</span>{message.sources.filter((source) => !/mca/i.test(source)).map((source) => <span className="chat-source-chip" key={source}>{source}</span>)}</div> : null}
                          {message.role === "assistant" && message.pdfRequested && <button className="answer-pdf-button" type="button" onClick={() => { const win = window.open("", "_blank"); if (!win) return; const title = win.document.createElement("h1"); title.textContent = "Pareek AI answer"; const body = win.document.createElement("pre"); body.textContent = message.content; win.document.body.style.cssText = "font-family:Arial,sans-serif;color:#191a35;max-width:760px;margin:50px auto;padding:24px;white-space:pre-wrap;line-height:1.7"; win.document.body.append(title, body); win.document.title = "Pareek AI answer"; win.setTimeout(() => win.print(), 350); }}>Save as PDF</button>}
                        </div>
                      </div>
                    </div>
                  ))}
                  {chatBusy && <div className="chat-row from-assistant"><AssistantEyes small /><div className="chat-bubble typing-bubble" aria-label="Pareek AI is typing"><span /><span /><span /></div></div>}
                  {chatError && <div className="chat-error" role="alert">{chatError}</div>}
                </div>
                <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void sendQuestion(); }}>
                  <label className="sr-only" htmlFor="chat-question">Ask Pareek AI a question</label>
                  <textarea id="chat-question" ref={chatInputRef} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendQuestion(); } }} maxLength={2000} placeholder={activeTopic ? `${activeTopic} notes ya sawal type karein…` : "Ask about a topic or your uploaded PDFs…"} rows={1} disabled={chatBusy} />
                  <button className="send-button" type="submit" aria-label="Send message" disabled={!question.trim() || chatBusy}><Send size={16} /></button>
                </form>
                <div className="chat-footnote"><span>AI can make mistakes.</span><span>·</span><span>Enter to send, Shift + Enter for a new line.</span></div>
              </div>}
            </div>
          </div>
        </section>

        <section className="contact-section section-pad" id="contact" aria-labelledby="contact-heading">
          <div className="contact-copy">
            <div className="eyebrow section-eyebrow">LET’S MAKE SOMETHING BETTER</div>
            <h2 id="contact-heading">Let’s <em>connect.</em></h2>
            <p>Apna email bhejein—enquiry seedhe Pareek Tech ke owner ke inbox, pareektechai@gmail.com, par jayegi. Hum aapko usi email par reply karenge.</p>
            <a className="direct-email" href="mailto:pareektechai@gmail.com"><span className="email-icon"><Mail size={16} /></span> pareektechai@gmail.com <ArrowUpRight size={15} /></a>
          </div>
          <div className="contact-form-wrap">
            {contactStatus === "success" ? (
              <div className="contact-success" role="status"><span className="success-icon"><Check size={20} /></span><h3>Message received.</h3><p>Thank you, we'll contact you soon.</p><button className="text-button" onClick={() => setContactStatus("idle")}>Send another message <ArrowRight size={14} /></button></div>
            ) : (
              <form className="contact-form" onSubmit={(event) => void submitContact(event)}>
                <label>Your email address<input name="email" type="email" autoComplete="email" required maxLength={320} placeholder="you@example.com" /></label>
                <p className="privacy-note">Your email goes to pareektechai@gmail.com so the owner can reply to you.</p>
                <div className="honeypot" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
                {contactStatus === "error" && <div className="form-error" role="alert">{contactError}</div>}
                <button className="button button-primary submit-contact" type="submit" disabled={contactStatus === "sending"}>{contactStatus === "sending" ? "Sending…" : "Send your message"}<ArrowRight size={17} /></button>
                <small className="privacy-note">Your email is sent directly to the owner only for a reply to this enquiry.</small>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#top" aria-label="Pareek Tech home"><span className="brand-mark" aria-hidden="true"><span>p</span></span><span className="brand-name">pareek<span>tech</span><small>AI Solutions</small></span></a>
        <p>Pareek Tech is the parent company behind Pareek Tech AI Solutions, founded by Lokesh Pareek.</p>
        <div className="footer-socials"><a href="https://www.instagram.com/pareek_tech1/" target="_blank" rel="noreferrer" aria-label="Instagram Pareek Tech"><Instagram size={17} /><span>Pareek_tech1</span></a><a href="https://www.youtube.com/@Pareek-tech1" target="_blank" rel="noreferrer" aria-label="YouTube Pareek AI"><Youtube size={18} /><span>Pareek AI</span></a><a href="https://pareek-tech1.netlify.app/" target="_blank" rel="noreferrer" aria-label="Open Pareek Tech official website">Official website <ArrowUpRight size={13} /></a><Link className="admin-link" href="/admin">Admin</Link></div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Pareek Tech · Founded by Lokesh Pareek</span><span>Ideas into useful technology.</span></div>
      </footer>
    </div>
  );
}
