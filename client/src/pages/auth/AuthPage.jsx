import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { parseApiError } from '../../api/client';
import ErrorBox from '../../components/ErrorBox';
import LanguageToggle from '../../components/LanguageToggle';
import { Brand } from '../../components/Layout';

// One component for /login and /register (students only sign up here).
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({ name: '', email: '', password: '', rollNumber: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((errs) => ({ ...errs, [e.target.name]: undefined }));
  }

  function validate() {
    const errs = {};
    if (isRegister && !values.name.trim()) errs.name = t('v.required');
    if (!/^\S+@\S+\.\S+$/.test(values.email)) errs.email = t('v.email');
    if (isRegister && values.password.length < 6) errs.password = t('v.password');
    if (!isRegister && !values.password) errs.password = t('v.required');
    if (isRegister && !/^[A-Za-z0-9]{4,20}$/.test(values.rollNumber.trim())) errs.rollNumber = t('v.roll');
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      if (isRegister) await register({ ...values, rollNumber: values.rollNumber.trim() });
      else await login({ email: values.email, password: values.password });
      // Go back to the page they wanted, or "/" which sends each role to its home screen.
      const target = location.state?.from?.pathname;
      navigate(target && target !== '/' ? target : '/', { replace: true });
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.fieldErrors);
      setFormError(parsed);
      setSubmitting(false);
    }
  }

  const field = (name, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input name={name} value={values[name]} onChange={handleChange} aria-invalid={Boolean(errors[name])} {...props} />
      {errors[name] && <small className="field-error">{errors[name]}</small>}
    </label>
  );

  return (
    <div className="auth-page">
      <div className="auth-top">
        <Brand />
        <LanguageToggle />
      </div>
      <p className="auth-intro">{t('auth.intro')}</p>

      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>{isRegister ? t('register.title') : t('login.title')}</h1>
        <ErrorBox error={formError} />

        {isRegister && field('name', t('field.name'), { autoComplete: 'name' })}
        {field('email', t('field.email'), { type: 'email', autoComplete: 'email' })}
        {isRegister && field('rollNumber', t('field.roll'), { autoCapitalize: 'characters', placeholder: '23CSE1042' })}
        {field('password', t('field.password'), {
          type: 'password',
          autoComplete: isRegister ? 'new-password' : 'current-password',
        })}

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? t('auth.wait') : isRegister ? t('register.submit') : t('login.submit')}
        </button>

        <p className="muted center">
          {isRegister ? (
            <>{t('register.have')} <Link to="/login">{t('login.submit')}</Link></>
          ) : (
            <>{t('login.newStudent')} <Link to="/register">{t('login.create')}</Link></>
          )}
        </p>
        {isRegister && <p className="muted center small">{t('register.staffNote')}</p>}
      </form>
    </div>
  );
}
