import { useEffect, useState, type DragEvent, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, Check, FileText, LogOut, Moon, Plus, Save, ShieldCheck, Sun, Trash2, Upload, X } from "lucide-react";
import { Link } from "wouter";
import { useTheme } from "../contexts/ThemeContext";
import { parsePdfChunkTitle } from "../../../shared/knowledge";

type Note = { id: number; title: string; content: string; createdAt?: string | Date; updatedAt?: string | Date };
type KnowledgeDocument = { sourceTitle: string; name: string; sections: number; characters: number; updatedAt?: string | Date };

function groupDocuments(notes: Note[]): KnowledgeDocument[] {
  const groups = new Map<string, KnowledgeDocument>();
  for (const note of notes) {
    const chunk = parsePdfChunkTitle(note.title);
    if (!chunk) continue;
    const current = groups.get(chunk.sourceTitle) || { sourceTitle: chunk.sourceTitle, name: chunk.name, sections: chunk.total, characters: 0, updatedAt: note.updatedAt };
    current.sections = Math.max(current.sections, chunk.total);
    current.characters += note.content.length;
    if (note.updatedAt && (!current.updatedAt || new Date(note.updatedAt).getTime() > new Date(current.updatedAt).getTime())) current.updatedAt = note.updatedAt;
    groups.set(chunk.sourceTitle, current);
  }
  return [...groups.values()].sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
}

