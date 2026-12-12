import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { boardApi, claimsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { itemName, toLocalInput, weekLabel } from '../../utils/format';
import usePhotoPicker from '../../hooks/usePhotoPicker';
import Photo from '../../components/Photo';
import ErrorBox from '../../components/ErrorBox';
import CategoryIcon from '../../components/CategoryIcon';

export default function ClaimPage() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const photo = usePhotoPicker();

  const [item, setItem] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [values, setValues] = useState({ lostPlace: '', lostAt: '', brandColour: '', marks: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    boardApi.get(id).then(setItem).catch((err) => setLoadError(parseApiError(err)));
  }, [id]);

  function handleChange(e) {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((errs) => ({ ...errs, [e.target.name]: undefined }));
  }

  function validate() {
    const errs = {};
    if (!values.lostPlace.trim()) errs.lostPlace = t('v.required');
    if (!values.lostAt) errs.lostAt = t('v.required');
    else if (new Date(values.lostAt) > new Date()) errs.lostAt = t('claim.future');
    if (!values.brandColour.trim()) errs.brandColour = t('v.required');
    if (values.marks.trim().length < 3) errs.marks = t('v.required');
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length) return;

    setSending(true);
    try {
      await claimsApi.create(
        {
          itemId: id,
          lostPlace: values.lostPlace.trim(),
          lostAt: new Date(values.lostAt).toISOString(), // local time -> UTC for the server
          brandColour: values.brandColour.trim(),
          marks: values.marks.trim(),
        },
        photo.file
      );
      navigate('/my-claims', { state: { justSent: true } });
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.fieldErrors);
      setFormError(parsed);
      setSending(false);
    }
  }

  if (loadError) {
    return (
      <div className="narrow stack">
        <Link to="/board" className="back-link">← {t('common.back')}</Link>
        <ErrorBox error={loadError} />
      </div>
    );
  }
  if (!item) return <p className="muted center">{t('common.loading')}</p>;

  const field = (name, label, input) => (
    <label className="field">
      <span>{label}</span>
      {input}
      {errors[name] && <small className="field-error">{errors[name]}</small>}
    </label>
  );

  return (
    <div className="narrow stack">
      <Link to="/board" className="back-link">← {t('common.back')}</Link>
      <h1>{t('claim.title')}</h1>

      <div className="summary-row card">
        <Photo path={item.photoPath} hidden={item.photoHidden} category={item.category} alt={itemName(item, t)} className="thumb" />
        <div>
          <strong>{itemName(item, t)}</strong>
          <div className="muted small">{t(`area.${item.area}`)} · {weekLabel(item.foundWeek, t, lang)}</div>
        </div>
      </div>

      <form className="stack" onSubmit={handleSubmit} noValidate>
        <p className="muted">{t('claim.intro')}</p>
        <ErrorBox error={formError} />

        {field('lostPlace', t('claim.lostPlace'),
          <input name="lostPlace" value={values.lostPlace} onChange={handleChange} placeholder={t('claim.lostPlacePh')} aria-invalid={Boolean(errors.lostPlace)} />)}
        {field('lostAt', t('claim.lostAt'),
          <input type="datetime-local" name="lostAt" value={values.lostAt} max={toLocalInput()} onChange={handleChange} aria-invalid={Boolean(errors.lostAt)} />)}
        {field('brandColour', t('claim.brandColour'),
          <input name="brandColour" value={values.brandColour} onChange={handleChange} placeholder={t('claim.brandColourPh')} aria-invalid={Boolean(errors.brandColour)} />)}
        {field('marks', t('claim.marks'),
          <textarea name="marks" rows={3} value={values.marks} onChange={handleChange} placeholder={t('claim.marksPh')} aria-invalid={Boolean(errors.marks)} />)}

        <div className="field">
          <span>{t('claim.photo')} <span className="muted">({t('common.optional')})</span></span>
          {photo.preview && <img src={photo.preview} alt="" className="photo preview" />}
          <label className="btn btn-dashed">
            <CategoryIcon name="camera" size={20} />
            {photo.file ? t('claim.changePhoto') : t('claim.addPhoto')}
            <input type="file" accept="image/*" className="sr-only" onChange={photo.pick} />
          </label>
          {photo.error && <small className="field-error">{photo.error}</small>}
          <small className="muted">{t('claim.photoHint')}</small>
        </div>

        <div className="note">{t('claim.collectNote')}</div>

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={sending}>
          {sending ? t('claim.sending') : t('claim.submit')}
        </button>
      </form>
    </div>
  );
}
