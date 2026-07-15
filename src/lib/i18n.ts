export type Locale = 'zh' | 'en'

export const localeOptions: Array<{
  code: Locale
  label: string
  shortLabel: string
  dir: 'ltr' | 'rtl'
}> = [
  { code: 'zh', label: '中文', shortLabel: 'ZH', dir: 'ltr' },
  { code: 'en', label: 'English', shortLabel: 'EN', dir: 'ltr' },
]

const zh = {
  brand: 'Global AI Creator',
}

const en = {
  brand: 'Global AI Creator',
}

export const translations: Record<Locale, typeof zh> = {
  zh,
  en,
}
