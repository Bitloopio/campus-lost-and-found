import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { itemsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { AREAS, CATEGORIES, COLOURS } from '../../constants/options';
import { formatDateTime, itemName, toLocalInput } from '../../utils/format';
import usePhotoPicker from '../../hooks/usePhotoPicker';
import Photo from '../../components/Photo';
import StatusBadge from '../../components/StatusBadge';
import ErrorBox from '../../components/ErrorBox';

// Turn the API item into form values.
function toForm(item) {
  return {
    category: item.category,
    area: item.area,
    colour: item.colour,
    title: item.title || '',
    description: item.description || '',
    photoPublic: item.photoPublic,
    foundAt: toLocalInput(item.foundAt),
    exactSpot: item.hidden?.exactSpot || '',
    brand: item.hidden?.brand || '',
    marks: item.hidden?.marks || '',
  };
}

export default function ItemDetailPage() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const photo = usePhotoPicker();

  const [record, setRecord] = useState(null); // { item, claims }
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [disposeNote, setDisposeNote] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await itemsApi.get(id);
      setRecord(data);
      setForm(toForm(data.item));
    } catch (err) {
      setError(parseApiError(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (name) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [name]: value }));
    setSavedMsg(false);
  };

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await itemsApi.update(id, { ...form, photoPublic: String(form.photoPublic), foundAt: new Date(form.foundAt).toISOString() }, photo.file);
      photo.clear();
      await load();
      setSavedMsg(true);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  }

  async function dispose() {
    setError(null);
    try {
      await itemsApi.dispose(id, disposeNote);
      await load();
    } catch (err) {
      setError(parseApiError(err));
    }
  }

  if (!record) {
    return <div className="stack"><Link to="/desk/register" className="back-link">← {t('nav.register')}</Link><ErrorBox error={error} onRetry={load} />{!error && <p className="muted">{t('common.loading')}</p>}</div>;
  }

  const { item, claims } = record;
  const locked = item.status === 'returned' || item.status === 'disposed';

  return (
    <div className="stack">
      <Link to="/desk/register" className="back-link">← {t('nav.register')}</Link>
      <div className="row-between wrap">
        <h1>{itemName(item, t)}</h1>
        <StatusBadge status={item.status} />
      </div>
      <p className="muted">
        {t('item.found')}: {formatDateTime(item.foundAt, lang)} · {t('item.collectedBy')}: {item.collectedBy?.name || '—'}
      </p>
      {item.status === 'returned' && item.returnedTo && (
        <div className="success">
          {t('item.returnedTo', {
            name: item.returnedTo.student?.name || '—', roll: item.returnedTo.rollNumber,
            date: formatDateTime(item.returnedTo.at, lang), by: item.returnedTo.by?.name || '—',
          })}
        </div>
      )}
      <ErrorBox error={error} />

      <form className="two-col" onSubmit={save}>
        <section className="card pad-card stack-sm">
          <h2>{t('item.public')}</h2>
          <div className="photo-row">
            {photo.preview ? <img src={photo.preview} alt="" className="photo thumb-lg" /> : <Photo path={item.photoPath} category={item.category} alt="" className="thumb-lg" />}
            <label className="btn btn-outline btn-sm">
              {t('item.changePhoto')}
              <input type="file" accept="image/*" className="sr-only" onChange={photo.pick} />
            </label>
          </div>
          {photo.error && <small className="field-error">{photo.error}</small>}
          <label className="switch-row"><span><strong>{t('log.showPhoto')}</strong></span><input type="checkbox" checked={form.photoPublic} onChange={set('photoPublic')} /></label>
          <div className="grid-2">
            <label className="field"><span>{t('log.what')}</span>
              <select value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}</select></label>
            <label className="field"><span>{t('log.where')}</span>
              <select value={form.area} onChange={set('area')}>{AREAS.map((a) => <option key={a} value={a}>{t(`area.${a}`)}</option>)}</select></label>
            <label className="field"><span>{t('log.colour')}</span>
              <select value={form.colour} onChange={set('colour')}>
                {[...COLOURS.map((c) => c.key), 'other'].map((c) => <option key={c} value={c}>{t(`colour.${c}`)}</option>)}
              </select></label>
            <label className="field"><span>{t('log.foundAt')}</span>
              <input type="datetime-local" value={form.foundAt} max={toLocalInput()} onChange={set('foundAt')} /></label>
          </div>
          <label className="field"><span>{t('log.name')}</span><input value={form.title} onChange={set('title')} maxLength={60} /></label>
          <label className="field"><span>{t('log.description')}</span><input value={form.description} onChange={set('description')} maxLength={300} /></label>
        </section>

        <section className="card pad-card stack-sm hidden-box">
          <h2>{t('item.hidden')}</h2>
          <label className="field"><span>{t('log.exactSpot')}</span><input value={form.exactSpot} onChange={set('exactSpot')} maxLength={120} /></label>
          <label className="field"><span>{t('log.brand')}</span><input value={form.brand} onChange={set('brand')} maxLength={60} /></label>
          <label className="field"><span>{t('review.marks')}</span><textarea rows={3} value={form.marks} onChange={set('marks')} maxLength={300} /></label>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={saving || locked}>{saving ? t('common.saving') : t('item.save')}</button>
            {savedMsg && <span className="ok-text">{t('item.saved')}</span>}
          </div>
        </section>
      </form>

      <section className="card list-card">
        <h2>{t('item.claims')}</h2>
        {claims.length === 0 && <p className="muted pad">{t('item.noClaims')}</p>}
        <ul>
          {claims.map((c) => (
            <li key={c._id} className="list-row">
              <div className="grow">
                <strong>{c.student?.name} · {c.student?.rollNumber}</strong>
                <div className="muted small">{formatDateTime(c.createdAt, lang)}{c.rejectReason ? ` · ${c.rejectReason}` : ''}</div>
              </div>
              <StatusBadge status={c.status} kind="claim" />
              {c.status === 'pending' && <Link to={`/desk/claims/${c._id}`} className="btn btn-outline btn-sm">{t('desk.review')}</Link>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card list-card">
        <h2>{t('item.history')}</h2>
        <ol className="history">
          {item.history.map((h, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <li key={i}>
              <span className="muted small">{formatDateTime(h.at, lang)}</span> {t(`history.${h.action}`)}
              {h.by?.name ? ` · ${h.by.name}` : ''}{h.note ? ` · ${h.note}` : ''}
            </li>
          ))}
        </ol>
      </section>

      {item.status === 'available' && (
        <section className="card pad-card stack-sm">
          <h2>{t('item.dispose')}</h2>
          <p className="muted small">{t('item.disposeHelp')}</p>
          <div className="row wrap">
            <input className="grow" value={disposeNote} onChange={(e) => setDisposeNote(e.target.value)} placeholder={t('item.disposeNote')} maxLength={200} aria-label={t('item.disposeNote')} />
            <button type="button" className="btn btn-danger-outline" onClick={dispose}>{t('item.dispose')}</button>
          </div>
        </section>
      )}
    </div>
  );
}
