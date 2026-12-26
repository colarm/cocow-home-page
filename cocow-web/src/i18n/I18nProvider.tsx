import { useState, useEffect } from 'react'
import { I18nContext } from './I18nContext'
import type { Language } from '../types'
import type { ReactNode } from 'react'
import { enUS } from './locales/en-us'
import type { Translations } from './locales/en-us'
import { zhCN } from './locales/zh-cn'
import { zhTW } from './locales/zh-tw'
import { zhHK } from './locales/zh-hk'
import { enGB } from './locales/en-gb'
import { jaJP } from './locales/ja-jp'
import { koKR } from './locales/ko-kr'
import { esES } from './locales/es-es'
import { frFR } from './locales/fr-fr'
import { deDE } from './locales/de-de'
import { ptBR } from './locales/pt-br'
import { ruRU } from './locales/ru-ru'
import { itIT } from './locales/it-it'
import { arSA } from './locales/ar-sa'

const translations: Record<Language, Translations> = {
  'en-us': enUS,
  'en-gb': enGB,
  'zh-cn': zhCN,
  'zh-tw': zhTW,
  'zh-hk': zhHK,
  'ja-jp': jaJP,
  'ko-kr': koKR,
  'es-es': esES,
  'fr-fr': frFR,
  'de-de': deDE,
  'pt-br': ptBR,
  'ru-ru': ruRU,
  'it-it': itIT,
  'ar-sa': arSA,
}

// Language code migration map
const languageMigrationMap: Record<string, Language> = {
  'en': 'en-us',
  'zh': 'zh-cn',
  'zh-mo': 'zh-hk',
  'zh-hant': 'zh-tw',
  'zh-hant-hk': 'zh-hk',
  'zh-hant-mo': 'zh-hk',
  'zh-hant-tw': 'zh-tw',
  'ja': 'ja-jp',
  'ko': 'ko-kr',
  'es': 'es-es',
  'fr': 'fr-fr',
  'de': 'de-de',
  'pt': 'pt-br',
  'ru': 'ru-ru',
  'it': 'it-it',
  'ar': 'ar-sa',
}

function resolveLanguage(tag: string): Language | undefined {
  const normalized = tag.toLowerCase().replaceAll('_', '-')
  if (Object.hasOwn(translations, normalized)) return normalized as Language
  const base = normalized.split('-')[0]
  if (Object.hasOwn(languageMigrationMap, normalized)) return languageMigrationMap[normalized]
  return Object.hasOwn(languageMigrationMap, base) ? languageMigrationMap[base] : undefined
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = resolveLanguage(localStorage.getItem('language') ?? '')
    const detected = saved ?? [navigator.language, ...(navigator.languages ?? [])]
      .map(resolveLanguage).find(Boolean) ?? 'en-us'
    localStorage.setItem('language', detected)
    return detected
  })

  const handleSetLanguage = (lang: Language) => {
    setLanguage(lang)
    localStorage.setItem('language', lang)
  }

  // Update document title when language changes
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar-sa' ? 'rtl' : 'ltr'
    document.title = translations[language].site.title
  }, [language])

  const availableLanguages = [
    { code: 'en-us' as Language, name: 'English (US)' },
    { code: 'en-gb' as Language, name: 'English (UK)' },
    { code: 'zh-cn' as Language, name: '简体中文' },
    { code: 'zh-tw' as Language, name: '繁體中文 (台灣)' },
    { code: 'zh-hk' as Language, name: '繁體中文 (香港)' },
    { code: 'ja-jp' as Language, name: '日本語' },
    { code: 'ko-kr' as Language, name: '한국어' },
    { code: 'es-es' as Language, name: 'Español' },
    { code: 'fr-fr' as Language, name: 'Français' },
    { code: 'de-de' as Language, name: 'Deutsch' },
    { code: 'pt-br' as Language, name: 'Português (BR)' },
    { code: 'ru-ru' as Language, name: 'Русский' },
    { code: 'it-it' as Language, name: 'Italiano' },
    { code: 'ar-sa' as Language, name: 'العربية' },
  ]

  return (
    <I18nContext.Provider
      value={{
        language,
        setLanguage: handleSetLanguage,
        t: translations[language],
        availableLanguages,
      }}
    >
      {children}
    </I18nContext.Provider>
  )
}
