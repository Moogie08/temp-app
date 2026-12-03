"use client";

import Image from "next/image";
import { FileText, Film, Image as ImageIcon, Plus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import DashboardChart from "./dashboard-chart";
import PublishReport from "./publish-report";
import { conversationMessages, MAX_QUESTION_LENGTH, type ChatAttachment, type ChatReply, type ChatTurn } from "./chat-types";

type Props = {
  initialQuestion: string;
  savedChats: string[];
  onQuestionSent: (question: string) => void;
  onToggleSaved: (question: string) => void;
};

const suggestions = [
  "Show daily website sessions as a line chart",
  "Compare engaged sessions by channel",
  "Which campaign sources had the most sessions?",
];

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const IMAGE_FILE_TYPES = ".png,.jpg,.jpeg,.webp,.gif";
const DATA_FILE_TYPES = ".pdf,.xlsx,.csv,.txt,.md,.json";
const VIDEO_FILE_TYPES = ".mp4,.mpeg,.mov,.avi,.flv,.mpg,.webm,.wmv,.3gp";
const ACCEPTED_FILE_TYPES = `${IMAGE_FILE_TYPES},${DATA_FILE_TYPES},${VIDEO_FILE_TYPES}`;
const ACCEPTED_EXTENSIONS = new Set(ACCEPTED_FILE_TYPES.split(",").map(type => type.slice(1)));

async function encodeFile(file: File): Promise<ChatAttachment> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return { name: file.name, data: btoa(binary) };
}

