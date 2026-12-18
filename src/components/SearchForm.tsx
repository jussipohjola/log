export function SearchForm({ q, placeholder, children }: { q?: string; placeholder: string; children?: React.ReactNode }) {
  return (
    <form className="search" style={{ marginBottom: 16 }}>
      <input type="search" name="q" defaultValue={q ?? ""} placeholder={placeholder} aria-label="Haku" />
      {children}
      <button className="btn">Hae</button>
    </form>
  );
}
