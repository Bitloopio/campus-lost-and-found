import { useState } from 'react';
import { itemsApi } from '../../api/services';
import { parseApiError } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { formatDateTime, itemName } from '../../utils/format';
import Photo from '../../components/Photo';
import StatusBadge from '../../components/StatusBadge';
import ErrorBox from '../../components/ErrorBox';

// One approved item waiting at the desk. "Mark collected" stays disabled until
// the ID box is ticked and a roll number is typed from the card.
function HandoverCard({ item, onDone }) {
  const { t, lang } = useLanguage();
  const [idChecked, setIdChecked] = useState(false);
  const [rollOnId, setRollOnId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const ready = idChecked && rollOnId.trim().length > 0;

  async function markCollected() {
    setBusy(true);
    setError(null);
    try {
      await itemsApi.handover(item._id, { idChecked: true, rollNumber: rollOnId.trim() });
      onDone(item._id);
    } catch (err) {
      setError(parseApiError(err));
      setBusy(false);
    }
  }

  return (
    <li className="card pad-card stack-sm">
      <div className="summary-row">
        <Photo path={item.photoPath} category={item.category} alt="" className="thumb" />
        <div className="grow">
          <strong>{itemName(item, t)}</strong>
          <div className="muted small">{t(`area.${item.area}`)} · {formatDateTime(item.foundAt, lang)}</div>
          <StatusBadge status={item.status} />
        </div>
      </div>
      <h3>{t('handover.before')}</h3>
      <label className="check-big">
        <input type="checkbox" checked={idChecked} onChange={(e) => setIdChecked(e.target.checked)} />
        {t('handover.idChecked')}
      </label>
      <label className="field">
        <span>{t('handover.rollOnId')}</span>
        <input value={rollOnId} onChange={(e) => setRollOnId(e.target.value)} placeholder={t('handover.rollPh')} autoCapitalize="characters" />
      </label>
      <ErrorBox error={error} />
      <button type="button" className="btn btn-primary btn-xl btn-block" disabled={!ready || busy} onClick={markCollected}>{t('handover.mark')}</button>
      {!ready && <small className="warn-text center">{t('handover.needId')}</small>}
    </li>
  );
}

export default function HandoverPage() {
  const { t } = useLanguage();
  const [roll, setRoll] = useState('');
  const [result, setResult] = useState(null); // { student, items }
  const [error, setError] = useState(null);
  const [doneMsg, setDoneMsg] = useState(false);

  async function find(e) {
    e.preventDefault();
    if (!roll.trim()) return;
    setError(null);
    setDoneMsg(false);
    try {
      setResult(await itemsApi.handoverLookup(roll.trim()));
    } catch (err) {
      setError(parseApiError(err));
    }
  }

  function handleDone(itemId) {
    setResult((r) => ({ ...r, items: r.items.filter((i) => i._id !== itemId) }));
    setDoneMsg(true);
  }

  return (
    <div className="narrow stack">
      <h1>{t('handover.title')}</h1>
      <form className="field" onSubmit={find}>
        <span>{t('handover.roll')}</span>
        <div className="row">
          <input className="grow input-lg" value={roll} onChange={(e) => setRoll(e.target.value)} autoCapitalize="characters" placeholder="23CSE1042" />
          <button type="submit" className="btn btn-primary btn-lg">{t('handover.find')}</button>
        </div>
      </form>
      <ErrorBox error={error} />
      {doneMsg && <div className="success">{t('handover.done')}</div>}
      {result && !result.student && <p className="muted">{t('handover.noStudent')}</p>}
      {result?.student && (
        <>
          <p><strong>{result.student.name}</strong> · {result.student.rollNumber}</p>
          {result.items.length === 0 && !doneMsg && <p className="muted">{t('handover.noItems', { name: result.student.name })}</p>}
          <ul className="stack">
            {result.items.map((item) => <HandoverCard key={item._id} item={item} onDone={handleDone} />)}
          </ul>
        </>
      )}
    </div>
  );
}