export default function ChatWorkspace({ initialQuestion, savedChats, onQuestionSent, onToggleSaved }: Props) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [composerNotice, setComposerNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ turnId: string; message: string } | null>(null);
  const turnsRef = useRef<ChatTurn[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const attachmentButtonRef = useRef<HTMLButtonElement>(null);
  const initialStarted = useRef(false);

  const send = useCallback(async (question: string, retryId?: string) => {
    const clean = question.trim() || (attachments.length ? "Please review the attached files." : "");
    if (!clean || clean.length > MAX_QUESTION_LENGTH || abortRef.current) return;
    const turn: ChatTurn = { id: retryId || crypto.randomUUID(), question: clean, reply: null };
    const next = retryId ? turnsRef.current.map(item => item.id === retryId ? turn : item) : [...turnsRef.current, turn];
    const controller = new AbortController();
    abortRef.current = controller;
    turnsRef.current = next;
    setTurns(next);
    setLoading(true);
    setError(null);
    setComposerNotice("");
    setDraft("");
    onQuestionSent(clean);
    try {
      const encodedAttachments = await Promise.all(attachments.map(encodeFile));
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversationMessages(next), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, attachments: encodedAttachments }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(55_000)]),
      });
      const result: Partial<ChatReply> & { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error || "The assistant couldn’t answer. Please try again.");
      if (typeof result.text !== "string" || !result.text.trim() || typeof result.dashboardUnavailable !== "boolean" || (result.dashboardId !== null && typeof result.dashboardId !== "string")) throw new Error("The answer could not be read. Please try again.");
      const completeResult: ChatReply = { text: result.text, dashboardId: result.dashboardId, dashboardUnavailable: result.dashboardUnavailable };
      if (controller.signal.aborted) return;
      const updated = next.map(item => item.id === turn.id ? { ...item, reply: completeResult } : item);
      turnsRef.current = updated;
      setTurns(updated);
    } catch (cause) {
      if (controller.signal.aborted) return;
      const message = cause instanceof Error && cause.name === "TimeoutError" ? "The answer took too long. Please try again." : cause instanceof TypeError ? "Couldn’t connect. Check your internet connection and try again." : cause instanceof Error ? cause.message : "The assistant couldn’t answer. Please try again.";
      setError({ turnId: turn.id, message });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
        inputRef.current?.focus();
      }
    }
  }, [attachments, onQuestionSent]);

  function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const newFiles = Array.from(files);
    if (newFiles.some(file => !ACCEPTED_EXTENSIONS.has(file.name.split(".").at(-1)?.toLowerCase() || ""))) {
      setComposerNotice("Choose an image, video, spreadsheet, document, or text file in a supported format.");
      return;
    }
    const selected = [...attachments, ...newFiles];
    if (selected.length > 5) {
      setComposerNotice("Attach up to 5 files at a time.");
      return;
    }
    if (selected.some(file => file.size === 0) || selected.reduce((total, file) => total + file.size, 0) > MAX_UPLOAD_BYTES) {
      setComposerNotice("Files must be non-empty and total 2 MB or less.");
      return;
    }
    setAttachments(selected);
    setComposerNotice("");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!initialQuestion || initialStarted.current) return;
      initialStarted.current = true;
      void send(initialQuestion);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialQuestion, send]);

  useEffect(() => () => { abortRef.current?.abort(); }, []);
  useEffect(() => {
    if (!attachmentMenuOpen) return;
    function closeOnOutsidePointer(event: PointerEvent) {
      if (event.target instanceof Node && !attachmentMenuRef.current?.contains(event.target)) setAttachmentMenuOpen(false);
    }
    window.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => window.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [attachmentMenuOpen]);
  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [turns, loading, error]);

  const charts = turns.flatMap(turn => turn.reply?.dashboardId ? [{ dashboardId: turn.reply.dashboardId, question: turn.question }] : []);

  return <div className="chat-workspace">
    <div className="chat-scroll" ref={scrollRef}>
      {!turns.length && <div className="chat-welcome"><span className="small-eyebrow">PCC DATA ASSISTANT</span><h1>What would you like to know?</h1><p>Ask about website sessions, campaign channels, devices, and engagement.</p><div className="chat-suggestions"><p>Try asking</p>{suggestions.map(question => <button type="button" key={question} onClick={() => void send(question)}>{question}<span aria-hidden="true">→</span></button>)}</div></div>}
      <div className="chat-transcript" role="log" aria-label="Conversation">
        {turns.map((turn, index) => <section className="chat-turn" key={turn.id}>
          <div className="chat-user-message">{turn.question}</div>
          {turn.reply && <div className="chat-assistant-reply">
            <div className="chat-assistant-label"><Image src="/pcc-chat-mascot.png" alt="" width={36} height={36} /><strong>PCC Data Assistant</strong></div>
            <div className="chat-markdown"><Markdown skipHtml remarkPlugins={[remarkGfm]}>{turn.reply.text}</Markdown></div>
            {turn.reply.dashboardId && <DashboardChart dashboardId={turn.reply.dashboardId} />}
            {turn.reply.dashboardUnavailable && <div className="dashboard-unavailable" role="status"><strong>The chart could not be saved</strong><p>Configure BigQuery access and a dashboards database. BigQuery charts use sample-only measures.</p></div>}
            {turn.reply.dashboardId && <PublishReport dashboardId={turn.reply.dashboardId} charts={charts} />}
            <button type="button" className="chat-save" onClick={() => onToggleSaved(turn.question)}>{savedChats.includes(turn.question) ? "✓ Saved question" : "Save question"}</button>
          </div>}
          {loading && index === turns.length - 1 && <p className="chat-thinking" role="status">Thinking<span aria-hidden="true">…</span></p>}
          {error?.turnId === turn.id && <div className="chat-error" role="alert"><p>{error.message}</p><button type="button" disabled={loading} onClick={() => void send(turn.question, turn.id)}>Try again</button></div>}
        </section>)}
      </div>
    </div>
    <form className="chat-composer live-composer" onSubmit={event => { event.preventDefault(); void send(draft); }}>
      {attachments.length > 0 && <div className="chat-attachment-list" role="list" aria-label="Attached files">
        {attachments.map((file, index) => <span className="chat-attachment-chip" role="listitem" key={`${file.name}-${index}`}>{/\.(png|jpe?g|webp|gif)$/i.test(file.name) ? <ImageIcon size={15} aria-hidden="true" /> : /\.(mp4|mpeg|mov|avi|flv|mpg|webm|wmv|3gp)$/i.test(file.name) ? <Film size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}<span>{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} disabled={loading} onClick={() => setAttachments(current => current.filter((_, itemIndex) => itemIndex !== index))}><X size={14} aria-hidden="true" /></button></span>)}
      </div>}
      <input ref={fileInputRef} type="file" multiple accept={DATA_FILE_TYPES} className="chat-file-input" aria-label="Choose data or document files to attach" onChange={event => { addFiles(event.target.files); event.currentTarget.value = ""; }} />
      <input ref={imageInputRef} type="file" multiple accept={IMAGE_FILE_TYPES} className="chat-file-input" aria-label="Choose pictures to attach" onChange={event => { addFiles(event.target.files); event.currentTarget.value = ""; }} />
      <input ref={videoInputRef} type="file" multiple accept={VIDEO_FILE_TYPES} className="chat-file-input" aria-label="Choose videos to attach" onChange={event => { addFiles(event.target.files); event.currentTarget.value = ""; }} />
      <div className="chat-composer-input-row">
      <div className="chat-attach-wrap" ref={attachmentMenuRef} onKeyDown={event => {
        if (event.key === "Escape" && attachmentMenuOpen) {
          event.preventDefault();
          setAttachmentMenuOpen(false);
          attachmentButtonRef.current?.focus();
        }
      }}>
        <button ref={attachmentButtonRef} type="button" className="chat-tool-button chat-attach-button" aria-label={attachmentMenuOpen ? "Close attachment options" : "Add files, images, or video"} aria-expanded={attachmentMenuOpen} aria-controls="chat-attachment-options" title="Add files, images, or video" disabled={loading} onClick={() => setAttachmentMenuOpen(open => !open)}><Plus size={21} strokeWidth={2.2} /></button>
        {attachmentMenuOpen && <div id="chat-attachment-options" className="chat-attachment-menu" role="group" aria-label="Choose what to attach">
          <button type="button" onClick={() => { setAttachmentMenuOpen(false); imageInputRef.current?.click(); }}><ImageIcon size={18} aria-hidden="true" /><span><strong>Photos</strong><small>JPG, PNG, GIF, or WebP</small></span></button>
          <button type="button" onClick={() => { setAttachmentMenuOpen(false); fileInputRef.current?.click(); }}><FileText size={18} aria-hidden="true" /><span><strong>Data and files</strong><small>Excel, CSV, PDF, text, or JSON</small></span></button>
          <button type="button" onClick={() => { setAttachmentMenuOpen(false); videoInputRef.current?.click(); }}><Film size={18} aria-hidden="true" /><span><strong>Video</strong><small>MP4, MOV, WebM, and more</small></span></button>
          <p>Up to 5 files, 2 MB total</p>
        </div>}
      </div>
      <textarea ref={inputRef} aria-label="Ask a question" placeholder="Ask anything, or describe a chart…" value={draft} maxLength={MAX_QUESTION_LENGTH} rows={2} onChange={event => setDraft(event.target.value)} onKeyDown={event => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          if (!loading) event.currentTarget.form?.requestSubmit();
        }
      }} />
      </div>
      <div className="chat-composer-toolbar">
        <span className="chat-upload-hint">Attach photos, data, files, or video · 2 MB total</span>
        <button type="submit" disabled={(!draft.trim() && !attachments.length) || loading} aria-label="Send question"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m21 3-9 18-2.5-7.5L2 11Z" /><path d="M21 3 9.5 13.5" /></svg></button>
      </div>
      {composerNotice && <p className="chat-composer-notice" role="status">{composerNotice}</p>}
    </form>
    <p className="chat-footnote">AI can make mistakes. Check important information.</p>
  </div>;
}
