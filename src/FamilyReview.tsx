import { useEffect, useState } from "react";
import { initialMemorial } from "./memorial";
import { wallTimeZone } from "./wallSettings";
import type { ReviewNote, ReviewStatus } from "./reviewApi";
import OriginalWallReview from "./OriginalWallReview";
import MemoryEditor from "./MemoryEditor";
import ReviewHistory from "./ReviewHistory";
import SiteFooter from "./SiteFooter";
import { rememberedDate, type MemoryCatalog } from "./memoryPhoto";
import { people, places } from "./photoWallData";
import { formatMemoryDate } from "./memoryMetadata";
import "./photo-wall.css";
import "./family-review.css";

const labels: Record<ReviewStatus, string> = { pending: "ממתינים לאישור", approved: "פורסמו", declined: "נדחו", hidden: "הוסתרו" };
export default function FamilyReview() {
  const [section, setSection] = useState<"submissions" | "originals">("submissions");
  const [status, setStatus] = useState<ReviewStatus>("pending");
  const [notes, setNotes] = useState<ReviewNote[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [reviewer, setReviewer] = useState("");
  const [page, setPage] = useState(0); const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState("");
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0); const [signIn, setSignIn] = useState(false);
  const [historyId, setHistoryId] = useState("");
  const [catalog, setCatalog] = useState<MemoryCatalog>({ people, places });
  useEffect(() => { const controller = new AbortController(); void fetch("/api/catalog", { signal: controller.signal }).then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<MemoryCatalog>; }).then(result => { if (!controller.signal.aborted) setCatalog(result); }).catch(() => {}); return () => controller.abort(); }, []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void (async () => {
      const response = await fetch(`/family/api/notes?status=${status}&page=${page}`, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (response.status === 401 || response.status === 403 || response.redirected) { setSignIn(true); throw new Error("יש להתחבר מחדש כדי להמשיך."); }
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json")) throw new Error("לא הצלחנו לטעון את רשימת הזיכרונות. אפשר לנסות שוב.");
      const result = await response.json() as { notes: ReviewNote[]; counts: Record<string, number>; reviewer: string; hasMore: boolean };
      if (controller.signal.aborted) return;
      setReviewer(result.reviewer); setNotes(result.notes); setCounts(result.counts); setHasMore(result.hasMore);
    })().catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [status, page, revision]);
  async function review(note: ReviewNote, action: "approve" | "decline" | "hide") {
    if (busy) return; setBusy(note.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/family/api/notes/${note.id}/review`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action, version: note.version }) });
      if (response.status === 401 || response.status === 403 || response.redirected) { setSignIn(true); throw new Error("יש להתחבר מחדש כדי להמשיך."); }
      const result = await response.json() as { error?: string };
      if (!response.ok) { if (response.status === 409) setRevision(value => value + 1); throw new Error(result.error || "לא הצלחנו לשמור את ההחלטה."); }
      setNotice(action === "approve" ? "הזיכרון פורסם בלוח." : action === "hide" ? "הזיכרון הוסתר מהלוח." : "הזיכרון נדחה ויישאר פרטי.");
      setRevision(value => value + 1);
    } catch (error) { setError(error instanceof Error ? error.message : "לא הצלחנו לשמור את ההחלטה."); }
    finally { setBusy(""); }
  }
  const date = (value: string) => new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeStyle: "short", timeZone: wallTimeZone }).format(new Date(value));
  return <main className="family-review">
    <header><a className="review-wall-link" href="/">→ חזרה ללוח</a><h1 dir="auto">{initialMemorial.name}</h1><p>ניהול לוח הזיכרונות</p><div className="review-session">{reviewer && <span>חיבור באמצעות <bdi dir="ltr">{reviewer}</bdi></span>}<a href="/cdn-cgi/access/logout">התנתקות</a></div></header>
    <nav className="review-sections" aria-label="ניהול תוכן הלוח"><button aria-pressed={section === "submissions"} onClick={() => setSection("submissions")}>זיכרונות מהמבקרים</button><button aria-pressed={section === "originals"} onClick={() => setSection("originals")}>תוכן מקורי</button></nav>
    {section === "originals" ? <OriginalWallReview catalog={catalog} /> : <>
    <nav className="review-tabs" aria-label="מצב הטיפול">{(Object.keys(labels) as ReviewStatus[]).map(value => <button key={value} aria-pressed={status === value} onClick={() => { setStatus(value); setPage(0); setNotes([]); setNotice(""); setHistoryId(""); }}>{labels[value]} <span>{counts[value] || 0}</span></button>)}</nav>
    {status === "declined" && <p className="review-retention">זיכרונות שנדחו נשארים פרטיים ונשמרים לפחות 60 יום כדי שניתן יהיה לבטל החלטה. בחירה בפרסום תחזיר את הזיכרון ללוח. המחיקה מתבצעת באופן ידני בלבד.</p>}
    {notice && <p className="review-notice" role="status">{notice}</p>}
    {error && <div className="review-error" role="alert"><p>{error}</p>{signIn ? <a href="/family">התחברות מחדש</a> : <button onClick={() => setRevision(value => value + 1)}>ניסיון נוסף</button>}</div>}
    {loading ? <p role="status">הזיכרונות נטענים…</p> : !error && notes.length === 0 ? <p className="review-empty">{status === "pending" ? "אין זיכרונות שממתינים לאישור." : "אין זיכרונות במצב הזה."}</p> : <section className="review-list" aria-label={`זיכרונות: ${labels[status]}`}>{notes.map(note => <article key={note.id}>
      {note.photo && <div className="review-photograph"><img src={note.photo.src} alt={note.photo.caption || "התמונה שנשלחה"} width={note.photo.width} height={note.photo.height} loading="lazy" /><p>{[note.photo.people.map(person => person.label).join(", ") || note.photo.caption, formatMemoryDate(note.photo.takenOn), note.photo.place?.label].filter(Boolean).join(" · ")}</p>{note.photo.dateEvidence && <p className="photo-field-hint">התאריך מקובץ התמונה: {formatMemoryDate(rememberedDate(note.photo.dateEvidence.cameraDate || "", "camera")) || "לא נמצא"}. התאריך שהוזן: {formatMemoryDate(rememberedDate(note.photo.dateEvidence.enteredDate || "", "family")) || "לא נמסר"}. התאריך שנבחר: {note.photo.dateEvidence.selected === "camera" ? "התאריך מקובץ התמונה" : note.photo.dateEvidence.selected === "entered" ? "התאריך שהוזן" : "לא ידוע"}.</p>}</div>}
      {note.body && <p className="review-message" dir="auto">{note.body}</p>}<p className="review-author"><bdi>{note.name}</bdi></p><p className="review-date">נשלח {date(note.createdAt)}</p>
      {note.email && <p className="review-date">דוא״ל פרטי ליצירת קשר: <a href={`mailto:${encodeURIComponent(note.email)}`}><bdi dir="ltr">{note.email}</bdi></a></p>}
      {note.reviewedAt && <p className="review-date">הטיפול האחרון בידי <bdi dir="ltr">{note.reviewedBy}</bdi> ·  {date(note.reviewedAt)}</p>}
      <MemoryEditor key={`editor-${note.id}-${note.version}`} id={note.id} scope="submission" version={note.version} name={note.name} body={note.body} photo={note.photo} catalog={catalog} saved={() => { setNotice("השינויים נשמרו."); setRevision(value => value + 1); }} />
      <details className="review-history" open={historyId === note.id} onToggle={event => { const open = event.currentTarget.open; setHistoryId(value => open ? note.id : value === note.id ? "" : value); }}><summary>היסטוריית טיפול</summary>{historyId === note.id && <ReviewHistory key={`${note.id}-${note.version}`} id={note.id} version={note.version} saved={() => { setNotice("הפרטים הקודמים שוחזרו."); setRevision(value => value + 1); }} />}</details>
      <div className="review-actions">{note.status !== "approved" && <button className="review-approve" disabled={!!busy} onClick={() => void review(note, "approve")}>{busy === note.id ? "בשמירה…" : note.status === "pending" ? "אישור" : "פרסום"}</button>}{note.status === "pending" && <button disabled={!!busy} onClick={() => void review(note, "decline")}>דחייה</button>}{note.status === "approved" && <button disabled={!!busy} onClick={() => void review(note, "hide")}>{busy === note.id ? "בשמירה…" : "הסתרה מהלוח"}</button>}</div>
    </article>)}</section>}
    <div className="review-pagination">{page > 0 && <button disabled={loading || !!busy} onClick={() => setPage(value => value - 1)}>העמוד הקודם</button>}{hasMore && <button disabled={loading || !!busy} onClick={() => setPage(value => value + 1)}>העמוד הבא</button>}<button disabled={loading || !!busy} onClick={() => setRevision(value => value + 1)}>רענון</button></div>
    </>}
    <SiteFooter />
  </main>;
}
