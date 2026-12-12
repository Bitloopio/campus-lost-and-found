import { useLanguage } from '../context/LanguageContext';

// Shows an error from parseApiError(): translated if it is a network problem,
// the server's own message otherwise.
export default function ErrorBox({ error, onRetry }) {
  const { t } = useLanguage();
  if (!error) return null;
  const text = error.messageKey ? t(error.messageKey) : error.message;
  return (
    <div className="alert" role="alert">
      <span>{text}</span>
      {onRetry && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>{t('common.retry')}</button>
      )}
    </div>
  );
}
