import { useLanguage } from '../context/LanguageContext';

// Coloured pill for an item status (status.*) or a claim status (claimStatus.*).
export default function StatusBadge({ status, kind = 'item' }) {
  const { t } = useLanguage();
  const key = kind === 'claim' ? `claimStatus.${status}` : `status.${status}`;
  return <span className={`badge badge-${kind}-${status}`}>{t(key)}</span>;
}
