import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { boardApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { AREAS } from '../../constants/options';
import { itemName, weekLabel } from '../../utils/format';
import useDebounce from '../../hooks/useDebounce';
import Photo from '../../components/Photo';
import ErrorBox from '../../components/ErrorBox';

// Categories offered as quick filter chips (the rest are under "All").
const CHIPS = ['phone', 'earphones', 'bottle', 'id_card', 'keys', 'bag'];

export default function BoardPage() {
  const { t, lang } = useLanguage();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [area, setArea] = useState('');
  const q = useDebounce(search);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const latest = useRef(0); // ignore answers to older searches

  const load = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (q.trim()) params.q = q.trim();
      if (category) params.category = category;
      if (area) params.area = area;
      const data = await boardApi.list(params);
      if (id === latest.current) setItems(data);
    } catch (err) {
      if (id === latest.current) setError(parseApiError(err));
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [q, category, area]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="stack">
      <h1>{t('board.title')}</h1>

      <label className="search">
        <span className="sr-only">{t('board.searchLabel')}</span>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('board.search')} />
      </label>

      <div className="chips" role="group" aria-label={t('log.what')}>
        <button type="button" className={`chip ${category === '' ? 'on' : ''}`} onClick={() => setCategory('')}>{t('common.all')}</button>
        {CHIPS.map((c) => (
          <button key={c} type="button" className={`chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>
            {t(`category.${c}`)}
          </button>
        ))}
      </div>

      <select className="select" value={area} onChange={(e) => setArea(e.target.value)} aria-label={t('log.where')}>
        <option value="">{t('board.allAreas')}</option>
        {AREAS.map((a) => <option key={a} value={a}>{t(`area.${a}`)}</option>)}
      </select>

      <ErrorBox error={error} onRetry={load} />

      {!error && !loading && items.length === 0 && <p className="empty">{t('board.empty')}</p>}

      <ul className={`card-grid ${loading ? 'is-loading' : ''}`}>
        {items.map((item) => (
          <li key={item._id}>
            <Link to={`/board/${item._id}/claim`} className="item-card">
              <Photo path={item.photoPath} hidden={item.photoHidden} category={item.category} alt={itemName(item, t)} />
              <span className="item-card-body">
                <strong>{itemName(item, t)}</strong>
                <span className="muted small">
                  {t(`area.${item.area}`)} · {weekLabel(item.foundWeek, t, lang)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {loading && items.length === 0 && <p className="muted center">{t('common.loading')}</p>}
      <p className="muted small center">{t('board.hint')}</p>
    </div>
  );
}
