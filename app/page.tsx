"use client";

import Image from "next/image";
import { PanelLeftClose, PanelLeftOpen, Settings as SettingsIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import ChatWorkspace from "./chat-workspace";
import DashboardDemoLauncher from "./dashboard-demo-launcher";
import SettingsPage from "./settings-page";
import { defaultSettings, initials, readSettings, SETTINGS_STORAGE_KEY, type Settings } from "./settings-state";
import LoginScreen from "./login-screen";
import { clearDemoSession, readDemoSession, saveDemoSession } from "./demo-session";

type View = "chat" | "search" | "projects" | "reports" | "saved" | "questions";
type IconName = "plus" | "chart" | "bookmark" | "chat" | "mascot" | "arrow" | "megaphone" | "users" | "trend" | "chevron" | "menu" | "close" | "send" | "sparkles" | "back" | "search" | "folder";
type Project = { id: string; name: string; prompt: string; updatedAt: number };

const popularQuestions = [
  { text: "What were last month’s ticket sales?", icon: "chart" as IconName, tone: "gold" },
  { text: "Which countries visit PCC the most?", icon: "users" as IconName, tone: "orange" },
  { text: "How did this year compare to last year?", icon: "trend" as IconName, tone: "gold" },
  { text: "Which marketing channels are performing best?", icon: "megaphone" as IconName, tone: "teal" },
  { text: "What are our busiest visitor days?", icon: "chart" as IconName, tone: "gold" },
  { text: "How are group bookings trending?", icon: "users" as IconName, tone: "orange" },
];
const PROJECTS_STORAGE_KEY = "pcc-projects-v1";
function Icon({ name, size = 25 }: { name: IconName; size?: number }) {
  if (name === "mascot") {
    return <span className="mascot-icon" style={{ width: size, height: size }} aria-hidden="true"><Image src="/pcc-chat-mascot.png" alt="" width={size} height={size} /></span>;
  }
  const shapes: Record<IconName, React.ReactNode> = {
    plus: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M7 12h10" /></>,
    chart: <path d="M4 20v-6h3v6M10.5 20V9h3v11M17 20V4h3v16" fill="currentColor" stroke="none" />,
    bookmark: <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z" fill="currentColor" stroke="none" />,
    chat: <path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.3-.6L3 21l1.7-5A8.5 8.5 0 1 1 20.5 11.5Z" />,
    mascot: null,
    arrow: <><path d="M4 12h16M13 5l7 7-7 7" /></>,
    megaphone: <><path d="M3 10v4a2 2 0 0 0 2 2h3l2 5h3l-1.6-5H13l7-5V5l-7 5H5a2 2 0 0 0-2 2Z" fill="currentColor" stroke="none" /><path d="M20 8.5a3.5 3.5 0 0 1 0 5" /></>,
    users: <><circle cx="12" cy="7" r="3" fill="currentColor" stroke="none" /><circle cx="4.8" cy="8.5" r="2.2" fill="currentColor" stroke="none" /><circle cx="19.2" cy="8.5" r="2.2" fill="currentColor" stroke="none" /><path d="M6 19v-1.3a5.7 5.7 0 0 1 5.7-5.7h.6a5.7 5.7 0 0 1 5.7 5.7V19Z" fill="currentColor" stroke="none" /><path d="M2 18v-.9c0-2 1.3-3.5 3.3-4M22 18v-.9c0-2-1.3-3.5-3.3-4" /></>,
    trend: <><path d="m3 18 6-6 4 4 8-9" /><path d="M15 7h6v6" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="M5 5 19 19M19 5 5 19" />,
    send: <><path d="m21 3-9 18-2.5-7.5L2 11Z" /><path d="M21 3 9.5 13.5" /></>,
    sparkles: <><path d="m12 2 1.7 5.3L19 9l-5.3 1.7L12 16l-1.7-5.3L5 9l5.3-1.7Z" /><path d="m19 16 .6 1.4L21 18l-1.4.6L19 20l-.6-1.4L17 18l1.4-.6Z" /></>,
    back: <><path d="M20 12H4M11 19l-7-7 7-7" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>,
    folder: <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5Z" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

function Brand() {
  return <div className="brand"><Image src="/pcc-logo-transparent.png" alt="Polynesian Cultural Center — One ʻOhana Sharing Aloha" width={2048} height={716} className="brand-image" priority /></div>;
}
export default function Home() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [view, setView] = useState<View>("chat");
  const [recentChats, setRecentChats] = useState<string[]>([]);
  const [savedChats, setSavedChats] = useState<string[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectPrompt, setProjectPrompt] = useState("");
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState("");
  const [chatSequence, setChatSequence] = useState(0);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsDialogRef = useRef<HTMLElement>(null);
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<Settings>(defaultSettings);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsSignedIn(readDemoSession());
      setSettings(readSettings());
      try {
        const recent = JSON.parse(localStorage.getItem("pcc-recent-chats") || "null");
        const saved = JSON.parse(localStorage.getItem("pcc-saved-chats") || "null");
        const storedProjects = JSON.parse(localStorage.getItem(PROJECTS_STORAGE_KEY) || "null");
        if (Array.isArray(recent)) setRecentChats(recent.filter((item): item is string => typeof item === "string"));
        if (Array.isArray(saved)) setSavedChats(saved.filter((item): item is string => typeof item === "string"));
        if (Array.isArray(storedProjects)) setProjects(storedProjects.filter((item): item is Project => item && typeof item.id === "string" && typeof item.name === "string" && typeof item.prompt === "string" && typeof item.updatedAt === "number"));
      } catch { /* Ignore malformed local demo data. */ }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!hydrated || !isSignedIn) return;
    try {
      localStorage.setItem("pcc-recent-chats", JSON.stringify(recentChats));
      localStorage.setItem("pcc-saved-chats", JSON.stringify(savedChats));
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    } catch { /* A storage restriction must not interrupt a conversation. */ }
  }, [recentChats, savedChats, projects, hydrated, isSignedIn]);
  useEffect(() => {
    if (!settingsOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (event.target instanceof Element && event.target.closest("dialog[open]")) return;
        setSettingsOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(settingsDialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])") || []).filter(element => !element.closest("[hidden]") && element.getAttribute("aria-hidden") !== "true");
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    const settingsTrigger = settingsTriggerRef.current;
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      settingsTrigger?.focus();
    };
  }, [settingsOpen]);

  function signIn(keepSignedIn: boolean) {
    saveDemoSession(keepSignedIn);
    setIsSignedIn(true);
  }
  function signOut() {
    clearDemoSession();
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    setView("chat");
    setActiveQuestion("");
    setIsSignedIn(false);
  }
  function updateSettings(next: Settings): boolean {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }
  function deleteLocalData(): boolean {
    try {
      for (const storage of [localStorage, sessionStorage]) {
        for (const key of [SETTINGS_STORAGE_KEY, "pcc-demo-session", "pcc-recent-chats", "pcc-saved-chats", PROJECTS_STORAGE_KEY]) storage.removeItem(key);
      }
    } catch {
      return false;
    }
    setSettings(defaultSettings());
    setRecentChats([]);
    setSavedChats([]);
    setProjects([]);
    signOut();
    return true;
  }
  function navigate(next: View) {
    setView(next); setMobileMenuOpen(false); setUserMenuOpen(false);
    if (next === "chat") { setActiveQuestion(""); setChatSequence(current => current + 1); }
  }
  const recordQuestion = useCallback((question: string) => {
    setRecentChats(current => [question, ...current.filter(item => item !== question)].slice(0, 10));
  }, []);
  function ask(question: string) {
    const clean = question.trim(); if (!clean) return;
    setActiveQuestion(clean);
    setChatSequence(current => current + 1);
    setView("chat"); setMobileMenuOpen(false); setSearchQuery("");
  }
  function toggleSaved(question: string) {
    setSavedChats((current) => current.includes(question) ? current.filter((item) => item !== question) : [question, ...current]);
  }
  function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = projectName.trim();
    const prompt = projectPrompt.trim();
    if (!name || !prompt) return;
    setProjects(current => [{ id: crypto.randomUUID(), name, prompt, updatedAt: Date.now() }, ...current]);
    setProjectName("");
    setProjectPrompt("");
    setProjectFormOpen(false);
  }
  const navItems: { label: string; view: View; icon: IconName }[] = [
    { label: "New chat", view: "chat", icon: "plus" }, { label: "Search", view: "search", icon: "search" },
    { label: "Projects", view: "projects", icon: "folder" }, { label: "Reports", view: "reports", icon: "chart" }, { label: "Saved", view: "saved", icon: "bookmark" },
  ];
  const searchItems = [...new Set([...recentChats, ...savedChats, ...popularQuestions.map(question => question.text)])]
    .filter(question => question.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase()));

  if (!hydrated) return <main className="session-loading" aria-busy="true"><p role="status">Loading your workspace…</p></main>;
  if (!isSignedIn) return <LoginScreen onSignIn={signIn} />;

  return <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`} data-theme={settings.appearance.theme} data-density={settings.appearance.density}>
    <aside id="main-sidebar" className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`} aria-hidden={sidebarCollapsed} inert={sidebarCollapsed || undefined}>
      <div className="sidebar-top"><Brand /><button className="mobile-close icon-button" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu"><Icon name="close" /></button></div>
      <nav className="primary-nav" aria-label="Main navigation">{navItems.map((item) => <button key={item.label} className={`nav-item ${view === item.view ? "active" : ""}`} aria-current={view === item.view ? "page" : undefined} onClick={() => navigate(item.view)}><Icon name={item.icon} size={22} /><span>{item.label}</span></button>)}</nav>
      <div className="recent-section"><p className="recent-label">History</p><div className="recent-list">{recentChats.slice(0, 12).map((chat, index) => <button key={`${chat}-${index}`} className="recent-item" onClick={() => ask(chat)} title={chat}><Icon name="chat" size={18} /><span>{chat}</span></button>)}</div>{recentChats.length === 0 && <p className="history-empty">Your recent chats will appear here.</p>}</div>
      <div className="sidebar-account-wrap"><button className="sidebar-account-button" onClick={() => setUserMenuOpen(open => !open)} aria-expanded={userMenuOpen} aria-controls="profile-actions"><span className="avatar">{settings.profile.image ? <Image src={settings.profile.image} width={37} height={37} unoptimized alt="" /> : initials(settings.profile.name)}</span><span className="sidebar-account-copy"><strong>{settings.profile.name}</strong><small>Profile & settings</small></span><Icon name="chevron" size={17} /></button>{userMenuOpen && <div id="profile-actions" className="account-menu sidebar-account-menu"><strong>{settings.profile.name}</strong><button onClick={() => { setSettingsOpen(true); setUserMenuOpen(false); }}>Profile & settings</button><button onClick={signOut}>Sign out</button></div>}</div>
    </aside>
    <button type="button" className={`sidebar-toggle ${sidebarCollapsed ? "is-collapsed" : ""}`} aria-controls="main-sidebar" aria-expanded={!sidebarCollapsed} aria-label={sidebarCollapsed ? "Show navigation" : "Hide navigation"} title={sidebarCollapsed ? "Show navigation" : "Hide navigation"} onClick={() => setSidebarCollapsed(collapsed => !collapsed)}>{sidebarCollapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}</button>
    {mobileMenuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} />}
    <div className="main-area">
      <header className={`topbar ${view === "reports" ? "topbar-reports" : ""}`}><button className="mobile-menu icon-button" onClick={() => { setSidebarCollapsed(false); setMobileMenuOpen(true); }} aria-label="Open menu"><Icon name="menu" /></button><div className="topbar-actions"><button ref={settingsTriggerRef} type="button" className="settings-trigger icon-button" aria-label="Open settings" title="Settings" onClick={() => { setSettingsOpen(true); setUserMenuOpen(false); }}><SettingsIcon size={21} aria-hidden="true" /></button></div></header>
      <main className={`inner-page ${view === "chat" ? "chat-workspace-page" : ""}`}>
        {view === "chat" && <ChatWorkspace key={chatSequence} initialQuestion={activeQuestion} savedChats={savedChats} onQuestionSent={recordQuestion} onToggleSaved={toggleSaved} />}
        {view === "search" && <div className="standard-page workspace-page"><div className="inner-heading"><span className="small-eyebrow">FIND A STARTING POINT</span><h1>Search</h1><p>Search recent questions, saved chats, and popular prompts.</p></div><label className="workspace-search"><Icon name="search" size={21} /><span className="sr-only">Search chats and questions</span><input autoFocus type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search chats and questions" /></label><div className="search-results" aria-live="polite">{searchItems.length ? searchItems.map(question => <button key={question} className="search-result" onClick={() => ask(question)}><Icon name={recentChats.includes(question) ? "chat" : "sparkles"} size={19} /><span><strong>{question}</strong><small>{recentChats.includes(question) ? "Recent chat" : savedChats.includes(question) ? "Saved question" : "Popular question"}</small></span><Icon name="arrow" size={18} /></button>) : <p className="workspace-empty">No matches. Try another search.</p>}</div></div>}
        {view === "projects" && <div className="standard-page workspace-page"><div className="workspace-heading"><div className="inner-heading"><span className="small-eyebrow">ORGANIZE YOUR WORK</span><h1>Projects</h1><p>Save a focus for recurring questions and analysis.</p></div><button type="button" className="project-create-button" onClick={() => setProjectFormOpen(open => !open)}><Icon name="plus" size={18} /> New project</button></div>{projectFormOpen && <form className="project-form" onSubmit={createProject}><div className="project-form-heading"><h2>Create a project</h2><p>Give your work a name and a prompt to reuse when you start a chat.</p></div><label htmlFor="project-name">Project name</label><input id="project-name" value={projectName} maxLength={80} required onChange={event => setProjectName(event.target.value)} placeholder="e.g. Monthly visitor insights" /><label htmlFor="project-prompt">Starting prompt</label><textarea id="project-prompt" value={projectPrompt} maxLength={500} required rows={3} onChange={event => setProjectPrompt(event.target.value)} placeholder="What should the assistant help you explore?" /><div className="project-form-actions"><button type="button" className="project-cancel" onClick={() => setProjectFormOpen(false)}>Cancel</button><button type="submit" className="project-submit">Create project</button></div></form>}{projects.length ? <div className="project-grid">{projects.map(project => <article className="project-card" key={project.id}><span className="project-card-icon"><Icon name="folder" size={23} /></span><h2>{project.name}</h2><p>{project.prompt}</p><div className="project-card-actions"><button type="button" onClick={() => ask(`For my project “${project.name}”: ${project.prompt}`)}>Start chat <Icon name="arrow" size={17} /></button><button type="button" className="project-delete" aria-label={`Delete project ${project.name}`} onClick={() => setProjects(current => current.filter(item => item.id !== project.id))}>Delete</button></div></article>)}</div> : !projectFormOpen && <div className="workspace-empty project-empty"><span className="empty-icon"><Icon name="folder" size={31} /></span><h2>No projects yet</h2><p>Create a project to save a recurring focus and its starting prompt.</p><button type="button" className="project-create-button" onClick={() => setProjectFormOpen(true)}><Icon name="plus" size={18} /> Create your first project</button></div>}</div>}
        {view === "reports" && (
          <div className="standard-page">
            <div className="inner-heading reports-heading"><span className="small-eyebrow">YOUR INSIGHTS</span></div>
            <div className="demo-banner"><Icon name="sparkles" size={22} /><span>The connected BigQuery table contains sample-only, randomized measures. Connect production data before using charts for PCC reporting.</span></div>
            {process.env.NODE_ENV === "development" && <DashboardDemoLauncher />}
          </div>
        )}
        {view === "saved" && <div className="standard-page"><div className="inner-heading"><span className="small-eyebrow">YOUR LIBRARY</span><h1>Saved chats</h1><p>Keep useful questions close at hand.</p></div>{savedChats.length ? <div className="saved-list">{savedChats.map((chat) => <div className="saved-row" key={chat}><button onClick={() => ask(chat)}><Icon name="mascot" size={23} /><span>{chat}</span></button><button className="remove-save" onClick={() => toggleSaved(chat)} aria-label={`Remove ${chat} from saved`}><Icon name="bookmark" size={20} /></button></div>)}</div> : <div className="empty-state"><span className="empty-icon"><Icon name="bookmark" size={37} /></span><h2>No saved chats yet</h2><p>Open a question and select “Save this chat” to find it here.</p><button onClick={() => navigate("questions")}>Explore questions <Icon name="arrow" size={18} /></button></div>}</div>}
        {view === "questions" && <div className="standard-page"><div className="inner-heading"><span className="small-eyebrow">GET INSPIRED</span><h1>Popular questions</h1><p>Choose a starting point for your next insight.</p></div><div className="all-questions">{popularQuestions.map((question) => <button key={question.text} className="question-button" onClick={() => ask(question.text)}><span className={`question-icon ${question.tone}`}><Icon name={question.icon} size={36} /></span><span>{question.text}</span><Icon name="arrow" size={19} /></button>)}</div></div>}
      </main>
    </div>
    {settingsOpen && <div className="settings-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false); }}><aside ref={settingsDialogRef} className="settings-drawer" role="dialog" aria-modal="true" aria-labelledby="settings-title"><SettingsPage settings={settings} onUpdate={updateSettings} recentChats={recentChats} savedChats={savedChats} projects={projects} onSignOut={signOut} onDeleteLocalData={deleteLocalData} onClose={() => setSettingsOpen(false)} /></aside></div>}
  </div>;
}
