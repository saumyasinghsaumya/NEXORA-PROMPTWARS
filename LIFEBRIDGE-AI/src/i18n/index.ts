import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../shared/schemas';

import enCommon from './locales/en/common.json';
import enHome from './locales/en/home.json';
import enAnalyze from './locales/en/analyze.json';
import enResources from './locales/en/resources.json';
import enReports from './locales/en/reports.json';

import hiCommon from './locales/hi/common.json';
import hiHome from './locales/hi/home.json';
import hiAnalyze from './locales/hi/analyze.json';
import hiResources from './locales/hi/resources.json';
import hiReports from './locales/hi/reports.json';

import bnCommon from './locales/bn/common.json';
import bnHome from './locales/bn/home.json';
import bnAnalyze from './locales/bn/analyze.json';
import bnResources from './locales/bn/resources.json';
import bnReports from './locales/bn/reports.json';

import esCommon from './locales/es/common.json';
import esHome from './locales/es/home.json';
import esAnalyze from './locales/es/analyze.json';
import esResources from './locales/es/resources.json';
import esReports from './locales/es/reports.json';

import frCommon from './locales/fr/common.json';
import frHome from './locales/fr/home.json';
import frAnalyze from './locales/fr/analyze.json';
import frResources from './locales/fr/resources.json';
import frReports from './locales/fr/reports.json';

import deCommon from './locales/de/common.json';
import deHome from './locales/de/home.json';
import deAnalyze from './locales/de/analyze.json';
import deResources from './locales/de/resources.json';
import deReports from './locales/de/reports.json';

import ptCommon from './locales/pt/common.json';
import ptHome from './locales/pt/home.json';
import ptAnalyze from './locales/pt/analyze.json';
import ptResources from './locales/pt/resources.json';
import ptReports from './locales/pt/reports.json';

import arCommon from './locales/ar/common.json';
import arHome from './locales/ar/home.json';
import arAnalyze from './locales/ar/analyze.json';
import arResources from './locales/ar/resources.json';
import arReports from './locales/ar/reports.json';

import zhCommon from './locales/zh/common.json';
import zhHome from './locales/zh/home.json';
import zhAnalyze from './locales/zh/analyze.json';
import zhResources from './locales/zh/resources.json';
import zhReports from './locales/zh/reports.json';

import jaCommon from './locales/ja/common.json';
import jaHome from './locales/ja/home.json';
import jaAnalyze from './locales/ja/analyze.json';
import jaResources from './locales/ja/resources.json';
import jaReports from './locales/ja/reports.json';

export const I18N_NAMESPACES = ['common', 'home', 'analyze', 'resources', 'reports'] as const;
export type I18nNamespace = (typeof I18N_NAMESPACES)[number];

export const resources = {
  en: {
    common: enCommon,
    home: enHome,
    analyze: enAnalyze,
    resources: enResources,
    reports: enReports,
  },
  hi: {
    common: hiCommon,
    home: hiHome,
    analyze: hiAnalyze,
    resources: hiResources,
    reports: hiReports,
  },
  bn: {
    common: bnCommon,
    home: bnHome,
    analyze: bnAnalyze,
    resources: bnResources,
    reports: bnReports,
  },
  es: {
    common: esCommon,
    home: esHome,
    analyze: esAnalyze,
    resources: esResources,
    reports: esReports,
  },
  fr: {
    common: frCommon,
    home: frHome,
    analyze: frAnalyze,
    resources: frResources,
    reports: frReports,
  },
  de: {
    common: deCommon,
    home: deHome,
    analyze: deAnalyze,
    resources: deResources,
    reports: deReports,
  },
  pt: {
    common: ptCommon,
    home: ptHome,
    analyze: ptAnalyze,
    resources: ptResources,
    reports: ptReports,
  },
  ar: {
    common: arCommon,
    home: arHome,
    analyze: arAnalyze,
    resources: arResources,
    reports: arReports,
  },
  zh: {
    common: zhCommon,
    home: zhHome,
    analyze: zhAnalyze,
    resources: zhResources,
    reports: zhReports,
  },
  ja: {
    common: jaCommon,
    home: jaHome,
    analyze: jaAnalyze,
    resources: jaResources,
    reports: jaReports,
  },
} as const;

export function applyLanguageDirection(langCode: string) {
  if (typeof document === 'undefined') return;
  const meta = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
  const dir = meta?.dir || 'ltr';
  document.documentElement.lang = langCode;
  document.documentElement.dir = dir;
}

export function getSavedOrBrowserLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem('lifebridge_lang');
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
      return saved as LanguageCode;
    }
    const browserLang = navigator.language?.slice(0, 2).toLowerCase();
    if (browserLang && SUPPORTED_LANGUAGES.some((l) => l.code === browserLang)) {
      return browserLang as LanguageCode;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'en';
}

const initialLanguage = getSavedOrBrowserLanguage();

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: false,
  ns: [...I18N_NAMESPACES],
  defaultNS: 'common',
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

applyLanguageDirection(initialLanguage);

i18n.on('languageChanged', (lng) => {
  applyLanguageDirection(lng);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem('lifebridge_lang', lng);
    } catch {
      // Ignore storage access restrictions
    }
  }
});

export default i18n;
