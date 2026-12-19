import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CATEGORIES, STATUSES, type FeedbackItem, type FeedbackPage, type Kind } from '../../../server/src/schema.ts';
import { apiGet } from '../api.ts';
import { HEADINGS, PATHS, categoryLabel, formatDate, statusLabel } from '../format.ts';

export function FeedbackListPage({ kind }: { kind: Kind }) {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const status = params.get('status') ?? '';
  const q = params.get('q') ?? '';

  const [search, setSearch] = useState(q);
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [cursor, setCursor] = useState('');
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    const query = new URLSearchParams(Object.entries({ category, status, q, cursor }).filter(([, v]) => v));
    setLoading(true);
    setError('');
    apiGet<FeedbackPage>(`/${PATHS[kind]}?${query}`, abort.signal)
      .then((page) => {
        if (abort.signal.aborted) return;
        setItems((old) => (cursor ? [...old, ...page.items] : page.items));
        setNextCursor(page.nextCursor);
        setLoading(false);
      })
      .catch((err) => {
        if (abort.signal.aborted) return;
        setError(err.message);
        setLoading(false);
      });
    return () => abort.abort();
  }, [kind, category, status, q, cursor, reload]);

  function restart() {
    setItems([]);
    setCursor('');
    setNextCursor(null);
    setReload((n) => n + 1);
  }

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    restart();
    setParams(next, { replace: true });
  }

  return (
    <section>
      <h1>{HEADINGS[kind]}</h1>
      <form className="filters" onSubmit={(e) => { e.preventDefault(); setFilter('q', search.trim()); }}>
        <input type="search" aria-label="Search title or reference" placeholder="Search title or reference"
          maxLength={80} value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="submit">Search</button>
        <select aria-label="Category" value={category} onChange={(e) => setFilter('category', e.target.value)}>
          <option value="">All categories</option>
          {Object.entries(CATEGORIES[kind]).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setFilter('status', e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(STATUSES[kind]).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <button type="button" className="secondary" onClick={restart}>Refresh</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="muted">{category || status || q ? 'Nothing matches these filters.' : 'Nothing has been sent yet.'}</p>
      )}

      {items.length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Reference</th><th>Title</th><th>Category</th><th>Status</th><th>Sent</th></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="nowrap">{item.reference}</td>
                  <td><Link to={`/${PATHS[kind]}/${item.id}`}>{item.title}</Link></td>
                  <td>{categoryLabel(kind, item.category)}</td>
                  <td>{statusLabel(kind, item.status)}</td>
                  <td className="nowrap">{formatDate(item.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {loading && <p className="muted">Loading…</p>}
      {!loading && nextCursor && (
        <button type="button" className="secondary" onClick={() => setCursor(nextCursor)}>Load more</button>
      )}
    </section>
  );
}
