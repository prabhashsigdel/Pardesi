import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Lang } from './translations'
import { t } from './translations'

interface LanguageContextType {
  lang: Lang
  setLang: (l: Lang) => void
  toggleLang: () => void
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextType | null>(null)

function getInitialLang(): Lang {
  try {
    const stored = localStorage.getItem('pardesi-lang')
    if (stored === 'ne' || stored === 'en') return stored
  } catch {}
  return 'ne'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(getInitialLang)

  const setLangPersist = (l: Lang) => {
    setLang(l)
    try { localStorage.setItem('pardesi-lang', l) } catch {}
  }

  const toggleLang = () => setLangPersist(lang === 'ne' ? 'en' : 'ne')

  return (
    <LanguageContext.Provider value={{ lang, setLang: setLangPersist, toggleLang, t: (key: string) => t(lang, key) }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
