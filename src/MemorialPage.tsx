
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, Check, ChevronDown, Download, Flower2, Heart, ImagePlus, LockKeyhole, Pencil, Plus, Sprout, X } from "lucide-react";
import { createExport, formatDate, initialMemorial, isMemorial, photoCaption, preparePortableMemorial, upgradeFamilyMedia, type Memorial, type MemorialVideo } from "./memorial";

const STORE = "memorial.scrapbook.drafts.v1";
const VISITOR_STORE = "memorial.private-memories.v1";
type View = "story" | "photos" | "memories" | "gathering";

function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = ref.current; el?.showModal(); return () => el?.close(); }, []);
  return <dialog ref={ref} className="modal" onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" aria-label="סגירת החלון" onClick={close}><X size={20}/></button></div>{children}</dialog>;
}

function PhotoScraps({ photos, name, open, remove }: { photos: string[]; name: string; open: (src: string) => void; remove?: (index: number) => void }) {
  return <div className="photo-grid full-photographs">{photos.map((photo, i) => <figure key={`${i}-${photo.slice(-40)}`}><span className="tape gallery-tape" aria-hidden="true"/><button className="photo-open" onClick={() => open(photo)} aria-label={`הצגת התמונה ${i + 1}`}><img src={photo} alt={`תמונה משפחתית לזכר ${name}, ${i + 1}`} loading="lazy" decoding="async"/></button><figcaption>{photoCaption(photo)} <span aria-hidden="true">♡</span></figcaption>{remove && <button className="remove-photo" aria-label={`הסרת התמונה ${i + 1}`} onClick={() => remove(i)}><X size={14}/></button>}</figure>)}</div>;
}

function VideoScraps({ videos }: { videos: MemorialVideo[] }) {
  if (!videos.length) return null;
  return <section className="video-section"><div className="section-heading"><div><p className="eyebrow">וידאו</p><h2>רגע בתנועה</h2></div><span className="video-annotation">רגע שנשאר איתנו <Heart size={16}/></span></div>{videos.map((v, i) => <figure className="video-scrap" key={`${i}-${v.title}`}><span className="tape video-tape" aria-hidden="true"/><video controls playsInline preload="none" poster={v.poster || undefined} aria-label={v.title}><source src={v.src} type="video/mp4"/>הדפדפן אינו יכול להפעיל את הסרטון.</video><figcaption>{v.title} <span aria-hidden="true">♡</span></figcaption></figure>)}</section>;
}

