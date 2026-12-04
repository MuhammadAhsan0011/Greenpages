// Server Component. A seller's plain-text description, made readable: one
// paragraph per line and web addresses turned into links. Everything is
// rendered as React text nodes (never raw HTML), so nothing typed into the
// form can inject markup.

const URL_PATTERN = /(https?:\/\/[^\s]+)/g;

function shortUrl(url) {
  const text = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return text.length > 48 ? `${text.slice(0, 47)}…` : text;
}

function linkify(line) {
  return line.split(URL_PATTERN).map((part, index) => {
    // With one capture group, the odd entries are the matched addresses.
    if (index % 2 === 0) return part;
    const url = part.replace(/[.,;:!?)\]]+$/, "");
    return (
      // eslint-disable-next-line react/no-array-index-key
      <span key={index}>
        <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc">
          {shortUrl(url)}
        </a>
        {part.slice(url.length)}
      </span>
    );
  });
}

export default function ProductDescription({ text }) {
  const lines = (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="product-description">
      {lines.map((line, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <p key={index}>{linkify(line)}</p>
      ))}
    </div>
  );
}
