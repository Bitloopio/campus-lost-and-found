import { photoUrl } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import CategoryIcon from './CategoryIcon';

// An item photo, or a placeholder: a lock for hidden photos, the category icon otherwise.
export default function Photo({ path, alt, hidden = false, category, className = '' }) {
  const { t } = useLanguage();
  if (path) {
    return <img src={photoUrl(path)} alt={alt} className={`photo ${className}`} loading="lazy" />;
  }
  return (
    <div className={`photo photo-empty ${className}`} role="img" aria-label={hidden ? t('board.photoHidden') : alt}>
      <CategoryIcon name={hidden ? 'lock' : category} size={26} />
      {hidden && <span className="photo-note">{t('board.photoHidden')}</span>}
    </div>
  );
}
