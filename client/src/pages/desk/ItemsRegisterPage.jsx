import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { itemsApi, usersApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { AREAS, ITEM_STATUSES } from '../../constants/options';
import { formatDate, formatDateTime, itemName } from '../../utils/format';
import useDebounce from '../../hooks/useDebounce';
import Photo from '../../components/Photo';
import StatusBadge from '../../components/StatusBadge';
import ErrorBox from '../../components/ErrorBox';

const PAGE_SIZE = 20;
const SIXTY_DAYS_MS = 60 * 24 * 60 * 60 * 1000;

// "Returned to" column: who has the item now.
function ReturnedCell({ item }) {
  const { t, lang } = useLanguage();
  if (item.status === 'returned' && item.returnedTo) {
    return (
      <div>
        <strong>{item.returnedTo.student?.name} · {item.returnedTo.rollNumber}</strong>
        <div className="muted small">{t('reg.handedBy', { date: formatDateTime(item.returnedTo.at, lang), name: item.returnedTo.by?.name || '—' })}</div>
      </div>
    );
  }
  if (item.status === 'ready_to_collect' && item.approvedClaim?.student) {
    return <span className="muted small">{t('reg.approvedFor', { name: `${item.approvedClaim.student.name}, ${item.approvedClaim.student.rollNumber}` })}</span>;
  }
  if (item.status === 'disposed') {
    return <span className="muted small">{t('reg.disposedOn', { date: formatDate(item.disposal?.at, lang) })}{item.disposal?.note ? ` · ${item.disposal.note}` : ''}</span>;
  }
  if (item.pendingClaims > 0) return <span className="tag tag-warn">{t('reg.pending', { n: item.pendingClaims })}</span>;
  return <span className="muted">—</span>;
}

export default function ItemsRegisterPage() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const oldOnly = searchParams.get('old') === '1';

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(oldOnly ? 'available' : '');
  const [area, setArea] = useState('');
  const [collector, setCollector] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounce(search);

  const [collectors, setCollectors] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    usersApi.staff().then((s) => setCollectors(s.filter((u) => u.role === 'collector'))).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const id = ++latest.current;
    setError(null);
    try {
      const params = { page, limit: PAGE_SIZE };
      if (q.trim()) params.q = q.trim();
      if (status) params.status = status;
      if (area) params.area = area;
      if (collector) params.collector = collector;
      if (oldOnly) params.to = new Date(Date.now() - SIXTY_DAYS_MS).toISOString();
      const result = await itemsApi.register(params);
      if (id === latest.current) setData(result);
    } catch (err) {
      if (id === latest.current) setError(parseApiError(err));
    }
  }, [q, status, area, collector, page, oldOnly]);

  useEffect(() => {
    load();
  }, [load]);

  // Any filter change starts again at page 1.
  const filter = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  async function exportCsv() {
    setExporting(true);
    try {
      const blob = await itemsApi.exportCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lost-and-found-register-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="stack">
      <div className="row-between wrap">
        <div>
          <h1>{t('reg.title')}{oldOnly ? ` · ${t('reg.oldOnly')}` : ''}</h1>
          <p className="muted">{t('reg.sub')}</p>
        </div>
        <div className="row">
          <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>{t('reg.export')}</button>
          <Link to="/log" className="btn btn-primary">{t('reg.add')}</Link>
        </div>
      </div>

      <div className="toolbar">
        <input type="search" className="grow" value={search} onChange={filter(setSearch)} placeholder={t('reg.search')} aria-label={t('reg.search')} />
        <select value={status} onChange={filter(setStatus)} aria-label={t('reg.col.status')}>
          <option value="">{t('reg.allStatuses')}</option>
          {ITEM_STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </select>
        <select value={area} onChange={filter(setArea)} aria-label={t('log.where')}>
          <option value="">{t('reg.allAreas')}</option>
          {AREAS.map((a) => <option key={a} value={a}>{t(`area.${a}`)}</option>)}
        </select>
        <select value={collector} onChange={filter(setCollector)} aria-label={t('reg.col.collector')}>
          <option value="">{t('reg.allCollectors')}</option>
          {collectors.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
      </div>

      <ErrorBox error={error} onRetry={load} />

      <div className="card table-card">
        <div className="table-scroll">
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: '27%' }}>{t('reg.col.item')}</th>
                <th scope="col" style={{ width: '20%' }}>{t('reg.col.found')}</th>
                <th scope="col" style={{ width: '13%' }}>{t('reg.col.collector')}</th>
                <th scope="col" style={{ width: '14%' }}>{t('reg.col.status')}</th>
                <th scope="col" style={{ width: '26%' }}>{t('reg.col.returned')}</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((item) => (
                <tr key={item._id} className="clickable" onClick={() => navigate(`/desk/items/${item._id}`)}>
                  <th scope="row">
                    <Link to={`/desk/items/${item._id}`} className="item-cell" onClick={(e) => e.stopPropagation()}>
                      <Photo path={item.photoPath} category={item.category} alt="" className="thumb-sm" />
                      <span>
                        <strong>{itemName(item, t)}</strong>
                        <span className="muted small block">
                          {t(`category.${item.category}`)} · {t(`colour.${item.colour}`)}{item.hidden?.brand ? ` · ${item.hidden.brand}` : ''}
                        </span>
                      </span>
                    </Link>
                  </th>
                  <td>
                    {t(`area.${item.area}`)}{item.hidden?.exactSpot ? `, ${item.hidden.exactSpot}` : ''}
                    <span className="muted small block">{formatDateTime(item.foundAt, lang)}</span>
                  </td>
                  <td>{item.collectedBy?.name || '—'}</td>
                  <td><StatusBadge status={item.status} /></td>
                  <td><ReturnedCell item={item} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && data.items.length === 0 && <p className="muted pad center">{t('reg.empty')}</p>}
        {!data && !error && <p className="muted pad center">{t('common.loading')}</p>}
      </div>

      {data && data.pagination.totalPages > 1 && (
        <div className="row-between">
          <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('reg.prev')}</button>
          <span className="muted small">{t('reg.page', { page: data.pagination.page, pages: data.pagination.totalPages, total: data.pagination.total })}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>{t('reg.next')}</button>
        </div>
      )}
    </div>
  );
}
