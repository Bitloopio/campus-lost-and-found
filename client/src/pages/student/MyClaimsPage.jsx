import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { claimsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { formatDate, itemName } from '../../utils/format';
import Photo from '../../components/Photo';
import StatusBadge from '../../components/StatusBadge';
import ErrorBox from '../../components/ErrorBox';

// How far along the 4 steps each claim status is.
const STEP_FOR = { pending: 2, approved: 3, collected: 4 };
const STEPS = ['submitted', 'review', 'collect', 'returned'];

function ClaimCard({ claim, onWithdraw }) {
  const { t, lang } = useLanguage();
  const { item } = claim;
  const step = STEP_FOR[claim.status];
  const [busy, setBusy] = useState(false);

  const note = {
    pending: t('mine.pendingNote'),
    approved: t('mine.readyNote'),
    rejected: t('mine.rejectedNote', { reason: claim.rejectReason || '' }),
    collected: t('mine.collectedNote'),
    cancelled: t('mine.cancelledNote'),
  }[claim.status];

  return (
    <li className="card claim-card">
      <div className="summary-row">
        <Photo path={item?.photoPath} hidden={item?.photoHidden} category={item?.category} alt="" className="thumb" />
        <div>
          <strong>{item ? itemName(item, t) : '—'}</strong>
          <div className="muted small">{t('mine.claimed', { date: formatDate(claim.createdAt, lang) })}</div>
        </div>
      </div>
      <StatusBadge status={claim.status} kind="claim" />
      {step && (
        <ol className="steps" aria-label={t(`claimStatus.${claim.status}`)}>
          {STEPS.map((s, i) => (
            <li key={s} className={i < step ? 'done' : ''}>{t(`mine.step.${s}`)}</li>
          ))}
        </ol>
      )}
      <p className={`small ${claim.status === 'approved' ? 'strong-note' : 'muted'}`}>{note}</p>
      {claim.status === 'pending' && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onWithdraw(claim._id);
            setBusy(false);
          }}
        >
          {t('mine.withdraw')}
        </button>
      )}
    </li>
  );
}

export default function MyClaimsPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const [claims, setClaims] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setClaims(await claimsApi.mine());
    } catch (err) {
      setError(parseApiError(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function withdraw(id) {
    try {
      await claimsApi.cancel(id);
      await load();
    } catch (err) {
      setError(parseApiError(err));
    }
  }

  return (
    <div className="narrow stack">
      <h1>{t('mine.title')}</h1>
      {location.state?.justSent && <div className="success">{t('mine.sent')}</div>}
      <ErrorBox error={error} onRetry={load} />
      {claims === null && !error && <p className="muted">{t('common.loading')}</p>}
      {claims?.length === 0 && (
        <div className="empty">
          <p>{t('mine.empty')}</p>
          <Link to="/board" className="btn btn-primary">{t('mine.browse')}</Link>
        </div>
      )}
      <ul className="stack">
        {claims?.map((c) => <ClaimCard key={c._id} claim={c} onWithdraw={withdraw} />)}
      </ul>
    </div>
  );
}
