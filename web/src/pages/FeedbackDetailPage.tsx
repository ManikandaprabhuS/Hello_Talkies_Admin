import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { FeedbackItem, Kind } from '../../../server/src/schema.ts';
import { apiGet } from '../api.ts';
import { HEADINGS, PATHS, categoryLabel, formatDate, statusLabel } from '../format.ts';

export function FeedbackDetailPage({ kind }: { kind: Kind }) {
  const { id = '' } = useParams();
  const [item, setItem] = useState<FeedbackItem | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    setItem(null);
    setError('');
    apiGet<FeedbackItem>(`/${PATHS[kind]}/${encodeURIComponent(id)}`, abort.signal)
      .then(setItem)
      .catch((err) => {
        if (!abort.signal.aborted) setError(err.message);
      });
    return () => abort.abort();
  }, [kind, id]);

  const d = item?.diagnostics;
  const details: [string, string][] = d
    ? [
        ['App version', [d.app_version, d.build_number && `(${d.build_number})`].filter(Boolean).join(' ')],
        ['Android version', [d.android_version, d.sdk_int && `(API ${d.sdk_int})`].filter(Boolean).join(' ')],
        ['Phone', [d.manufacturer, d.model].filter(Boolean).join(' ')],
        ['Screen size', d.screen ?? ''],
        ['Language', d.locale ?? ''],
      ]
    : [];

  const section = (label: string, value: string | null) =>
    value && (
      <>
        <h2>{label}</h2>
        <p className="pre">{value}</p>
      </>
    );

  return (
    <section>
      <p><Link to={`/${PATHS[kind]}`}>← {HEADINGS[kind]}</Link></p>
      {error && <p className="error" role="alert">{error}</p>}
      {!item && !error && <p className="muted">Loading…</p>}
      {item && (
        <article className="card">
          <p className="muted">
            {item.reference} · {categoryLabel(kind, item.category)} · {statusLabel(kind, item.status)} · {formatDate(item.created_at)}
          </p>
          <h1>{item.title}</h1>
          <p className="pre">{item.description}</p>
          {section('Steps to reproduce', item.steps_to_reproduce)}
          {section('Expected', item.expected_behaviour)}
          {section('What happened instead', item.actual_behaviour)}
          {section('How it would help', item.how_it_helps)}
          <h2>Contact</h2>
          <p>
            {item.contact_name ?? 'No name'}
            {item.contact_email && <> · {item.contact_email}</>}
          </p>
          <h2>Device details</h2>
          {d ? (
            <dl>
              {details.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value || 'Unknown'}</dd></div>
              ))}
            </dl>
          ) : (
            <p className="muted">The creator did not include device details.</p>
          )}
        </article>
      )}
    </section>
  );
}
