import { useCallback, useEffect, useState } from 'react';
import { usersApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import ErrorBox from '../../components/ErrorBox';

const EMPTY = { name: '', email: '', password: '', role: 'collector' };

export default function StaffPage() {
  const { t } = useLanguage();
  const [staff, setStaff] = useState([]);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setStaff(await usersApi.staff());
    } catch (err) {
      setError(parseApiError(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (name) => (e) => {
    setValues((v) => ({ ...v, [name]: e.target.value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
    setCreated(false);
  };

  async function create(e) {
    e.preventDefault();
    const errs = {};
    if (!values.name.trim()) errs.name = t('v.required');
    if (!/^\S+@\S+\.\S+$/.test(values.email)) errs.email = t('v.email');
    if (values.password.length < 6) errs.password = t('v.password');
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setError(null);
    try {
      await usersApi.createStaff(values);
      setValues(EMPTY);
      setCreated(true);
      await load();
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.fieldErrors);
      setError(parsed);
    } finally {
      setBusy(false);
    }
  }

  const field = (name, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input value={values[name]} onChange={set(name)} aria-invalid={Boolean(errors[name])} {...props} />
      {errors[name] && <small className="field-error">{errors[name]}</small>}
    </label>
  );

  return (
    <div className="stack">
      <h1>{t('staff.title')}</h1>
      <div className="two-col">
        <section className="card list-card">
          <ul>
            {staff.map((u) => (
              <li key={u._id} className="list-row">
                <div className="grow"><strong>{u.name}</strong><div className="muted small">{u.email}</div></div>
                <span className="tag">{u.role === 'desk' ? t('staff.desk') : t('staff.collector')}</span>
              </li>
            ))}
          </ul>
        </section>
        <form className="card pad-card stack-sm" onSubmit={create} noValidate>
          <h2>{t('staff.add')}</h2>
          <ErrorBox error={error} />
          {created && <div className="success">{t('staff.created')}</div>}
          {field('name', t('field.name'))}
          {field('email', t('field.email'), { type: 'email' })}
          {field('password', t('field.password'), { type: 'text', autoComplete: 'new-password' })}
          <label className="field">
            <span>{t('staff.role')}</span>
            <select value={values.role} onChange={set('role')}>
              <option value="collector">{t('staff.collector')}</option>
              <option value="desk">{t('staff.desk')}</option>
            </select>
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>{t('staff.create')}</button>
        </form>
      </div>
    </div>
  );
}
