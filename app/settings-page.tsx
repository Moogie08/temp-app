"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Bell, Check, Download, Info, LoaderCircle, Monitor, Moon, Palette, ShieldCheck, Sun, Trash2, Upload, UserRound, X } from "lucide-react";
import AccountSecurity from "./account-security";
import { initials, prepareProfileImage, type Settings } from "./settings-state";
import styles from "./settings-page.module.css";

const tabs = [
  { id: "profile", label: "Account Profile", icon: UserRound, description: "Your personal details and profile image." },
  { id: "security", label: "Security", icon: ShieldCheck, description: "Manage password and sign-in preferences." },
  { id: "notifications", label: "Notifications", icon: Bell, description: "Choose the updates you want to receive." },
  { id: "appearance", label: "Appearance", icon: Palette, description: "Make your workspace feel like yours." },
  { id: "privacy", label: "Privacy & Data", icon: ShieldCheck, description: "Control your profile preferences and local data." },
] as const;
type Tab = typeof tabs[number]["id"];
type Notice = { error?: boolean; text: string } | null;
type Props = {
  settings: Settings;
  onUpdate: (value: Settings) => boolean;
  recentChats: string[];
  savedChats: string[];
  projects: Array<{ id: string; name: string; prompt: string; updatedAt: number }>;
  onSignOut: () => void;
  onDeleteLocalData: () => boolean;
  onClose: () => void;
};

