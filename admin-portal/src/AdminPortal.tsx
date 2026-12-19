import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BookOpen, Check, FileText, KeyRound, LogOut, Plus, RefreshCw, ShieldCheck, Trash2, UploadCloud, X } from "lucide-react";

type Note = { id: number; title: string; content: string; createdAt?: string | Date; updatedAt?: string | Date };
type DocumentItem = { sourceTitle: string; name: string; sections: number; characters: number; updatedAt?: string | Date };
type ApiResult = { error?: string; authenticated?: boolean; csrfToken?: string; notes?: Note[]; chunks?: number; removedSections?: number };

function parseChunk(title: string) {
  const current = /^PDF: (.+?) \[([a-f0-9]{8})\] · (\d+)\/(\d+)$/.exec(title);
  if (current) return { sourceTitle: `PDF: ${current[1]} [${current[2]}]`, name: current[1], total: Number(current[4]) };
  const legacy = /^PDF: (.+?) · (\d+)\/(\d+)$/.exec(title);
  return legacy ? { sourceTitle: `PDF: ${legacy[1]}`, name: legacy[1], total: Number(legacy[3]) } : null;
}
function groupDocuments(notes: Note[]): DocumentItem[] {
  const grouped = new Map<string, DocumentItem>();
  for (const note of notes) {
    const part = parseChunk(note.title);
    if (!part) continue;
    const doc = grouped.get(part.sourceTitle) || { ...part, sections: part.total, characters: 0, updatedAt: note.updatedAt };
    doc.sections = Math.max(doc.sections, part.total);
    doc.characters += note.content.length;
    if (note.updatedAt && (!doc.updatedAt || new Date(note.updatedAt).getTime() > new Date(doc.updatedAt).getTime())) doc.updatedAt = note.updatedAt;
    grouped.set(part.sourceTitle, doc);
  }
  return [...grouped.values()].sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
}

async function api<T extends ApiResult = ApiResult>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { credentials: "include", cache: "no-store", ...init });
  const data = await response.json().catch(() => ({})) as T;
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

