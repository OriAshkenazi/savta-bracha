import { useEffect, useState } from "react";
import type { ReviewEvent } from "./reviewApi";
import { formatMemoryDate } from "./memoryMetadata";
import { wallTimeZone } from "./wallSettings";

const descriptions = { approve: "פורסמו", decline: "נדחו", hide: "הוסתר מהלוח", edit: "הזיכרון נערך", restore: "הוחזר ללוח" };
export default function ReviewHistory({ id, scope = "submission", version, saved }: { id: string; scope?: "curated" | "submission"; version?: number; saved?: () => void }) {
  const [page, setPage] = useState(0);
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy,setBusy] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void (async () => {
      const response = await fetch(`/family/api/content/${scope}/${id}/history?page=${page}`, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (response.status === 401 || response.status === 403 || response.redirected) throw new Error("החיבור הסתיים. יש להתחבר מחדש כדי להציג את ההיסטוריה.");
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json")) throw new Error("לא הצלחנו לטעון את ההיסטוריה. אפשר לנסות שוב.");
      const result = await response.json() as { history: ReviewEvent[]; hasMore: boolean };
      if (!controller.signal.aborted) { setEvents(result.history); setHasMore(result.hasMore); }
    })().catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, scope, page, retry]);
  async function restore(event: ReviewEvent) {
    setBusy(event.id);setError("");
    try {const response=await fetch(`/family/api/content/${scope}/${id}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"edit",version,restoreId:event.id})});if(response.redirected)throw new Error("יש להתחבר מחדש.");const result=await response.json() as {error?:string};if(!response.ok)throw new Error(result.error || "לא הצלחנו לשחזר את הפרטים.");saved?.();}catch(error){setError(error instanceof Error ? error.message : "אפשר לנסות שוב.");}finally{setBusy("");}
  }
  return <div className="review-history-content">
    {loading ? <p role="status">ההיסטוריה נטענת…</p> : error ? <div role="alert"><p>{error}</p><button onClick={() => setRetry(value => value + 1)}>ניסיון נוסף</button></div> : events.length === 0 ? <p>עדיין אין החלטות.</p> : <ol>{events.map(event => <li key={event.id}>
      <strong>{event.action === "approve" && ["declined", "hidden"].includes(event.previousStatus) ? "פורסם מחדש" : descriptions[event.action]}</strong>
      {!!event.detailsChanged && <span>הפרטים שונו</span>}
      {event.before && event.after && <details className="review-diff"><summary>הצגת המצב לפני ואחרי השינוי</summary>{(["before","after"] as const).map(side => { const content=event[side]!;return <section key={side}><h3>{side === "before" ? "לפני" : "אחרי"}</h3><p dir="auto">{content.name}</p>{content.body && <p dir="auto">{content.body}</p>}{content.photo && <p>{[content.photo.people.map(p=>p.label).join(", "),formatMemoryDate(content.photo.takenOn),content.photo.place?.label || "המקום לא ידוע"].filter(Boolean).join(" · ")}</p>}</section>;})}{event.action === "edit" && saved && <button disabled={!!busy} onClick={()=>void restore(event)}>{busy === event.id ? "בשחזור…" : "שחזור הפרטים הקודמים"}</button>}</details>}
      <bdi dir="ltr">{event.reviewer}</bdi>
      <time dateTime={event.createdAt}>{new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeStyle: "short", timeZone: wallTimeZone }).format(new Date(event.createdAt))}</time>
    </li>)}</ol>}
    <div className="review-history-pages">{page > 0 && <button disabled={loading} onClick={() => setPage(value => value - 1)}>החלטות חדשות יותר</button>}{hasMore && <button disabled={loading} onClick={() => setPage(value => value + 1)}>החלטות ישנות יותר</button>}</div>
  </div>;
}
