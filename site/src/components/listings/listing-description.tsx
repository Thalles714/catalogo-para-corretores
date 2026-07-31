/** Safe plain-text description — preserves paragraph breaks, no HTML. */
export function ListingDescription({
  text,
  title = "Descrição",
}: {
  text: string | null;
  title?: string;
}) {
  if (!text?.trim()) return null;

  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return null;

  return (
    <section
      aria-labelledby="listing-desc-title"
      className="border-t border-line pt-10 sm:pt-12"
    >
      <h2
        id="listing-desc-title"
        className="font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl"
      >
        {title}
      </h2>
      <div className="mt-5 max-w-3xl space-y-5 text-base leading-relaxed text-ink-muted sm:text-lg">
        {paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 48)} className="whitespace-pre-wrap">
            {paragraph}
          </p>
        ))}
      </div>
    </section>
  );
}
