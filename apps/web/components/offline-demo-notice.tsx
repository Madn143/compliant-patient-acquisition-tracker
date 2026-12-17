export function OfflineDemoNotice() {
  return (
    <aside
      className="mb-6 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm leading-6"
      role="status"
      aria-live="polite"
    >
      <strong>Offline sample preview.</strong> These fictional records are bundled with the web
      app, not fetched from Azure SQL. The preview is read-only. Refresh this page to try the live
      demo again.
    </aside>
  );
}
