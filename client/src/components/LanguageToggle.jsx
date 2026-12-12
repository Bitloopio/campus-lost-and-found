import { useLanguage } from '../context/LanguageContext';

// EN | हिं switch shown in every header. The choice is remembered on this device.
export default function LanguageToggle() {
  const { lang, setLang, t } = useLanguage();
  return (
    <div className="lang-toggle" role="group" aria-label={t('lang.label')}>
      <button type="button" aria-pressed={lang === 'en'} className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
      <button type="button" aria-pressed={lang === 'hi'} className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')} lang="hi">हिं</button>
    </div>
  );
}
