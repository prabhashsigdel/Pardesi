import { useLanguage } from './i18n/LanguageContext'

export default function LangToggle() {
  const { lang, toggleLang, t } = useLanguage()

  return (
    <button
      onClick={toggleLang}
      className="lang-toggle"
      title={t('lang.switch')}
    >
      <span className={`lang-opt${lang === 'ne' ? ' lang-opt--active' : ''}`}>नेपाली</span>
      <span className="lang-divider">/</span>
      <span className={`lang-opt${lang === 'en' ? ' lang-opt--active' : ''}`}>EN</span>
    </button>
  )
}