export default function MemorialPage({ studio = false }: { studio?: boolean }) {
  const [memorials, setMemorials] = useState<Memorial[]>([initialMemorial]);
  const [selected, setSelected] = useState(initialMemorial.id);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState("הטיוטה נטענת…");
  const [view, setView] = useState<View>("story");
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<"memory" | "create" | "download" | null>(null);
  const [library, setLibrary] = useState(false);
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const exportFont = useRef("");
  const photoInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const m = memorials.find(x => x.id === selected) || memorials[0];

  useEffect(() => {
    void fetch("/fonts/NotoSansHebrew.ttf").then(r => { if (!r.ok) throw new Error("הגופן אינו זמין"); return r.blob(); }).then(blob => { const reader = new FileReader(); reader.onload = () => { exportFont.current = String(reader.result).split(",")[1] || ""; }; reader.readAsDataURL(blob); }).catch(() => { /* Local handwriting fallbacks still work offline. */ });
    try {
      const raw = localStorage.getItem(studio ? STORE : VISITOR_STORE);
      if (raw) {
        const data = JSON.parse(raw);
        if (studio) {
          if (!Array.isArray(data) || !data.length || !data.every(isMemorial)) throw new Error("הטיוטה אינה תקינה");
          setMemorials(data.map(upgradeFamilyMedia)); setSelected(data[0].id);
        } else {
          const restored = { ...initialMemorial, memories: data };
          if (!isMemorial(restored)) throw new Error("הזיכרון אינו תקין");
          setMemorials([restored]);
        }
      }
    } catch { setNotice("לא הצלחנו לפתוח את הטיוטות השמורות. כדאי להוריד גיבוי לפני שיוצאים מהעמוד. הנתונים שכבר שמורים בדפדפן נשמרו."); setSaved("האחסון בדפדפן אינו זמין"); return; }
    setReady(true);
  }, [studio]);

  useEffect(() => {
    if (!ready) return;
    if (!memorials.every(isMemorial)) { setSaved("הוסיפו שם כדי לשמור את הטיוטה"); return; }
    setSaved("בשמירה…");
    const timer = setTimeout(() => {
      try { localStorage.setItem(studio ? STORE : VISITOR_STORE, JSON.stringify(studio ? memorials : memorials[0].memories)); setSaved("נשמר בדפדפן הזה"); }
      catch { setSaved("השמירה בדפדפן נכשלה"); setNotice("השינויים עדיין בעמוד הזה. אפשר להוריד גיבוי כדי לשמור אותם."); }
    }, 400);
    return () => clearTimeout(timer);
  }, [memorials, ready, studio]);

  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 9000); return () => clearTimeout(timer); }, [notice]);

  function update(patch: Partial<Memorial>) { setMemorials(all => all.map(x => x.id === m.id ? { ...x, ...patch } : x)); }
  function go(next: View) { setView(next); sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }
  function download(content: string, type: string, extension: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a"); a.href = url; a.download = `${m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "memorial"}.${extension}`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function addPhotos(files: FileList | null, portrait = false) {
    if (!files?.length) return;
    const currentId = m.id;
    if (!portrait && m.photos.length >= 12) { setNotice("אפשר להוסיף עד 12 תמונות."); return; }
    const available = portrait ? 1 : 12 - m.photos.length;
    const added: string[] = [];
    for (const file of Array.from(files).slice(0, available)) {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 15 * 1024 * 1024) { setNotice("בחרו תמונה בפורמט נתמך ובגודל של עד 15 מ״ב."); continue; }
      try {
        const source = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
        const img = await new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = source; });
        const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("עיבוד התמונה אינו זמין");
        ctx.fillStyle = "#f6f3eb"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        added.push(canvas.toDataURL("image/jpeg", .8));
      } catch { setNotice("לא הצלחנו לפתוח את התמונה. אפשר לנסות תמונה אחרת."); }
    }
    if (added.length) setMemorials(all => all.map(x => x.id !== currentId ? x : portrait ? { ...x, portrait: added[0] } : { ...x, photos: [...x.photos, ...added].slice(0, 12) }));
  }

  async function importBackup(file?: File) {
    if (!file) return;
    if (file.size > 64 * 1024 * 1024) { setNotice("אפשר לבחור גיבוי בגודל של עד 64 מ״ב."); return; }
    try { const item = JSON.parse(await file.text()); if (!isMemorial(item)) throw new Error("הגיבוי אינו תקין"); const imported = { ...item, id: crypto.randomUUID() }; setMemorials(all => [...all, imported]); setSelected(imported.id); setLibrary(false); setView("story"); setNotice("הגיבוי שוחזר כטיוטה חדשה."); }
    catch { setNotice("הקובץ אינו גיבוי תקין. יש לבחור קובץ גיבוי שהורדתם מעורך הזיכרונות."); }
  }

  function createMemorial(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget); const name = String(data.get("name") || "").trim(); if (!name) return;
    const item: Memorial = { id: crypto.randomUUID(), name, birth: "", death: "", subtitle: "באהבה ובזיכרון תמיד.", quote: "", attribution: "", story: "", service: "", portrait: "", photos: [], memories: [], theme: "olive" };
    setMemorials(all => [...all, item]); setSelected(item.id); setDialog(null); setEditing(true); setView("story"); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveKeepsake(kind: "html" | "json") {
    setExporting(true);
    try {
      const portable = await preparePortableMemorial(m, async path => {
        const response = await fetch(path);
        if (!response.ok) throw new Error("לא הצלחנו לטעון תמונה או סרטון.");
        const blob = await response.blob();
        return await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
      });
      if (kind === "html") download(createExport(portable, exportFont.current), "text/html;charset=utf-8", "html");
      else download(JSON.stringify(portable, null, 2), "application/json", "json");
      setNotice("העותק מוכן וכולל את התמונות והסרטונים.");
    } catch { setNotice("לא הצלחנו להכין את כל התמונות והסרטונים. הטיוטה עדיין כאן. אפשר לנסות שוב כשיש חיבור לרשת."); }
    finally { setExporting(false); }
  }

  const firstName = m.name.trim().split(" ")[0] || "האדם היקר לכם";

  return <div className={`site theme-${m.theme} ${studio ? "studio-view" : "personal-memorial"}`}>
    {studio && <><header className="topbar personal-studio"><a className="studio-name" href="/">{initialMemorial.name}</a><span className="top-center">עורך זיכרונות מקומי</span><div className="header-actions"><button className="text-button" onClick={() => importInput.current?.click()}>שחזור מגיבוי</button><button className="button small primary" onClick={() => setEditing(!editing)}><Pencil size={14}/>{editing ? "סגירת העורך" : "עריכת לוח הזיכרונות"}</button></div></header><div className="draftbar"><span><LockKeyhole size={12}/> טיוטה מקומית <span className="draft-separator">·</span><span className="save-label">{saved}</span></span><button onClick={() => setDialog("download")}>שמירת עותק <Download size={13}/></button></div></>}

    <div className={`workspace ${studio && editing ? "is-editing" : ""}`}>
      <main id="memorial">
        <section className="hero">
          <div className="hero-copy"><p className="eyebrow">אלבום זיכרונות</p><h1 dir="auto">{m.name || "אדם יקר"}</h1><p className="lifespan">{formatDate(m.birth)}{m.birth && m.death && <span> — </span>}{formatDate(m.death)}</p><p className="hero-subtitle" dir="auto">{m.subtitle}</p><button className="button primary" onClick={() => setDialog("memory")}><Heart size={16} strokeWidth={1.5}/> כתיבת זיכרון</button><button className="explore-link" onClick={() => go("story")}>לזכר {firstName}<ArrowDown size={13}/></button></div>
          <div className="hero-art">
            <span className="tape photo-tape" aria-hidden="true"/>
            <div className="polaroid"><div className={`arch ${m.portrait ? "has-photograph" : ""}`}>{m.portrait ? <img className="portrait" src={m.portrait} alt={`תמונה משפחתית לזכר ${m.name}`}/> : <div className="photo-placeholder"><svg width="63" height="58" viewBox="0 0 63 58" fill="none" aria-hidden="true"><path d="M30 49S3 32 6 18C9 2 28 7 31 19C36 0 58 7 57 22C56 35 30 49 30 49Z" stroke="currentColor" strokeWidth="1.3"/><path d="M14 14C18 9 23 14 24 16M8 48l-5 4M54 4l4-4M57 43l5 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg><span>תמונה אהובה<br/>of {firstName}</span><button hidden={!studio} className="add-portrait" onClick={() => { if (!studio) return; setEditing(true); setTimeout(() => document.getElementById("portrait-upload")?.click(), 0); }}><Plus size={15}/> הוספת תמונה</button></div>}</div><span className="art-caption">{m.portrait ? photoCaption(m.portrait) : `remembering ${firstName.toLowerCase()}`} <span aria-hidden="true">♡</span></span></div>
            <span className="photo-annotation">הרגעים שנשארים איתנו <svg viewBox="0 0 90 45" fill="none" aria-hidden="true"><path d="M3 10C20 1 53 2 68 28M59 25l12 8 2-14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg></span>
          </div>
          <aside className="hero-note"><span className="tape note-tape" aria-hidden="true"/><p className="note-eyebrow">{m.id === initialMemorial.id ? "מילים שנשארות איתנו" : "מילים לזיכרון"}</p><blockquote dir="auto">{m.quote || "יש אנשים שתמיד נשארים איתנו."}</blockquote><p className="note-signature"><bdi>{m.attribution || "באהבה"}</bdi> <span aria-hidden="true">♡</span></p><svg className="note-flower" viewBox="0 0 60 90" fill="none" aria-hidden="true"><path d="M30 86c-1-27 4-40 1-53M32 65C13 68 9 53 9 53c18-3 23 12 23 12ZM32 54c16-1 22-13 22-13-16-4-22 13-22 13Z" stroke="currentColor" strokeWidth="1.2"/><path d="M30 20c-11-24-26-3-8 5-26-3-18 23 2 9-13 24 14 29 13 5 16 20 32-4 9-11 25-9 4-28-6-9 2-25-23-22-10 1Z" stroke="currentColor" strokeWidth="1.2"/></svg><span className="forever-sticker">לנצח<br/>באהבה <Heart size={13}/></span></aside>
        </section>

        <section className="content-section" ref={sectionRef}>
          <nav className="section-tabs" aria-label="חלקי הלוח">{([['story', 'סיפור החיים'], ['photos', 'תמונות'], ['memories', 'זיכרונות קטנים'], ['gathering', 'מפגש לזכרם']] as const).map(([key, label]) => <button key={key} aria-current={view === key ? "page" : undefined} className={view === key ? "active" : ""} onClick={() => setView(key)}>{key === "story" && m.id !== initialMemorial.id ? "סיפור החיים" : label}{key === "photos" && m.photos.length > 0 && <span>{m.photos.length}</span>}{key === "memories" && m.memories.length > 0 && <span>{m.memories.length}</span>}</button>)}</nav>

          {view === "story" && <div className="story-grid"><div className="story-main"><p className="eyebrow">האדם שמאחורי התמונות</p><h2>קצת על <bdi>{firstName}</bdi></h2>{m.story ? m.story.split("\n").filter(Boolean).map((p, i) => <p className="story-text" dir="auto" key={i}>{p}</p>) : <div className="gentle-empty"><p>אפשר להתחיל בכמה מילים.</p><p>אפשר להתחיל ברגע אהוב, בצחוק מוכר או במשהו שתמיד תרצו לזכור.</p><button hidden={!studio} className="text-button" onClick={() => setEditing(true)}>הוספה לסיפור החיים <ArrowRight size={14}/></button></div>}<div className="story-signature"><Sprout size={23} strokeWidth={1.2}/><span>{m.id === initialMemorial.id ? "הדברים הקטנים שמרכיבים חיים שלמים" : "הדברים הקטנים שמרכיבים חיים שלמים"}</span></div></div><aside className="quote-card"><span className="tape small-tape" aria-hidden="true"/><p className="keepsake-heading">מקום לפרטים הקטנים</p><p className="keepsake-copy">שיר שמזכיר אותם.<br/>סיפור שאתם אוהבים לחזור אליו.<br/>תמונה שתמיד תשמרו.</p><span className="keepsake-rule"/><button className="text-button" onClick={() => setDialog("memory")}>שמירת זיכרון <Heart size={15}/></button><svg className="keepsake-star" width="47" height="48" viewBox="0 0 47 48" fill="none" aria-hidden="true"><path d="m25 2 4 16 16-2-13 11 8 17-16-9-15 10 5-18L1 18l18-1 6-15Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"/></svg></aside></div>}

          {view === "story" && (m.photos.length > 0 || (m.videos || []).length > 0) && <div className="family-pages">{m.photos.length > 0 && <section className="family-photographs"><div className="section-heading"><div><p className="eyebrow">חיים מוקפים באהבה</p><h2>הרבה אהבה.</h2></div><span className="gallery-annotation">רגעים מתוך חיים שלמים <Heart size={17}/></span></div><PhotoScraps photos={m.photos} name={m.name} open={setLightbox}/></section>}<VideoScraps videos={m.videos || []}/></div>}

          {view === "photos" && <div className="section-body"><div className="section-heading"><div><p className="eyebrow">רגעים קטנים שנשארים איתנו.</p><h2>חיים בתמונות</h2></div><button hidden={!studio} className="button secondary" onClick={() => photoInput.current?.click()}><Plus size={15}/> הוספת תמונות</button></div>{m.photos.length ? <PhotoScraps photos={m.photos} name={m.name} open={setLightbox} remove={studio && editing ? i => update({ photos: m.photos.filter((_, j) => i !== j) }) : undefined}/> : <div className="empty-state"><ImagePlus size={32} strokeWidth={1}/><h3>בכל תמונה יש סיפור.</h3><p>הוסיפו תמונה אהובה של {firstName}. You can come back for the others.</p><button hidden={!studio} className="text-button" onClick={() => photoInput.current?.click()}>בחירת תמונה <ArrowRight size={14}/></button></div>}{studio && <p className="local-note">תמונות חדשות ועריכות נשמרות בדפדפן הזה.</p>}<VideoScraps videos={m.videos || []}/></div>}

          {view === "memories" && <div className="section-body"><div className="section-heading"><div><p className="eyebrow">מה שנשאר איתנו</p><h2>זיכרונות קטנים שנשארים</h2></div><button className="button secondary" onClick={() => setDialog("memory")}><Plus size={15}/> כתיבת זיכרון</button></div><p className="local-note memory-note">הזיכרונות שתכתבו כאן נשמרים באופן פרטי בדפדפן שלכם בלבד.</p>{m.memories.length ? <div className="memory-grid">{m.memories.map(memory => <article className="memory-card" key={memory.id}><Heart size={17} strokeWidth={1.2}/><p dir="auto">{memory.text}</p><bdi>{memory.author}</bdi>{editing && <button className="text-button remove-memory" onClick={() => update({ memories: m.memories.filter(x => x.id !== memory.id) })}>הסרת הזיכרון</button>}</article>)}</div> : <div className="empty-state"><Heart size={32} strokeWidth={1}/><h3>רגע שתרצו לזכור.</h3><p>מה תרצו לזכור?</p><button className="text-button" onClick={() => setDialog("memory")}>כתיבת הזיכרון הראשון <ArrowRight size={14}/></button></div>}</div>}

          {view === "gathering" && <div className="section-body gathering"><p className="eyebrow">זמן להיות יחד</p><h2>זוכרים יחד</h2><Sprout size={36} strokeWidth={1}/>{m.service ? <p className="service-text" dir="auto">{m.service}</p> : <><h3>כשהמשפחה תהיה מוכנה.</h3><p>טרם נוספו פרטי המפגש.</p></>}<button hidden={!studio} className="text-button" onClick={() => setEditing(true)}>עריכת פרטי המפגש <Pencil size={13}/></button></div>}
        </section>

        <section className="closing"><Flower2 size={25} strokeWidth={1}/><h2>הרבה רגעים קטנים, הרבה אהבה.</h2><p>שמרו סיפור, תמונה או זיכרון.</p><button className="text-button" onClick={() => setDialog("memory")}>כתיבת זיכרון <Heart size={14}/></button></section>
        <footer className="personal-footer"><p><bdi>{m.name}</bdi> <span aria-hidden="true">♡</span></p><button className="text-button" onClick={() => setDialog("download")}>שמירת עותק <Download size={13}/></button></footer>
      </main>

      {studio && editing && <aside className="editor"><div className="editor-title"><div><p className="eyebrow">בקצב שלכם</p><h2>עריכת הלוח</h2></div><button className="icon-button" onClick={() => setEditing(false)} aria-label="סגירת העורך"><X size={19}/></button></div><p className="editor-intro">אפשר להתחיל מכמה פרטים ולהוסיף בכל עת.</p><label>שם מלא<input dir="auto" maxLength={120} value={m.name} onChange={e => update({ name: e.target.value })} onBlur={() => { if (!m.name.trim()) update({ name: "אדם יקר" }); }} required/></label><div className="date-fields"><label>תאריך לידה <span>רשות</span><input type="date" dir="ltr" value={m.birth} max={m.death || undefined} onChange={e => { if (m.death && e.target.value > m.death) { setNotice("תאריך הלידה צריך להיות מוקדם מתאריך הפטירה."); return; } update({ birth: e.target.value }); }}/></label><label>תאריך פטירה <span>רשות</span><input type="date" dir="ltr" value={m.death} min={m.birth || undefined} onChange={e => { if (e.target.value && m.birth && e.target.value < m.birth) { setNotice("תאריך הפטירה צריך להיות מאוחר מתאריך הלידה."); return; } update({ death: e.target.value }); }}/></label></div><label>כמה מילים<input dir="auto" maxLength={180} value={m.subtitle} onChange={e => update({ subtitle: e.target.value })}/></label><label className="upload-label">תמונה ראשית<input id="portrait-upload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => { void addPhotos(e.target.files, true); e.target.value = ""; }}/><span><ImagePlus size={17}/>{m.portrait ? "החלפת התמונה" : "בחירת תמונה"}</span></label>{m.portrait && <button className="text-button remove-portrait" onClick={() => update({ portrait: "" })}>הסרת התמונה הראשית</button>}<label>סיפור החיים<textarea dir={m.story ? "auto" : "rtl"} rows={6} maxLength={12000} placeholder="מה תרצו שיזכרו?" value={m.story} onChange={e => update({ story: e.target.value })}/></label><label>מילים לזיכרון<textarea dir="auto" rows={3} maxLength={1000} value={m.quote} onChange={e => update({ quote: e.target.value })}/></label><label>מאת<input dir={m.attribution ? "auto" : "rtl"} maxLength={120} placeholder="למשל, אמא שלו" value={m.attribution} onChange={e => update({ attribution: e.target.value })}/></label><label>פרטי המפגש <span>רשות</span><textarea dir={m.service ? "auto" : "rtl"} rows={4} maxLength={5000} placeholder="מועד ומקום המפגש, או הודעה מהמשפחה." value={m.service} onChange={e => update({ service: e.target.value })}/></label><fieldset className="theme-options"><legend>בחירת צבע</legend>{([['olive', 'ירוק זית'], ['clay', 'חמרה'], ['blue', 'תכלת']] as const).map(([value, label]) => <button key={value} className={`swatch ${value} ${m.theme === value ? 'selected' : ''}`} aria-pressed={m.theme === value} onClick={() => update({ theme: value })}><span/>{label}{m.theme === value && <Check size={12}/>}</button>)}</fieldset><div className="editor-end"><LockKeyhole size={14}/><p>השינויים נשמרים בדפדפן הזה. אפשר להוריד גיבוי.</p></div><button className="button primary full" onClick={() => setDialog("download")}><Download size={15}/> הורדת לוח הזיכרונות</button></aside>}
    </div>

    <input ref={photoInput} hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={e => { void addPhotos(e.target.files); e.target.value = ""; }}/>
    <input ref={importInput} hidden type="file" accept="application/json,.json" onChange={e => { void importBackup(e.target.files?.[0]); e.target.value = ""; }}/>
    {notice && <div className="toast" role="status">{notice}<button aria-label="סגירת ההודעה" onClick={() => setNotice("")}><X size={16}/></button></div>}

    {dialog === "memory" && <Modal title="זיכרון קטן לשמור" close={() => setDialog(null)}><p className="modal-intro">רגע אהוב או משפט שתמיד אמרו. כל זיכרון יכול להתאים.</p><form onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); const text = String(data.get("memory") || "").trim(), author = String(data.get("author") || "").trim(); if (!text || !author) return; update({ memories: [...m.memories, { id: crypto.randomUUID(), author, text }] }); setDialog(null); setView("memories"); setNotice("הזיכרון נשמר בדפדפן הזה. אפשר להוריד עותק."); }}><label>השם שלכם<input dir="auto" name="author" maxLength={100} required autoFocus autoComplete="name" placeholder="השם שיופיע לצד הזיכרון"/></label><label>הזיכרון שלכם<textarea dir="auto" name="memory" maxLength={4000} rows={6} required placeholder={`אני זוכר/ת ש… ${firstName}…`}/></label><p className="local-note"><LockKeyhole size={12}/> הזיכרון נשמר באופן פרטי בדפדפן הזה בלבד.</p><button className="button primary full" type="submit">שמירת הזיכרון <Heart size={15}/></button></form></Modal>}
    {dialog === "create" && <Modal title="מקום לזכור אדם יקר" close={() => setDialog(null)}><p className="modal-intro">אפשר להתחיל בשם ולהוסיף את יתר הפרטים בהמשך.</p><form onSubmit={createMemorial}><label>שם האדם שלזכרו מוקם הלוח<input dir="auto" name="name" maxLength={120} required autoFocus placeholder="שם מלא"/></label><p className="local-note">הטיוטות האחרות יישארו ברשימת לוחות הזיכרונות שלכם.</p><button type="submit" className="button primary full">יצירת טיוטה פרטית <ArrowRight size={15}/></button></form></Modal>}
    {dialog === "download" && <Modal title="שמירת עותק" close={() => setDialog(null)}><p className="modal-intro">שמרו עותק של התמונות, הסרטונים והזיכרונות שאספתם כאן.</p><button className="download-option" disabled={exporting} onClick={() => { void saveKeepsake("html"); }}><span className="download-icon"><Flower2 size={23} strokeWidth={1.2}/></span><span><strong>הורדת לוח הזיכרונות</strong><small>עמוד עם תמונות, סרטונים וזיכרונות. אפשר לפתוח אותו בדפדפן ללא חיבור ולשלוח למשפחה.</small></span><Download size={17}/></button><button className="download-option" disabled={exporting} onClick={() => { void saveKeepsake("json"); }}><span className="download-icon"><Download size={21} strokeWidth={1.2}/></span><span><strong>הורדת גיבוי לעריכה</strong><small>אפשר לשחזר את הקובץ מרשימת הלוחות ולהמשיך לערוך בהמשך או במכשיר אחר.</small></span><Download size={17}/></button><p className="local-note" role="status">{exporting ? "התמונות והסרטונים בהכנה…" : "הכנת העותק עשויה לקחת רגע."}</p><p className="local-note">כל מי שיקבל עותק יוכל לצפות בתוכנו. זיכרונות שתכתבו כאן נשמרים בדפדפן ואינם מתפרסמים בלוח המשותף.</p></Modal>}
    {lightbox && <Modal title="רגע לזכור." close={() => setLightbox(null)}><img className="lightbox-image" src={lightbox} alt={`לזכר ${m.name}`}/></Modal>}
  </div>;
}
