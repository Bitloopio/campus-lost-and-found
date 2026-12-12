import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { claimsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { formatDateTime, itemName, weekLabel, weekStartOf } from '../../utils/format';
import Photo from '../../components/Photo';
import ErrorBox from '../../components/ErrorBox';

// Every Match box starts EMPTY on purpose: staff must compare each row themselves.
const NO_CHECKS = { photo: false, place: false, time: false, brandColour: false, marks: false };

export default function ClaimReviewPage() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [checks, setChecks] = useState(NO_CHECKS);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // 'approved' | 'rejected'
  const [hint, setHint] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await claimsApi.get(id));
    } catch (err) {
      setError(parseApiError(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const tick = (name) => (e) => {
    setChecks((c) => ({ ...c, [name]: e.target.checked }));
    setHint('');
  };

  async function approve() {
    if (!Object.values(checks).some(Boolean)) {
      setHint(t('review.needChecks'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await claimsApi.approve(id, checks);
      setResult('approved');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    setBusy(true);
    setError(null);
    try {
      await claimsApi.reject(id, reason.trim());
      setResult('rejected');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return <div className="stack"><Link to="/desk" className="back-link">← {t('nav.dashboard')}</Link><ErrorBox error={error} onRetry={load} />{!error && <p className="muted">{t('common.loading')}</p>}</div>;
  }

  const { claim, item, otherPendingClaims, lostBeforeFound } = data;
  const hidden = item?.hidden || {};
  const decided = claim.status !== 'pending';
  const office = (text) => text || <span className="muted">{t('review.notRecorded')}</span>;

  if (result) {
    return (
      <div className="narrow stack center">
        <div className="saved-tick" aria-hidden="true">✓</div>
        <p className="lead">{result === 'approved' ? t('review.approved') : t('review.rejected')}</p>
        <Link to="/desk" className="btn btn-primary btn-lg">{t('nav.dashboard')}</Link>
      </div>
    );
  }

  return (
    <div className="stack">
      <Link to="/desk" className="back-link">← {t('nav.dashboard')}</Link>
      <div className="row-between wrap">
        <h1>{t('review.title')}</h1>
        {otherPendingClaims > 0 && <span className="tag tag-warn">{t('desk.claimsOnItem', { n: otherPendingClaims + 1 })}</span>}
      </div>

      <section className="card row-between wrap pad-card">
        <div>
          <strong>{t('review.claims', { name: claim.student?.name })}</strong>
          <div className="muted small">{claim.student?.rollNumber} · {t('review.submitted', { date: formatDateTime(claim.createdAt, lang) })}</div>
        </div>
        {item && (
          <div className="muted small right">
            <div>{itemName(item, t)} · {t('review.boardShows', { area: t(`area.${item.area}`), week: weekLabel(weekStartOf(item.foundAt), t, lang) })}</div>
            <div>{t('review.loggedBy', { name: item.collectedBy?.name || '—' })}</div>
          </div>
        )}
      </section>

      {decided && <div className="note">{t('review.decided', { status: t(`claimStatus.${claim.status}`) })}</div>}
      {otherPendingClaims > 0 && !decided && <div className="note warn">{t('review.others', { n: otherPendingClaims })}</div>}
      <ErrorBox error={error} />

      <div className="card table-card">
        <div className="table-scroll">
          <table className="t compare">
            <thead>
              <tr>
                <th scope="col" style={{ width: '16%' }}>{t('review.detail')}</th>
                <th scope="col" style={{ width: '37%' }} className="col-office">{t('review.office')}</th>
                <th scope="col" style={{ width: '37%' }} className="col-student">{t('review.student')}</th>
                <th scope="col" style={{ width: '10%' }} className="center">{t('review.match')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t('review.photo')}</th>
                <td className="col-office"><Photo path={item?.photoPath} category={item?.category} alt={t('review.office')} className="compare-photo" /></td>
                <td>{claim.photoPath ? <Photo path={claim.photoPath} alt={t('review.student')} className="compare-photo" /> : <span className="muted">{t('review.noPhoto')}</span>}</td>
                <td className="center"><input type="checkbox" checked={checks.photo} onChange={tick('photo')} disabled={decided} aria-label={`${t('review.match')}: ${t('review.photo')}`} /></td>
              </tr>
              <tr>
                <th scope="row">{t('review.where')}</th>
                <td className="col-office"><span className="label-sm">{t('review.foundAt')}</span>{t(`area.${item?.area}`)}{hidden.exactSpot ? `, ${hidden.exactSpot}` : ''}</td>
                <td><span className="label-sm">{t('review.lostAt')}</span>{claim.lostPlace}</td>
                <td className="center"><input type="checkbox" checked={checks.place} onChange={tick('place')} disabled={decided} aria-label={`${t('review.match')}: ${t('review.where')}`} /></td>
              </tr>
              <tr>
                <th scope="row">{t('review.when')}</th>
                <td className="col-office"><span className="label-sm">{t('review.foundOn')}</span>{formatDateTime(item?.foundAt, lang)}</td>
                <td>
                  <span className="label-sm">{t('review.lostOn')}</span>{formatDateTime(claim.lostAt, lang)}
                  <span className={`block small ${lostBeforeFound ? 'ok-text' : 'warn-text'}`}>{lostBeforeFound ? t('review.lostBefore') : t('review.lostAfter')}</span>
                </td>
                <td className="center"><input type="checkbox" checked={checks.time} onChange={tick('time')} disabled={decided} aria-label={`${t('review.match')}: ${t('review.when')}`} /></td>
              </tr>
              <tr>
                <th scope="row">{t('review.brandColour')}</th>
                <td className="col-office">{office([hidden.brand, item && t(`colour.${item.colour}`)].filter(Boolean).join(', '))}</td>
                <td>{claim.brandColour}</td>
                <td className="center"><input type="checkbox" checked={checks.brandColour} onChange={tick('brandColour')} disabled={decided} aria-label={`${t('review.match')}: ${t('review.brandColour')}`} /></td>
              </tr>
              <tr>
                <th scope="row">{t('review.marks')}</th>
                <td className="col-office">{office(hidden.marks)}</td>
                <td>{claim.marks}</td>
                <td className="center"><input type="checkbox" checked={checks.marks} onChange={tick('marks')} disabled={decided} aria-label={`${t('review.match')}: ${t('review.marks')}`} /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {!decided && (
        <section className="card pad-card decision">
          <div className="grow stack-sm">
            <h2>{t('review.decision')}</h2>
            <label className="field">
              <span>{t('review.reason')}</span>
              <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('review.reasonPh')} maxLength={300} />
            </label>
          </div>
          <div className="decision-actions">
            <div className="row wrap end">
              <button type="button" className="btn btn-danger-outline" onClick={reject} disabled={busy || reason.trim().length < 5}>{t('review.reject')}</button>
              <button type="button" className="btn btn-primary" onClick={approve} disabled={busy}>{t('review.approve')}</button>
            </div>
            {hint && <small className="field-error">{hint}</small>}
            <small className="muted right">{t('review.footer')}</small>
          </div>
        </section>
      )}
    </div>
  );
}
