import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { claimsApi, itemsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { formatDateTime, itemName } from '../../utils/format';
import Photo from '../../components/Photo';
import ErrorBox from '../../components/ErrorBox';

export default function DeskDashboard() {
  const { t, lang } = useLanguage();
  const [stats, setStats] = useState(null);
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [s, q] = await Promise.all([itemsApi.stats(), claimsApi.queue('pending')]);
      setStats(s);
      setQueue(q);
    } catch (err) {
      setError(parseApiError(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards = stats && [
    { label: t('stats.atOffice'), value: stats.atOffice },
    { label: t('stats.pendingClaims'), value: stats.pendingClaims, tone: stats.pendingClaims ? 'warn' : '' },
    { label: t('stats.ready'), value: stats.readyToCollect },
    { label: t('stats.returnedMonth'), value: stats.returnedThisMonth },
  ];

  return (
    <div className="stack">
      <h1>{t('desk.title')}</h1>
      <ErrorBox error={error} onRetry={load} />

      {cards && (
        <div className="stat-grid">
          {cards.map((c) => (
            <div key={c.label} className={`stat ${c.tone}`}>
              <span className="stat-label">{c.label}</span>
              <span className="stat-value">{c.value}</span>
            </div>
          ))}
        </div>
      )}

      <section className="card list-card">
        <div className="list-head">
          <h2>{t('desk.queue')}</h2>
          <span className="muted small">{t('desk.queueHint')}</span>
        </div>
        {queue?.length === 0 && <p className="muted pad">{t('desk.queueEmpty')}</p>}
        <ul>
          {queue?.map((c) => (
            <li key={c._id} className="list-row">
              <Photo path={c.item?.photoPath} category={c.item?.category} alt="" className="thumb-sm" />
              <div className="grow">
                <strong>{c.item ? itemName(c.item, t) : '—'}</strong>
                <div className="muted small">
                  {c.student?.name} · {c.student?.rollNumber} · {formatDateTime(c.createdAt, lang)}
                </div>
                <div className="tag-row">
                  <span className={`tag ${c.photoPath ? 'tag-ok' : ''}`}>{c.photoPath ? t('desk.proofPhoto') : t('desk.proofText')}</span>
                  {c.claimsOnItem > 1 && <span className="tag tag-warn">{t('desk.claimsOnItem', { n: c.claimsOnItem })}</span>}
                </div>
              </div>
              <Link to={`/desk/claims/${c._id}`} className="btn btn-outline btn-sm">{t('desk.review')}</Link>
            </li>
          ))}
        </ul>
      </section>

      {stats?.unclaimedOld > 0 && (
        <section className="card row-between pad-card">
          <div>
            <h2>{t('desk.oldItems', { n: stats.unclaimedOld })}</h2>
            <p className="muted small">{t('desk.oldItemsHint')}</p>
          </div>
          <Link to="/desk/register?old=1" className="btn btn-ghost">{t('desk.seeOld')}</Link>
        </section>
      )}
    </div>
  );
}
