import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, MessageSquareText } from "lucide-react";
import { wallTimeZone } from "./wallSettings";
import type { WallNote } from "./wallNotes";
import { SubmissionCheck } from "./SubmissionCheck";
import { emptyPhotoDraft, photoFrontNames, photoLocationLabel, maxPhotoBytes, memoryPolicyVersion, rememberedDate, type MemoryCatalog, type PhotoDraft } from "./memoryPhoto";
import { cameraDateFromMetadata, chosenPhotoDate, type DateChoice } from "./photoDateChoice";
import { formatMemoryDate } from "./memoryMetadata";
import PhotoDetailsForm, { PhotoDateFields } from "./PhotoDetailsForm";

export function WrittenNote({ note }: { note: WallNote }) {
  return <article className={`wall-written-note${note.pinned ? " wall-verse" : ""}`}>
    <span className="wall-tape" aria-hidden="true" />
    {note.pinned ? <blockquote><p dir="auto">{note.body}</p><footer><bdi>{note.name}</bdi></footer></blockquote> : <>
      <p className="written-message" dir="auto">{note.body}</p>
      <footer><span className="written-author"><bdi>{note.name}</bdi></span><time dateTime={note.createdAt}>{new Intl.DateTimeFormat("he-IL", { month: "short", day: "numeric", year: "numeric", timeZone: wallTimeZone }).format(new Date(note.createdAt))}</time></footer>
    </>}
  </article>;
}

