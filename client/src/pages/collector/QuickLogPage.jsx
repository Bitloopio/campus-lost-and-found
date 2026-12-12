import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { itemsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AREAS, CATEGORIES, COLOURS, VALUABLE_CATEGORIES } from '../../constants/options';
import { formatDateTime, toLocalInput } from '../../utils/format';
import usePhotoPicker from '../../hooks/usePhotoPicker';
import CategoryIcon from '../../components/CategoryIcon';
import ErrorBox from '../../components/ErrorBox';

const EMPTY = {
  category: '', area: '', colour: '', marks: '',
  // desk-only extras
  title: '', description: '', exactSpot: '', brand: '', foundAt: '',
};

// Quick log: built for collectors on a phone. Tap, don't type.
// Desk staff use the same screen and get a "More details" section.
export default function QuickLogPage() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const isDesk = user.role === 'desk';
  const photo = usePhotoPicker();

  const [values, setValues] = useState(EMPTY);
  const [photoPublic, setPhotoPublic] = useState(true);
  const [photoPublicTouched, setPhotoPublicTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // The clock shown as "saved automatically" keeps up while the form is open.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  function set(name, value) {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
    // Valuables hide their photo by default, unless someone already chose.
    if (name === 'category' && !photoPublicTouched) setPhotoPublic(!VALUABLE_CATEGORIES.includes(value));
  }

  async function handleSave() {
    const errs = {};
    if (!values.category) errs.category = t('log.needWhat');
    if (!values.area) errs.area = t('log.needWhere');
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      await itemsApi.create(
        {
          ...values,
          colour: values.colour || 'other',
          photoPublic: String(photoPublic),
          foundAt: isDesk && values.foundAt ? new Date(values.foundAt).toISOString() : undefined,
        },
        photo.file
      );
      setSaved(true);
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setValues(EMPTY);
    setPhotoPublicTouched(false);
    setPhotoPublic(true);
    photo.clear();
    setSaved(false);
    setNow(new Date());
  }

  if (saved) {
    return (
      <div className="narrow stack center">
        <div className="saved-tick" aria-hidden="true">✓</div>
        <h1>{t('log.saved')}</h1>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={reset}>{t('log.another')}</button>
        <Link to={isDesk ? '/desk/register' : '/collector'} className="btn btn-ghost btn-lg btn-block">{t('nav.home')}</Link>
      </div>
    );
  }

  return (
    <div className="narrow stack">
      <h1>{t('log.title')}</h1>
      <ErrorBox error={formError} />

      {/* Photo: on phones, capture="environment" opens the back camera directly. */}
      <div className="photo-row">
        {photo.preview ? (
          <img src={photo.preview} alt="" className="photo thumb-lg" />
        ) : (
          <div className="photo photo-empty thumb-lg"><CategoryIcon name="camera" size={28} /></div>
        )}
        <div className="stack-sm">
          {photo.file && <span className="ok-text">{t('log.photoReady')}</span>}
          <label className="btn btn-outline">
            {photo.file ? t('log.retake') : t('log.takePhoto')}
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={photo.pick} />
          </label>
          <small className="muted">{t('log.photoHint')}</small>
        </div>
      </div>
      {photo.error && <small className="field-error">{photo.error}</small>}

      <div className="auto-strip">
        <span><strong>{t('log.time')}:</strong> {formatDateTime(now, lang)}</span>
        <span><strong>{t('log.by')}:</strong> {user.name}</span>
        <span>{t('log.auto')}</span>
      </div>

      <fieldset className="tiles-group">
        <legend>{t('log.what')}</legend>
        <div className="tiles tiles-4">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className={`tile ${values.category === c ? 'on' : ''}`} aria-pressed={values.category === c} onClick={() => set('category', c)}>
              <CategoryIcon name={c} />
              <span>{t(`category.${c}`)}</span>
            </button>
          ))}
        </div>
        {errors.category && <small className="field-error">{errors.category}</small>}
      </fieldset>

      <fieldset className="tiles-group">
        <legend>{t('log.where')}</legend>
        <div className="tiles tiles-3">
          {AREAS.map((a) => (
            <button key={a} type="button" className={`tile tile-text ${values.area === a ? 'on' : ''}`} aria-pressed={values.area === a} onClick={() => set('area', a)}>
              {t(`area.${a}`)}
            </button>
          ))}
        </div>
        {errors.area && <small className="field-error">{errors.area}</small>}
      </fieldset>

      <fieldset className="tiles-group">
        <legend>{t('log.colour')}</legend>
        <div className="swatches">
          {COLOURS.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`swatch ${values.colour === c.key ? 'on' : ''}`}
              style={{ background: c.swatch }}
              aria-label={t(`colour.${c.key}`)}
              aria-pressed={values.colour === c.key}
              title={t(`colour.${c.key}`)}
              onClick={() => set('colour', c.key)}
            />
          ))}
        </div>
      </fieldset>

      <label className="field">
        <span>{t('log.special')} <small className="muted">· {t('log.specialHint')}</small></span>
        <input value={values.marks} onChange={(e) => set('marks', e.target.value)} placeholder={t('log.specialPh')} maxLength={300} />
      </label>

      <label className="switch-row">
        <span>
          <strong>{t('log.showPhoto')}</strong>
          <small className="muted">{t('log.showPhotoHint')}</small>
        </span>
        <input
          type="checkbox"
          checked={photoPublic}
          onChange={(e) => {
            setPhotoPublic(e.target.checked);
            setPhotoPublicTouched(true);
          }}
        />
      </label>

      {isDesk && (
        <details className="card more">
          <summary>{t('log.more')}</summary>
          <div className="stack-sm">
            <label className="field"><span>{t('log.name')}</span><input value={values.title} onChange={(e) => set('title', e.target.value)} maxLength={60} /></label>
            <label className="field"><span>{t('log.description')}</span><input value={values.description} onChange={(e) => set('description', e.target.value)} maxLength={300} /></label>
            <label className="field"><span>{t('log.exactSpot')}</span><input value={values.exactSpot} onChange={(e) => set('exactSpot', e.target.value)} maxLength={120} /></label>
            <label className="field"><span>{t('log.brand')}</span><input value={values.brand} onChange={(e) => set('brand', e.target.value)} maxLength={60} /></label>
            <label className="field"><span>{t('log.foundAt')}</span><input type="datetime-local" value={values.foundAt} max={toLocalInput()} onChange={(e) => set('foundAt', e.target.value)} /></label>
          </div>
        </details>
      )}

      <button type="button" className="btn btn-primary btn-xl btn-block" onClick={handleSave} disabled={saving}>
        {saving ? t('common.saving') : t('log.save')}
      </button>
    </div>
  );
}