export default function Admin() {
  const { theme, toggleTheme } = useTheme();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [password, setPassword] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedPdfs, setSelectedPdfs] = useState<File[]>([]);
  const [pdfProgress, setPdfProgress] = useState("");
  const [pdfDragOver, setPdfDragOver] = useState(false);

  async function loadNotes(token: string) {
    const response = await fetch("/api/pareek/admin/notes", { credentials: "include", headers: { "x-csrf-token": token } });
    const data = await response.json() as { notes?: Note[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load your notes.");
    setNotes(data.notes || []);
  }

  useEffect(() => {
    document.title = "Private admin notes | Pareek Tech";
    let active = true;
    fetch("/api/pareek/admin/session", { credentials: "include" })
      .then((response) => response.json())
      .then(async (data: { authenticated?: boolean; csrfToken?: string }) => {
        if (!active) return;
        setAuthenticated(Boolean(data.authenticated));
        const token = data.csrfToken || "";
        setCsrfToken(token);
        if (data.authenticated && token) await loadNotes(token);
      })
      .catch(() => { if (active) setError("Could not reach the private notes service. Refresh to try again."); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/pareek/admin/login", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      const data = await response.json() as { authenticated?: boolean; csrfToken?: string; error?: string };
      if (!response.ok || !data.authenticated || !data.csrfToken) throw new Error(data.error || "Could not sign in.");
      setPassword(""); setCsrfToken(data.csrfToken); setAuthenticated(true);
      await loadNotes(data.csrfToken);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not sign in."); }
    finally { setBusy(false); }
  }

  function startEdit(note: Note) {
    setEditingId(note.id); setTitle(note.title); setContent(note.content); setError(""); setNotice("");
    document.getElementById("note-title")?.focus();
  }

  function resetEditor() { setEditingId(null); setTitle(""); setContent(""); setError(""); setNotice(""); }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const url = editingId ? `/api/pareek/admin/notes/${editingId}` : "/api/pareek/admin/notes";
      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST", credentials: "include",
        headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken }, body: JSON.stringify({ title, content }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not save this note.");
      await loadNotes(csrfToken); resetEditor(); setNotice(editingId ? "Note updated." : "Note added.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save this note."); }
    finally { setBusy(false); }
  }

  async function deleteNote(note: Note) {
    if (!window.confirm(`Delete “${note.title}”? The AI will no longer use this note.`)) return;
    setError(""); setNotice("");
    try {
      const response = await fetch(`/api/pareek/admin/notes/${note.id}`, { method: "DELETE", credentials: "include", headers: { "x-csrf-token": csrfToken } });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not delete this note.");
      setNotes((current) => current.filter((item) => item.id !== note.id));
      if (editingId === note.id) resetEditor();
      setNotice("Note deleted.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete this note."); }
  }

  function addPdfFiles(files: FileList | File[]) {
    const incoming = Array.from(files);
    const invalid = incoming.filter((file) => !file.name.toLowerCase().endsWith(".pdf") || file.size > 5 * 1024 * 1024);
    const valid = incoming.filter((file) => file.name.toLowerCase().endsWith(".pdf") && file.size <= 5 * 1024 * 1024);
    setSelectedPdfs((current) => [...current, ...valid.filter((file) => !current.some((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified))]);
    setError(invalid.length ? "Only PDF files up to 5 MB each are supported. The other selected PDFs were kept." : "");
    setNotice("");
  }

  async function deleteDocument(document: KnowledgeDocument) {
    if (!window.confirm(`Remove “${document.name}” and all ${document.sections} saved sections? Pareek AI will no longer use this document.`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/pareek/admin/documents", {
        method: "DELETE", credentials: "include", headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ sourceTitle: document.sourceTitle }),
      });
      const result = await response.json() as { removedSections?: number; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not remove this document.");
      await loadNotes(csrfToken);
      setNotice(`Removed ${result.removedSections || document.sections} sections. Pareek AI will no longer use “${document.name}”.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not remove this document."); }
    finally { setBusy(false); }
  }

  async function uploadPdf(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPdfs.length) { setError("Choose at least one PDF first."); return; }
    setBusy(true); setError(""); setNotice("");
    const batch = [...selectedPdfs];
    const failures: Array<{ file: File; message: string }> = [];
    let added = 0;
    let sections = 0;
    for (const [index, file] of batch.entries()) {
      setPdfProgress(`Processing ${index + 1} of ${batch.length}: ${file.name}`);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read this PDF."));
          reader.onerror = () => reject(new Error("Could not read this PDF."));
          reader.readAsDataURL(file);
        });
        const response = await fetch("/api/pareek/admin/pdf", {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ filename: file.name, data: dataUrl.split(",")[1] }),
        });
        const result = await response.json() as { chunks?: number; error?: string };
        if (!response.ok) throw new Error(result.error || "Could not import this PDF.");
        added += 1;
        sections += result.chunks || 0;
      } catch (reason) {
        failures.push({ file, message: reason instanceof Error ? reason.message : "Could not import this PDF." });
      }
    }
    try {
      if (added) {
        await loadNotes(csrfToken);
        setNotice(`${added} PDF${added === 1 ? "" : "s"} added to your AI library (${sections} searchable sections). Ask Pareek AI a question about the material.`);
      }
      if (failures.length) setError(failures.map(({ file, message }) => `${file.name}: ${message}`).join(" "));
      setSelectedPdfs(failures.map(({ file }) => file));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The PDFs were processed, but the library could not refresh.");
    } finally { setPdfProgress(""); setBusy(false); }
  }

  async function signOut() {
    try { await fetch("/api/pareek/admin/logout", { method: "POST", credentials: "include", headers: { "x-csrf-token": csrfToken } }); }
    finally { setAuthenticated(false); setNotes([]); setCsrfToken(""); resetEditor(); }
  }

  const documents = groupDocuments(notes);
  const textNotes = notes.filter((note) => !parsePdfChunkTitle(note.title));

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true"><span>p</span></span><span className="brand-name">pareek<span>tech</span><small>AI Solutions</small></span></Link>
        <div className="admin-top-actions"><span className="admin-mode-label"><ShieldCheck size={15} /> PRIVATE WORKSPACE</span><button className="icon-button theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>{theme === "light" ? <Moon size={18} /> : <Sun size={18} />}</button><Link className="back-home" href="/"><ArrowLeft size={15} /> Back to site</Link></div>
      </header>
      <main className="admin-content">
        {checking ? <div className="admin-loading"><span className="loading-spinner" /> Checking private workspace…</div> : !authenticated ? (
          <section className="login-card">
            <span className="login-emblem"><ShieldCheck size={23} /></span>
            <div className="eyebrow section-eyebrow">PAREEK TECH / ADMIN</div>
            <h1>Knowledge, <em>kept close.</em></h1>
            <p>Sign in to manage the notes that help Pareek AI answer with your company’s context.</p>
            <form onSubmit={(event) => void signIn(event)} className="admin-login-form">
              <label htmlFor="admin-password">Admin password</label>
              <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={256} autoFocus />
              {error && <div role="alert" className="form-error">{error}</div>}
              <button className="button button-primary" disabled={busy}>{busy ? "Checking…" : "Unlock notes"}<ArrowUpRight size={16} /></button>
            </form>
            <div className="login-footnote"><ShieldCheck size={14} /> Private session · Sign-in is rate limited</div>
          </section>
        ) : (
          <>
            <div className="admin-page-heading"><div><div className="eyebrow section-eyebrow">PAREEK AI / LEARNING LIBRARY</div><h1>Teach your <em>AI.</em></h1><p>Upload lessons, guides or reference PDFs. Pareek AI will search the material, explain it in the visitor’s language and show which document it used.</p></div><button className="logout-button" onClick={() => void signOut()}><LogOut size={15} /> Sign out</button></div>
            <div className="admin-workspace">
              <section className="note-editor-card" aria-labelledby="note-editor-heading">
                <div className="editor-heading"><span className="editor-icon"><Upload size={17} /></span><div><h2>Upload learning material</h2><p>Choose several text-based PDFs, or drag them into the box.</p></div></div>
                <form className="note-form pdf-upload-form" onSubmit={(event) => void uploadPdf(event)}>
                  <div className={`pdf-dropzone${pdfDragOver ? " is-dragover" : ""}`} onDragOver={(event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setPdfDragOver(true); }} onDragLeave={() => setPdfDragOver(false)} onDrop={(event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setPdfDragOver(false); addPdfFiles(event.dataTransfer.files); }}>
                    <input id="knowledge-pdf" className="pdf-dropzone-input" type="file" accept="application/pdf,.pdf" multiple disabled={busy} onChange={(event) => { if (event.currentTarget.files) addPdfFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
                    <label htmlFor="knowledge-pdf" className="pdf-dropzone-content"><span className="pdf-dropzone-icon"><Upload size={20} /></span><strong>Drop your PDFs here</strong><span><b>Browse files</b> from your device</span><small>PDF · up to 5 MB per file · readable text required</small></label>
                  </div>
                  {selectedPdfs.length > 0 && <div className="pdf-selected-list" aria-label="Selected PDFs">{selectedPdfs.map((file) => <div className="pdf-selected-item" key={`${file.name}-${file.lastModified}`}><FileText size={15} /><span>{file.name}<small>{(file.size / 1024 / 1024).toFixed(2)} MB</small></span><button type="button" onClick={() => setSelectedPdfs((current) => current.filter((item) => item !== file))} disabled={busy} aria-label={`Remove ${file.name}`}><X size={15} /></button></div>)}</div>}
                  {pdfProgress && <div className="pdf-upload-progress" role="status"><span className="loading-spinner" />{pdfProgress}</div>}
                  <p className="pdf-upload-note">After upload, extracted text is indexed for AI answers. Scanned/image-only PDFs need OCR first. The original file is not stored.</p>
                  <button className="button button-primary" type="submit" disabled={busy || selectedPdfs.length === 0}>{busy ? "Adding to library…" : `Add ${selectedPdfs.length || "PDFs"} to AI library`}<Upload size={15} /></button>
                </form>

                <div className="editor-heading manual-note-heading"><span className="editor-icon"><FileText size={17} /></span><div><h2 id="note-editor-heading">{editingId ? "Edit this note" : "Add a text note"}</h2><p>Add short facts, FAQs or course details in text.</p></div></div>
                <form onSubmit={(event) => void saveNote(event)} className="note-form">
                  <label htmlFor="note-title">Title<input id="note-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required placeholder="e.g. Our web development services" /></label>
                  <label htmlFor="note-content">Notes<textarea id="note-content" value={content} onChange={(event) => setContent(event.target.value)} maxLength={8000} rows={10} required placeholder="Add the useful details Pareek AI should know…" /></label>
                  <div className="editor-footer"><span>{content.length.toLocaleString()} / 8,000</span><div>{editingId && <button className="button button-quiet" type="button" onClick={resetEditor}><X size={15} /> Cancel</button>}<button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Add note"}{editingId ? <Save size={15} /> : <Plus size={16} />}</button></div></div>
                </form>
              </section>
              <section className="notes-library" aria-labelledby="notes-heading">
                <div className="library-heading"><div><h2 id="notes-heading">AI library <span>{documents.length + textNotes.length}</span></h2><p>{documents.length} documents · {textNotes.length} text notes</p></div><span className="library-badge"><Check size={13} /> Synced</span></div>
                {notice && <div className="admin-notice" role="status"><Check size={14} /> {notice}</div>}
                {error && <div className="form-error admin-error" role="alert">{error}</div>}
                {documents.length > 0 && <div className="library-group"><div className="library-group-heading"><h3>Learning documents</h3><span>{documents.length}</span></div><div className="pdf-document-list">{documents.map((document) => <article className="pdf-document-card" key={document.sourceTitle}><span className="pdf-document-icon"><FileText size={17} /></span><div className="pdf-document-info"><h4>{document.name}</h4><p>{document.sections} searchable sections · {document.characters.toLocaleString()} indexed characters</p><small>{document.updatedAt ? `Added ${new Date(document.updatedAt).toLocaleDateString()}` : "Ready for Pareek AI"}</small></div><button className="note-action note-delete" onClick={() => void deleteDocument(document)} disabled={busy} aria-label={`Remove ${document.name} from the AI library`} title="Remove entire document"><Trash2 size={15} /></button></article>)}</div></div>}
                {textNotes.length > 0 && <div className="library-group"><div className="library-group-heading"><h3>Text notes</h3><span>{textNotes.length}</span></div><div className="note-list">{textNotes.map((note) => <article className={`note-item${editingId === note.id ? " is-editing" : ""}`} key={note.id}><div className="note-item-icon"><FileText size={16} /></div><div className="note-item-body"><h3>{note.title}</h3><p>{note.content}</p><small>{note.updatedAt ? `Updated ${new Date(note.updatedAt).toLocaleDateString()}` : "Available to Pareek AI"}</small></div><div className="note-actions"><button className="note-action" onClick={() => startEdit(note)} aria-label={`Edit ${note.title}`}>Edit</button><button className="note-action note-delete" onClick={() => void deleteNote(note)} aria-label={`Delete ${note.title}`}><Trash2 size={15} /></button></div></article>)}</div></div>}
                {notes.length === 0 && <div className="empty-notes"><span><FileText size={19} /></span><strong>Your AI library is ready</strong><p>Upload a lesson PDF or add a text note. Then ask Pareek AI questions about it.</p></div>}
              </section>
            </div>
            <div className="admin-tip"><span className="tip-spark">✳</span><p><strong>Helpful tip:</strong> Keep notes factual, current and easy to scan. Add dates to pricing or availability details so the AI knows when information might change.</p></div>
          </>
        )}
      </main>
      <footer className="admin-footer"><span>© {new Date().getFullYear()} Pareek Tech</span><Link href="/">Return to the website <ArrowUpRight size={13} /></Link></footer>
    </div>
  );
}
