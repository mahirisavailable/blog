export function HighlightMatch({
  text,
  query,
}: {
  text: string;
  query: string;
}) {
  const clean = query.trim();
  if (!clean) return <>{text}</>;

  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === clean.toLowerCase() ? (
          <mark
            key={i}
            className="rounded bg-[var(--accent-soft)] px-0.5 text-[var(--text-primary)]"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}