export function LeaveNote({ submitted, close, catalog, allowPhoto = true }: { submitted: () => void; close: () => void; catalog: MemoryCatalog; allowPhoto?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [stage, setStage] = useState<"choose" | "compose" | "preview">("choose");
  const [kind, setKind] = useState<"note" | "photo">("note");
  const [name, setName] = useState(""); const [body, setBody] = useState("");
  const [website, setWebsite] = useState(""); const [email, setEmail] = useState(""); const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const [token, setToken] = useState(""); const [verificationAttempt, setVerificationAttempt] = useState(0);
  const [sent, setSent] = useState(false); const [notified, setNotified] = useState(false);
  const [photo, setPhoto] = useState<File>(); const [photoDetails, setPhotoDetails] = useState<PhotoDraft>({ ...emptyPhotoDraft });
  const [preview, setPreview] = useState(""); const [previewError, setPreviewError] = useState(false);
  const [cameraDate, setCameraDate] = useState(""); const [enteredDate, setEnteredDate] = useState("");
  const [dateChoice, setDateChoice] = useState<DateChoice | "">(""); const [readingDate, setReadingDate] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const isPhoto = kind === "photo";
  const confirmedDate = chosenPhotoDate(cameraDate, enteredDate, dateChoice);
  const selectedPhoto: PhotoDraft = { ...photoDetails, ...(confirmedDate || {}) };
  useEffect(() => {
    if (!photo) { setPreview(""); setReadingDate(false); return; }
    let active = true; const url = URL.createObjectURL(photo); setPreview(url); setPreviewError(false); setReadingDate(true);
    void (async () => {
      const { parse } = await import("exifr");
      const info = await parse(photo, { pick: ["DateTimeOriginal", "CreateDate"], reviveValues: false, gps: false, xmp: false, iptc: false, icc: false });
      if (active) setCameraDate(cameraDateFromMetadata(info));
    })().catch(() => { if (active) setCameraDate(""); }).finally(() => { if (active) setReadingDate(false); });
    return () => { active = false; URL.revokeObjectURL(url); };
  }, [photo]);
  useEffect(() => {
    const element = dialog.current!; const focused = document.activeElement as HTMLElement | null; const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; element.showModal();
    return () => { element.close(); document.body.style.overflow = overflow; if (focused?.isConnected) focused.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    dialog.current?.scrollTo({ top: 0 });
    dialog.current?.querySelector<HTMLElement>(sent ? ".note-thanks h3" : "#note-dialog-title")?.focus({ preventScroll: true });
  }, [stage, sent]);
  function choosePhoto(files: FileList | null) {
    if (!files?.length) return;
    if (files.length !== 1 || !files[0].size || files[0].size > maxPhotoBytes) { setError("אפשר לבחור תמונה אחת בגודל של עד 10 מ״ב."); return; }
    setError(""); setCameraDate(""); setDateChoice(""); setPhoto(files[0]);
  }
  function advance(event: FormEvent) {
    event.preventDefault(); setError("");
    if (!name.trim()) { setError("נא למלא שם."); return; }
    if (isPhoto && !photo) { setError("נא לבחור תמונה אחת."); return; }
    if (!isPhoto && !body.trim()) { setError("נא לכתוב זיכרון."); return; }
    if (isPhoto && (readingDate || !confirmedDate)) { setError(readingDate ? "התאריך שבתמונה עדיין בבדיקה." : "יש לבחור בתאריך מהתמונה, להזין תאריך אחר או לסמן שהתאריך לא ידוע."); return; }
    setStage("preview");
  }
  async function share(event: FormEvent) {
    event.preventDefault(); if (busy || !token || !consent || isPhoto && (!photo || !confirmedDate)) return;
    setBusy(true); setError("");
    try {
      const memory = JSON.stringify({ name, body, website, token, email, consent, policyVersion: memoryPolicyVersion, ...(isPhoto ? { photo: selectedPhoto } : {}) });
      const form = new FormData(); if (isPhoto && photo) { form.set("memory", memory); form.set("photo", photo); }
      const response = await fetch("/api/notes", { method: "POST", ...(isPhoto ? { body: form } : { headers: { "Content-Type": "application/json" }, body: memory }), signal: AbortSignal.timeout(60000) });
      const result = await response.json() as { submitted?: boolean; notified?: boolean; error?: string };
      if (!response.ok || !result.submitted) throw new Error(result.error || "לא הצלחנו לאשר שהזיכרון התקבל. אפשר לנסות שוב.");
      setNotified(result.notified === true); setSent(true);
    } catch (error) {
      setError(error instanceof Error && error.name !== "TimeoutError" ? error.message : "לא הצלחנו לאשר שהזיכרון התקבל. הטיוטה עדיין כאן, ואפשר לנסות שוב בעוד רגע.");
      setToken(""); setVerificationAttempt(value => value + 1);
    } finally { setBusy(false); }
  }
  const people = photoFrontNames(photoDetails, catalog);
  const caption = people.join(", ") || photoDetails.caption.trim() || `תמונה מאת ${name.trim()}`;
  const location = photoLocationLabel(photoDetails, catalog);
  const shownDate = confirmedDate?.date ? formatMemoryDate(rememberedDate(confirmedDate.date, confirmedDate.dateSource)) : "התאריך לא ידוע";
  return <dialog ref={dialog} className={`note-dialog memory-intake memory-stage-${stage}`} aria-labelledby="note-dialog-title" onCancel={event => { event.preventDefault(); if (!busy) close(); }} onClick={event => { if (event.target === event.currentTarget && !busy) close(); }}>
    <div className="note-dialog-heading"><h2 id="note-dialog-title" tabIndex={-1}>{stage === "preview" && !sent ? "תצוגה מקדימה של הזיכרון" : "שיתוף זיכרון"}</h2><button aria-label="סגירת הטופס" onClick={close} disabled={busy}>×</button></div>
    {sent ? <div className="note-thanks" role="status"><h3 tabIndex={-1}>תודה על השיתוף.</h3><p>{notified ? "המשפחה קיבלה הודעה על הזיכרון." : "הזיכרון נשלח למשפחה לבדיקה."} לאחר האישור, הזיכרון יופיע בלוח.</p><button className="note-submit" onClick={submitted}>סיום</button></div> : stage === "choose" ? <div className="memory-kind-choice"><p>מה תרצו לשתף?</p><button onClick={() => { setKind("note"); setError(""); setStage("compose"); }}><MessageSquareText aria-hidden="true" /><span>שיתוף זיכרון כתוב<small>זיכרון במילים שלכם</small></span></button>{allowPhoto && <button onClick={() => { setKind("photo"); setError(""); setStage("compose"); }}><Camera aria-hidden="true" /><span>שיתוף תמונה<small>תמונה אחת, עם אפשרות להוסיף זיכרון</small></span></button>}</div> : stage === "compose" ? <form onSubmit={advance}>
      <button className="memory-step-back" type="button" onClick={() => { setError(""); setStage("choose"); }}>→ שינוי סוג הזיכרון</button>
      <label htmlFor="note-name">השם שלכם</label><input id="note-name" dir={name ? "auto" : "rtl"} name="name" autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} required />
      {isPhoto && <>
        <input ref={fileInput} className="photo-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={event => choosePhoto(event.target.files)} />
        {!photo ? <button className="photo-add" type="button" onClick={() => fileInput.current?.click()}>＋ בחירת תמונה</button> : <div className="memory-photo-attachment">{preview && !previewError ? <img className="memory-photo-preview" src={preview} alt="התמונה שנבחרה" onError={() => setPreviewError(true)} /> : <p className="photo-field-hint">התמונה צורפה. עותק לתצוגה יוכן בעת השליחה.</p>}<div className="photo-attachment-actions"><bdi>{photo.name}</bdi><button type="button" onClick={() => fileInput.current?.click()}>החלפת תמונה</button><button type="button" onClick={() => { setPhoto(undefined); setCameraDate(""); setDateChoice(""); if (fileInput.current) fileInput.current.value = ""; }}>הסרה</button></div></div>}
        <p className="photo-field-hint">תמונה אחת עד 10 מ״ב. הפורמטים הנתמכים הם <bdi dir="ltr">JPEG, PNG, WebP, HEIC</bdi>.</p>
          <PhotoDetailsForm value={photoDetails} change={setPhotoDetails} catalog={catalog} showDate={false} />
          <fieldset className="memory-date-confirm"><legend>איזה תאריך יופיע עם התמונה?</legend><p className="photo-field-hint" role="status">{!photo ? "בחרו תמונה כדי לקרוא את התאריך ששמור בה." : readingDate ? "התאריך שבתמונה בבדיקה…" : cameraDate ? `התאריך שנמצא בתמונה: ${formatMemoryDate(rememberedDate(cameraDate, "camera"))}` : "לא נמצא תאריך בתמונה."}</p>
            {cameraDate && <label className="memory-date-option"><input type="radio" name="photo-date-choice" value="camera" checked={dateChoice === "camera"} onChange={() => setDateChoice("camera")} /><span>שימוש בתאריך מהתמונה: {formatMemoryDate(rememberedDate(cameraDate, "camera"))}</span></label>}
            <label className="memory-date-option"><input type="radio" name="photo-date-choice" value="entered" checked={dateChoice === "entered"} onChange={() => setDateChoice("entered")} /><span>הזנת תאריך אחר</span></label>
            <div className="memory-entered-date"><PhotoDateFields value={enteredDate} change={value => { setEnteredDate(value); setDateChoice("entered"); }} /><p className="photo-field-hint">אפשר לציין רק שנה ולהשאיר את החודש או היום ריקים.</p></div>
            <label className="memory-date-option"><input type="radio" name="photo-date-choice" value="unknown" checked={dateChoice === "unknown"} onChange={() => { setDateChoice("unknown"); if (enteredDate && !rememberedDate(enteredDate, "family")) setEnteredDate(""); }} /><span>התאריך לא ידוע</span></label>
          </fieldset>
      </>}
      <label htmlFor="note-body">{isPhoto ? "זיכרון בגב התמונה (רשות)" : "הזיכרון שלכם"}</label><textarea id="note-body" dir={body ? "auto" : "rtl"} name="body" rows={4} placeholder={isPhoto ? "כתבו זיכרון שתרצו להוסיף לגב התמונה…" : "מה תרצו לזכור?"} maxLength={1000} value={body} onChange={event => setBody(event.target.value)} required={!isPhoto} />{isPhoto && <p className="photo-field-hint">הזיכרון מופיע בגב התמונה. השמות מופיעים בחזית.</p>}
      <label htmlFor="note-email">כתובת דוא״ל <span>(רשות, תישאר פרטית)</span></label><input id="note-email" name="email" type="email" dir="ltr" autoComplete="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /><p className="photo-field-hint">כדי שהמשפחה תוכל לפנות אליכם אם יהיו שאלות.</p>
      {error && <p className="note-error" role="alert">{error}</p>}<button className="note-submit" type="submit" disabled={isPhoto && (!photo || readingDate)}>תצוגה מקדימה</button>
    </form> : <form onSubmit={share}>
      <button className="memory-step-back" type="button" disabled={busy} onClick={() => { setError(""); setStage("compose"); }}>→ חזרה לעריכה</button>
      {isPhoto ? <div className="memory-card-preview"><section aria-label="חזית התמונה"><h3>חזית · שמות</h3><figure className="memory-preview-front">{preview && !previewError ? <img src={preview} alt={caption} /> : <div className="memory-preview-placeholder">התמונה שלכם</div>}<figcaption><bdi>{caption}</bdi><span aria-hidden="true">…</span></figcaption></figure></section><section aria-label="גב התמונה"><h3>גב · זיכרון ופרטים</h3><div className="memory-preview-back"><h4 dir="auto">{caption}</h4>{body.trim() && <p dir="auto">{body}</p>}<p className="memory-preview-credit">שיתוף מאת <bdi>{name.trim()}</bdi></p><dl>{people.length > 0 && <><dt>אנשים</dt><dd>{people.join(", ")}</dd></>}<dt>תאריך</dt><dd>{shownDate}</dd><dt>מקום</dt><dd dir="auto">{location || "המקום לא ידוע"}</dd></dl></div></section></div> : <div className="memory-preview-note"><WrittenNote note={{ id: "preview", name: name.trim(), body: body.trim(), createdAt: new Date().toISOString(), pinned: false }} /></div>}
      <input className="note-honey" aria-hidden="true" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={event => setWebsite(event.target.value)} />
      <p className="note-public">הזיכרון יישאר פרטי עד לאישור המשפחה. השם שלכם יופיע לצדו. השליחה מהווה הסכמה ל<a href="/terms" target="_blank" rel="noopener noreferrer">תנאי השימוש</a>. אפשר לעיין גם ב<a href="/privacy" target="_blank" rel="noopener noreferrer">מדיניות הפרטיות</a>.</p>
      <label className="memory-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} required disabled={busy} /><span>{isPhoto ? "יש לי רשות לשתף ולהציג בלוח את התמונה והזיכרון המצורף." : "יש לי רשות לשתף ולהציג את הזיכרון בלוח."}</span></label>
      <SubmissionCheck key={verificationAttempt} onToken={setToken} />
      {error && <p className="note-error" role="alert">{error}</p>}<button className="note-submit" type="submit" disabled={busy || !token || !consent}>{busy ? "בשליחה…" : "שליחה למשפחה"}</button>
    </form>}
  </dialog>;
}
