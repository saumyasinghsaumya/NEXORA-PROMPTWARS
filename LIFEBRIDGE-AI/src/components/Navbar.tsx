import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { SUPPORTED_LANGUAGES } from '../../shared/schemas';
import { BrandLogo } from './BrandLogo';

export function Navbar() {
  const { t, i18n } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/', label: t('nav.overview'), end: true },
    { to: '/analyze', label: t('nav.analyze') },
    { to: '/resources', label: t('nav.resources') },
    { to: '/reports', label: t('nav.reports') },
    { to: '/about', label: t('nav.about') },
  ];

  const handleLanguageChange = (langCode: string) => {
    void i18n.changeLanguage(langCode);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#4F3D35] text-[#FAF6F0] border-b border-[#9D8108]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Mark & Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#F6D579] whitespace-nowrap shrink-0 hover:text-[#ECB914] transition-colors"
        >
          <BrandLogo className="w-7 h-7 shrink-0" />
          <span>{t('brand.name')}</span>
        </Link>

        {/* Zone 2: Horizontal Navigation Links */}
        <nav aria-label={t('nav.primaryAriaLabel')} className="hidden md:flex items-center gap-7">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#ECB914] text-[#F6D579]'
                    : 'border-transparent text-[#FAF6F0]/85 hover:text-[#F6D579] hover:border-[#CBB8A0]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Language Selector + Primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center">
            <label htmlFor="lifebridge-lang-select" className="sr-only">
              {t('nav.languageLabel')}
            </label>
            <select
              id="lifebridge-lang-select"
              aria-label={t('nav.languageLabel')}
              value={i18n.language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="h-9 px-2.5 text-xs font-medium bg-[#3D2E27] text-[#FAF6F0] border border-[#CBB8A0]/50 rounded-[2px] hover:border-[#ECB914] transition-colors cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-[#4F3D35] text-[#FAF6F0]">
                  {lang.nativeName} ({lang.code.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <Link
            to="/analyze"
            className="hidden sm:inline-flex items-center justify-center h-9 px-4 text-xs font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.startAnalysis')}
          </Link>

          <button
            type="button"
            aria-label={t('nav.menuToggle')}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 border border-[#CBB8A0]/50 rounded-[2px] text-[#FAF6F0] hover:bg-[#3D2E27]"
          >
            {mobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label={t('nav.mobileAriaLabel')}
          className="md:hidden border-t border-[#9D8108] bg-[#4F3D35] px-4 py-3 space-y-1"
        >
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2.5 text-sm font-medium border-s-2 ${
                  isActive
                    ? 'border-[#ECB914] bg-[#3D2E27] text-[#F6D579]'
                    : 'border-transparent text-[#FAF6F0]/90 hover:bg-[#3D2E27]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <Link
            to="/analyze"
            onClick={() => setMobileOpen(false)}
            className="block mt-2 px-3 py-2.5 text-center text-sm font-bold bg-[#ECB914] text-[#241B17] rounded-[2px]"
          >
            {t('nav.startAnalysis')}
          </Link>
        </nav>
      )}
    </header>
  );
}
