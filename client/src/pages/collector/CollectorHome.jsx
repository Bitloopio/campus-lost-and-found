import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { itemsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatDateTime, formatTime, isToday, itemName } from '../../utils/format';
import Photo from '../../components/Photo';
import StatusBadge from '../../components/StatusBadge';
import ErrorBox from '../../components/ErrorBox';
import CategoryIcon from '../../components/CategoryIcon';

function ItemRow({ item, today }) {
  const { t, lang } = useLanguage();
  return (
    <li className="list-row">
      <Photo path={item.photoPath} category={item.category} alt="" className="thumb-sm" />
      <div className="grow">
        <strong>{itemName(item, t)}</strong>
        <div className="muted small">
          {t(`area.${item.area}`)} · {today ? formatTime(item.foundAt, lang) : formatDateTime(item.foundAt, lang)}
          {!item.photoPublic && ` · ${t('collector.hiddenPhoto')}`}
        </div>
      </div>
      <StatusBadge status={item.status} />
    </li>
  );
}

export default function CollectorHome() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await itemsApi.mine());
    } catch (err) {
      setError(parseApiError(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const today = (items || []).filter((i) => isToday(i.foundAt));
  const earlier = (items || []).filter((i) => !isToday(i.foundAt)).slice(0, 10);

  return (
    <div className="narrow stack">
      <div>
        <h1>{t('collector.hi', { name: user.name.split(' ')[0] })}</h1>
        <p className="muted">{t('collector.role')}</p>
      </div>

      <Link to="/log" className="big-action">
        <span className="big-action-icon"><CategoryIcon name="camera" size={30} color="#fff" /></span>
        <span>
          <strong>{t('collector.logBig')}</strong>
          <span className="big-action-sub">{t('collector.logSub')}</span>
        </span>
      </Link>

      <div className="note">{t('collector.auto')}</div>

      <ErrorBox error={error} onRetry={load} />

      <section className="card list-card">
        <h2>{t('collector.today')} · {today.length}</h2>
        {items && today.length === 0 && <p className="muted pad">{t('collector.none')}</p>}
        <ul>{today.map((i) => <ItemRow key={i._id} item={i} today />)}</ul>
      </section>

      {earlier.length > 0 && (
        <section className="card list-card">
          <h2>{t('collector.earlier')}</h2>
          <ul>{earlier.map((i) => <ItemRow key={i._id} item={i} />)}</ul>
        </section>
      )}
    </div>
  );
}