function Toggle({ id, label, description, checked, onChange }: { id: string; label: string; description: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <div className={styles.preferenceRow}><div><label id={`${id}-label`} htmlFor={id}>{label}</label><p id={`${id}-description`}>{description}</p></div><button id={id} type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-label`} aria-describedby={`${id}-description`} className={styles.toggle} onClick={() => onChange(!checked)}><span /></button></div>;
}

export default function SettingsPage({ settings, onUpdate, recentChats, savedChats, projects, onSignOut, onDeleteLocalData, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("profile");
  const [profile, setProfile] = useState({ ...settings.profile });
  const [notice, setNotice] = useState<Notice>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const uploadGeneration = useRef(0);
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  useEffect(() => () => { uploadGeneration.current += 1; }, []);
  const currentTab = tabs.find(tab => tab.id === activeTab)!;
  const dirtyProfile = JSON.stringify(profile) !== JSON.stringify(settings.profile);

  function selectTab(tab: Tab) {
    setActiveTab(tab);
    setNotice(null);
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    selectTab(tabs[next].id);
    tabRefs.current[tabs[next].id]?.focus();
  }

  function update(next: Settings, message = "Preference saved on this browser.") {
    const saved = onUpdate(next);
    setNotice(saved ? { text: message } : { error: true, text: "Changed for this visit, but browser storage is unavailable or full. Your change may be lost after refresh." });
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile.name.trim()) {
      setNotice({ error: true, text: "Enter your name before saving." });
      document.getElementById("settings-name")?.focus();
      return;
    }
    const nextProfile = { ...profile, name: profile.name.trim(), email: profile.email.trim() };
    setProfile(nextProfile);
    update({ ...settings, profile: nextProfile }, "Profile saved on this browser. Your account header has been updated.");
  }

  async function uploadImage(file: File | undefined) {
    if (!file) return;
    const generation = ++uploadGeneration.current;
    setUploading(true);
    setNotice(null);
    try {
      const image = await prepareProfileImage(file);
      if (generation === uploadGeneration.current) {
        setProfile(current => ({ ...current, image }));
        setNotice({ text: "Image ready. Save your profile to keep this change." });
      }
    } catch (error) {
      if (generation === uploadGeneration.current) setNotice({ error: true, text: error instanceof Error ? error.message : "This image could not be opened. Try another image." });
    } finally {
      if (generation === uploadGeneration.current) {
        setUploading(false);
        if (uploadRef.current) uploadRef.current.value = "";
      }
    }
  }

  function exportData() {
    const data = { version: 1, exportedAt: new Date().toISOString(), scope: "Local demo data from this browser only. Excludes passwords and API credentials.", settings, recentChats, savedChats, projects };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `pcc-demo-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice({ text: "Your saved profile, preferences, and local chat lists were downloaded as JSON." });
  }

  function deleteData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation !== "DELETE") return;
    if (!onDeleteLocalData()) setDeleteError("Some browser data could not be removed. Check your browser’s storage permissions and try again.");
  }

  return <section className={styles.settings} aria-labelledby="settings-title">
    <div className={styles.drawerHeading}><div className="inner-heading"><span className="small-eyebrow">YOUR WORKSPACE</span><h1 id="settings-title">Settings</h1><p>Personalize your profile, preferences, and experience.</p></div><button type="button" className={styles.drawerClose} aria-label="Close settings" onClick={onClose} autoFocus><X size={20} aria-hidden="true" /></button></div>
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div role="tablist" aria-label="Settings sections" aria-orientation="vertical" className={styles.tabs}>
          {tabs.map((tab, index) => <button key={tab.id} ref={element => { tabRefs.current[tab.id] = element; }} type="button" role="tab" id={`settings-tab-${tab.id}`} aria-selected={activeTab === tab.id} aria-controls={`settings-panel-${tab.id}`} tabIndex={activeTab === tab.id ? 0 : -1} className={styles.tab} onClick={() => selectTab(tab.id)} onKeyDown={event => handleTabKey(event, index)}><tab.icon size={19} aria-hidden="true" /><span>{tab.label}</span></button>)}
        </div>
        <p className={styles.sidebarNote}><Info size={15} aria-hidden="true" />Preferences stay on this browser. Account services are a preview.</p>
      </aside>
      {tabs.map(tab => <div key={tab.id} role="tabpanel" id={`settings-panel-${tab.id}`} aria-labelledby={`settings-tab-${tab.id}`} hidden={activeTab !== tab.id} tabIndex={0} className={styles.panel}>
        {activeTab === tab.id && <>
        <header className={styles.panelHeading}><h2>{currentTab.label}</h2><p>{currentTab.description}</p></header>

        {activeTab === "profile" && <form className={styles.card} onSubmit={saveProfile}>
          <div className={styles.photoRow}><div className={styles.profileImage}>{profile.image ? <Image src={profile.image} width={80} height={80} unoptimized alt="Profile preview" /> : <span>{initials(profile.name)}</span>}</div><div><h3>Profile image</h3><p>PNG, JPG, or WebP, up to 5 MB.</p><div className={styles.actions}><button type="button" className={styles.secondaryButton} disabled={uploading} onClick={() => uploadRef.current?.click()}>{uploading ? <LoaderCircle className={styles.spinner} size={16} aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}{uploading ? "Preparing…" : "Upload image"}</button>{profile.image && <button type="button" className={styles.textButton} disabled={uploading} onClick={() => { setProfile(current => ({ ...current, image: "" })); setNotice(null); }}>Remove</button>}</div><input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload profile image" className={styles.srOnly} onChange={event => void uploadImage(event.target.files?.[0])} /></div></div>
          <div className={styles.formGrid}>
            <div className={styles.field}><label htmlFor="settings-name">Name</label><input id="settings-name" autoComplete="name" value={profile.name} maxLength={80} required onChange={event => { setProfile({ ...profile, name: event.target.value }); setNotice(null); }} /></div>
            <div className={styles.field}><label htmlFor="settings-email">Email address</label><input id="settings-email" type="email" autoComplete="email" placeholder="name@pcc.com" value={profile.email} maxLength={254} required onChange={event => { setProfile({ ...profile, email: event.target.value }); setNotice(null); }} /><p>Your profile email is a local preference; it does not change sign-in credentials.</p></div>
            <div className={`${styles.field} ${styles.fullWidth}`}><label htmlFor="settings-bio">Bio</label><textarea id="settings-bio" rows={4} maxLength={500} value={profile.bio} placeholder="Tell us a little about yourself…" onChange={event => { setProfile({ ...profile, bio: event.target.value }); setNotice(null); }} /><p>{profile.bio.length}/500 characters</p></div>
          </div>
          <div className={styles.actions}><button type="submit" className={styles.primaryButton} disabled={uploading}>Save profile</button><button type="button" className={styles.secondaryButton} disabled={uploading || !dirtyProfile} onClick={() => { setProfile({ ...settings.profile }); setNotice(null); }}>Reset changes</button>{dirtyProfile && <span className={styles.unsaved}>Unsaved changes</span>}</div>
        </form>}

        {activeTab === "security" && <div className={styles.stack}>
          <AccountSecurity />
          <section className={styles.card} aria-labelledby="two-factor-title"><h3 id="two-factor-title">Two-Factor Authentication</h3><Toggle id="two-factor" label="2FA preview" description="Try the preference control. No authenticator is enrolled, and this does not protect your sign-in." checked={settings.security.twoFactorPreview} onChange={twoFactorPreview => update({ ...settings, security: { twoFactorPreview } }, "2FA preview preference saved. Real two-factor authentication is not connected.")} /><p className={styles.note}>Real 2FA requires an authentication provider and a verified setup flow.</p></section>
          <section className={styles.card} aria-labelledby="sessions-title"><h3 id="sessions-title">Active sessions</h3><p className={styles.note}>Only this browser’s demo session is available. Other devices are not tracked.</p><ul className={styles.sessionList}><li><span className={styles.sessionIcon}><Monitor size={22} aria-hidden="true" /></span><div><strong>This browser</strong><p>Local demo session</p></div><span className={styles.badge}>Current</span></li></ul><button type="button" className={styles.secondaryButton} onClick={onSignOut}>Sign out this browser</button></section>
        </div>}

        {activeTab === "notifications" && <section className={styles.card} aria-label="Notification preferences"><p className={styles.note}>Preferences save automatically on this browser. Email and push delivery are not connected yet.</p><Toggle id="email-alerts" label="Email alerts" description="Receive account updates and report summaries." checked={settings.notifications.emailAlerts} onChange={emailAlerts => update({ ...settings, notifications: { ...settings.notifications, emailAlerts } })} /><Toggle id="push-notifications" label="Push notifications" description="Prefer browser alerts when new insights are available." checked={settings.notifications.pushNotifications} onChange={pushNotifications => update({ ...settings, notifications: { ...settings.notifications, pushNotifications } })} /><Toggle id="marketing-preference" label="Marketing updates" description="Receive optional product news and PCC announcements." checked={settings.notifications.marketing} onChange={marketing => update({ ...settings, notifications: { ...settings.notifications, marketing } })} /></section>}

        {activeTab === "appearance" && <div className={styles.stack}>
          <section className={styles.card} aria-labelledby="theme-title"><h3 id="theme-title">Color theme</h3><p className={styles.note}>Applied to your dashboard and saved automatically.</p><div className={styles.choices} role="group" aria-label="Color theme">{([{ value: "light", label: "Light", icon: Sun }, { value: "dark", label: "Dark", icon: Moon }] as const).map(option => <button key={option.value} type="button" aria-pressed={settings.appearance.theme === option.value} className={styles.choice} onClick={() => update({ ...settings, appearance: { ...settings.appearance, theme: option.value } })}><option.icon size={25} aria-hidden="true" /><strong>{option.label}</strong>{settings.appearance.theme === option.value && <Check size={17} aria-hidden="true" />}</button>)}</div></section>
          <section className={styles.card} aria-labelledby="density-title"><h3 id="density-title">Layout density</h3><p className={styles.note}>Adjust spacing in your settings, navigation, and dashboard cards.</p><div className={styles.choices} role="group" aria-label="Layout density">{(["comfortable", "compact"] as const).map(density => <button key={density} type="button" aria-pressed={settings.appearance.density === density} className={styles.choice} onClick={() => update({ ...settings, appearance: { ...settings.appearance, density } })}><span className={`${styles.densityPreview} ${density === "compact" ? styles.compactPreview : ""}`} aria-hidden="true"><i /><i /><i /></span><strong>{density === "comfortable" ? "Comfortable" : "Compact"}</strong>{settings.appearance.density === density && <Check size={17} aria-hidden="true" />}</button>)}</div></section>
        </div>}

        {activeTab === "privacy" && <div className={styles.stack}>
          <section className={styles.card} aria-labelledby="visibility-title"><h3 id="visibility-title">Profile visibility</h3><Toggle id="public-profile" label="Public profile" description="Save your visibility preference. This demo does not publish a public profile." checked={settings.privacy.publicProfile} onChange={publicProfile => update({ ...settings, privacy: { publicProfile } })} /></section>
          <section className={styles.card} aria-labelledby="export-title"><h3 id="export-title">Export your data</h3><p className={styles.note}>Download your saved profile, preferences, projects, and recent/saved chat lists from this browser. Passwords and API credentials are excluded.</p><button type="button" className={styles.secondaryButton} onClick={exportData}><Download size={17} aria-hidden="true" />Export saved data</button></section>
          <section className={`${styles.card} ${styles.dangerCard}`} aria-labelledby="delete-title"><h3 id="delete-title">Delete account</h3><p className={styles.note}>There is no server account in this demo. You can remove this browser’s demo data and sign out.</p><button type="button" className={styles.dangerButton} onClick={() => { setConfirmation(""); setDeleteError(""); dialogRef.current?.showModal(); }}><Trash2 size={16} aria-hidden="true" />Delete local demo data</button></section>
        </div>}

        {notice && <div className={`${styles.feedback} ${notice.error ? styles.errorFeedback : ""}`} role={notice.error ? "alert" : "status"}>{notice.error ? <Info size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}<span>{notice.text}</span></div>}
        </>}
      </div>)}
    </div>
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="delete-dialog-title" aria-describedby="delete-dialog-description" onClose={() => { setConfirmation(""); setDeleteError(""); }}>
      <button type="button" className={styles.closeButton} aria-label="Close deletion dialog" onClick={() => dialogRef.current?.close()}><X size={21} aria-hidden="true" /></button><Trash2 className={styles.dangerIcon} size={30} aria-hidden="true" /><h2 id="delete-dialog-title">Delete account data?</h2><p id="delete-dialog-description">This removes your profile, preferences, saved chats, recent chat list, and demo sign-in from this browser only. It cannot delete a real PCC account. This local removal cannot be undone.</p><form onSubmit={deleteData}><div className={styles.field}><label htmlFor="delete-confirmation">Type DELETE to confirm</label><input id="delete-confirmation" autoComplete="off" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></div>{deleteError && <p role="alert" className={styles.deleteError}>{deleteError}</p>}<div className={styles.actions}><button type="button" autoFocus className={styles.secondaryButton} onClick={() => dialogRef.current?.close()}>Cancel</button><button type="submit" className={styles.dangerButton} disabled={confirmation !== "DELETE"}>Delete local data</button></div></form>
    </dialog>
  </section>;
}
