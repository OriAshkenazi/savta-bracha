import "./site-pages.css";

export default function SiteFooter() {
  return <footer className="memorial-footer">
    <p>נוצר באהבה באמצעות <a href="https://github.com/brennandecker/openmemorial" target="_blank" rel="noopener noreferrer"><bdi lang="en" dir="ltr">OpenMemorial</bdi></a></p>
    <nav aria-label="מידע על האתר"><a href="/privacy">מדיניות הפרטיות</a><a href="/terms">תנאי השימוש</a><a href="/login">כניסה למשפחה</a></nav>
  </footer>;
}