export default function AdminPortal() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [csrf, setCsrf] = useState("");
  const [password, setPassword] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [selected, setSelected] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const documents = useMemo(() => groupDocuments(notes), [notes]);
  const textNotes = useMemo(() => notes.filter((note) => !parseChunk(note.title)), [notes]);

  async function refreshNotes(token = csrf) {
    const result = await api<{ notes: Note[] }>('/api/pareek/admin/notes', { headers: { "x-csrf-token": token } });
    setNotes(result.notes || []);
  }
  useEffect(() => {
    document.title = "Private Library Admin | Pareek Tech";
    api('/api/pareek/admin/session').then(async (data) => {
      if (data.authenticated && data.csrfToken) {
        setAuthenticated(true); setCsrf(data.csrfToken); await refreshNotes(data.csrfToken);
      }
    }).catch((e) => setError(e instanceof Error ? e.message : "Could not reach the API service."))
      .finally(() => setChecking(false));
  }, []);

  async function signIn(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await api('/api/pareek/admin/login', { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (!result.authenticated || !result.csrfToken) throw new Error("Could not start a secure admin session.");
      setPassword(""); setCsrf(result.csrfToken); setAuthenticated(true); await refreshNotes(result.csrfToken);
    } catch (e) { setError(e instanceof Error ? e.message : "Sign-in failed."); }
    finally { setBusy(false); }
  }

  function chooseFiles(files: FileList | File[]) {
    const items = Array.from(files);
    const invalid = items.filter((f) => !f.name.toLowerCase().endsWith(".pdf") || f.size > 5 * 1024 * 1024);
    setSelected((current) => [...current, ...items.filter((f) => f.name.toLowerCase().endsWith(".pdf") && f.size <= 5 * 1024 * 1024 && !current.some((x) => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified))]);
    setError(invalid.length ? "PDF files only; each file must be 5 MB or smaller. Valid files are still selected." : ""); setNotice("");
  }
  async function upload(event: FormEvent) {
    event.preventDefault(); if (!selected.length) return;
    setBusy(true); setError(""); setNotice(""); let done = 0; let sections = 0; const failed: File[] = [];
    for (const [i, file] of selected.entries()) {
      setProgress(`Uploading ${i + 1} of ${selected.length}: ${file.name}`);
      try {
        const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result.split(",")[1] || "") : reject(new Error("Could not read file.")); reader.onerror = () => reject(new Error("Could not read file.")); reader.readAsDataURL(file); });
        const result = await api('/api/pareek/admin/pdf', { method: "POST", headers: { "Content-Type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify({ filename: file.name, data }) });
        done++; sections += result.chunks || 0;
      } catch (e) { failed.push(file); if (!error) setError(`${file.name}: ${e instanceof Error ? e.message : "Upload failed."}`); }
    }
    try { if (done) { await refreshNotes(); setNotice(`${done} PDF${done === 1 ? "" : "s"} added to the shared AI library (${sections} searchable sections).`); } }
    catch (e) { setError(e instanceof Error ? e.message : "Uploaded, but could not refresh the list."); }
    setSelected(failed); setProgress(""); setBusy(false);
  }

  async function saveNote(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await api(editing ? `/api/pareek/admin/notes/${editing}` : "/api/pareek/admin/notes", { method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify({ title, content }) });
      await refreshNotes(); setNotice(editing ? "Note updated." : "Note saved to the shared AI library."); setEditing(null); setTitle(""); setContent("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save note."); }
    finally { setBusy(false); }
  }
  async function deleteNote(note: Note) {
    if (!window.confirm(`Delete “${note.title}”?`)) return;
    setBusy(true); setError("");
    try { await api(`/api/pareek/admin/notes/${note.id}`, { method: "DELETE", headers: { "x-csrf-token": csrf } }); await refreshNotes(); setNotice("Note deleted."); if (editing === note.id) { setEditing(null); setTitle(""); setContent(""); } }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete note."); }
    finally { setBusy(false); }
  }
  async function deleteDocument(doc: DocumentItem) {
    if (!window.confirm(`Remove “${doc.name}” and all its ${doc.sections} searchable sections from the shared AI library?`)) return;
    setBusy(true); setError("");
    try { const result = await api('/api/pareek/admin/documents', { method: "DELETE", headers: { "Content-Type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify({ sourceTitle: doc.sourceTitle }) }); await refreshNotes(); setNotice(`Removed ${result.removedSections || doc.sections} sections.`); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not remove document."); }
    finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true);
    try { await api('/api/pareek/admin/logout', { method: "POST", headers: { "x-csrf-token": csrf } }); }
    catch (e) { setError(e instanceof Error ? e.message : "Sign-out failed."); }
    finally { setAuthenticated(false); setNotes([]); setCsrf(""); setBusy(false); }
  }

  if (checking) return <main className="center-screen"><div className="loader"/><p>Connecting to your private library…</p></main>;
  if (!authenticated) return <main className="login-page"><section className="login-card"><div className="brand"><span className="brand-icon">p</span><span>PAREEK<span className="brand-light">TECH</span></span></div><div className="eyebrow"><ShieldCheck size={14}/> PRIVATE ADMIN</div><h1>Knowledge,<br/><em>kept close.</em></h1><p className="muted">Sign in to add learning material to the library used by your main website’s AI.</p><form onSubmit={signIn}><label htmlFor="password">Admin password</label><div className="password-wrap"><KeyRound size={17}/><input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={256} required autoFocus/></div>{error && <div className="alert error">{error}</div>}<button className="primary full" disabled={busy}>{busy ? "Checking…" : "Unlock admin library"}<span>→</span></button></form><div className="secure-note"><ShieldCheck size={14}/> Secure session · Sign-in attempts are limited</div></section><div className="login-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-panel"><BookOpen size={36}/><span>One shared knowledge base</span><small>ADMIN UPLOADS → MAIN SITE AI</small></div></div></main>;

  return <div className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-icon">p</span><span>PAREEK<span className="brand-light">TECH</span></span></div><div className="side-tag"><ShieldCheck size={14}/> ADMIN WORKSPACE</div><div className="side-spacer"/><div className="sidebar-card"><span className="sidebar-card-icon"><BookOpen size={17}/></span><strong>Shared AI library</strong><p>Every upload here is available to the AI on your main website.</p></div><div className="sidebar-foot"><span className="online-dot"/> Private connection</div></aside>
    <main className="main-area"><header className="topbar"><div><span className="crumb">WORKSPACE <b>/</b> KNOWLEDGE LIBRARY</span><h1>Teach your <em>AI.</em></h1></div><div className="top-actions"><button className="icon-button" title="Refresh library" onClick={() => refreshNotes().catch(e => setError(e.message))}><RefreshCw size={17}/></button><button className="logout" onClick={() => void signOut()} disabled={busy}><LogOut size={16}/> Sign out</button></div></header>
      <div className="intro"><div><h2>Your knowledge, connected.</h2><p>Add PDFs or concise text notes. The main site’s AI searches these materials when visitors ask questions.</p></div><div className="sync-pill"><span className="online-dot"/> SHARED DATABASE</div></div>
      {error && <div className="alert error"><X size={16}/>{error}</div>}{notice && <div className="alert success"><Check size={16}/>{notice}</div>}
      <div className="dashboard-grid"><section className="panel upload-panel"><div className="panel-heading"><div className="panel-icon violet"><UploadCloud size={18}/></div><div><h2>Upload PDFs</h2><p>PDFs are indexed for AI answers</p></div></div><form onSubmit={upload}><label className="dropzone" onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("dragover"); }} onDragLeave={(e) => e.currentTarget.classList.remove("dragover")} onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove("dragover"); chooseFiles(e.dataTransfer.files); }}><input type="file" accept="application/pdf,.pdf" multiple disabled={busy} onChange={(e) => { if (e.currentTarget.files) chooseFiles(e.currentTarget.files); e.currentTarget.value=""; }}/><span className="upload-glyph"><UploadCloud size={21}/></span><strong>Drop PDFs here or <b>browse files</b></strong><small>Text-based PDFs · Up to 5 MB each</small></label>{selected.length > 0 && <div className="selected-files">{selected.map((file) => <div className="file-row" key={`${file.name}-${file.lastModified}`}><FileText size={16}/><span>{file.name}<small>{(file.size / 1024 / 1024).toFixed(2)} MB</small></span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setSelected(s => s.filter(x => x !== file))}><X size={15}/></button></div>)}</div>}{progress && <p className="progress-text">{progress}</p>}<p className="fine-print">Scanned/image-only PDFs need OCR first. The PDF is converted into searchable text; the original file is not stored.</p><button className="primary" disabled={busy || selected.length===0}>{busy ? "Adding to library…" : `Add ${selected.length || "PDFs"} to AI library`}<UploadCloud size={16}/></button></form></section>
      <section className="panel note-panel"><div className="panel-heading"><div className="panel-icon amber"><FileText size={18}/></div><div><h2>{editing ? "Edit text note" : "Add a text note"}</h2><p>Useful for FAQs, facts and service details</p></div></div><form onSubmit={saveNote} className="note-form"><label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder="e.g. Course overview" required/></label><label>Note<textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={8000} rows={6} placeholder="Write information the AI should know…" required/></label><div className="note-footer"><small>{content.length.toLocaleString()} / 8,000</small><div>{editing && <button type="button" className="quiet" onClick={() => { setEditing(null); setTitle(""); setContent(""); }}>Cancel</button>}<button className="primary" disabled={busy}>{editing ? "Save changes" : "Save note"}{editing ? <Check size={15}/> : <Plus size={16}/>}</button></div></div></form></section></div>
      <section className="library"><div className="library-head"><div><span className="eyebrow">CONTENT AVAILABLE TO YOUR AI</span><h2>Knowledge library <span className="count">{documents.length + textNotes.length}</span></h2></div><button className="refresh-link" onClick={() => refreshNotes().catch(e => setError(e.message))}><RefreshCw size={14}/> Refresh</button></div>
        {documents.length===0 && textNotes.length===0 ? <div className="empty"><div><BookOpen size={22}/></div><strong>Your library is ready</strong><p>Upload a PDF or add a text note. It will be shared with the main website’s AI.</p></div> : <>
          {documents.length>0 && <div className="content-group"><div className="group-heading"><h3>Documents</h3><span>{documents.length}</span></div><div className="items-grid">{documents.map(doc => <article className="item-card" key={doc.sourceTitle}><div className="item-icon violet"><FileText size={18}/></div><div className="item-copy"><strong>{doc.name}</strong><p>{doc.sections} searchable sections · {doc.characters.toLocaleString()} characters</p><small>{doc.updatedAt ? `Updated ${new Date(doc.updatedAt).toLocaleDateString()}` : "Ready for AI"}</small></div><button className="delete" aria-label={`Remove ${doc.name}`} title="Remove document" disabled={busy} onClick={() => void deleteDocument(doc)}><Trash2 size={16}/></button></article>)}</div></div>}
          {textNotes.length>0 && <div className="content-group"><div className="group-heading"><h3>Text notes</h3><span>{textNotes.length}</span></div><div className="text-note-list">{textNotes.map(note => <article className="text-note" key={note.id}><div className="item-icon amber"><FileText size={17}/></div><div className="item-copy"><strong>{note.title}</strong><p>{note.content}</p><small>{note.updatedAt ? `Updated ${new Date(note.updatedAt).toLocaleDateString()}` : "Available to AI"}</small></div><div className="note-actions"><button className="quiet" onClick={() => { setEditing(note.id); setTitle(note.title); setContent(note.content); window.scrollTo({top: 0, behavior:"smooth"}); }}>Edit</button><button className="delete" aria-label={`Delete ${note.title}`} onClick={() => void deleteNote(note)}><Trash2 size={15}/></button></div></article>)}</div></div>}
        </>}
      </section><footer className="footer"><span>© {new Date().getFullYear()} Pareek Tech</span><span>Private admin · Shared knowledge database</span></footer>
    </main></div>;
}
