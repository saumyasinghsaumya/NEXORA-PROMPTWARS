import { WifiOff } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { Navbar } from './Navbar';

export function Layout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F0] text-[#241B17]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#ECB914] focus:text-[#241B17] focus:text-xs focus:font-bold focus:rounded-[2px]"
      >
        {t('nav.skipToContent')}
      </a>

      <Navbar />

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#F6D579] border-b border-[#9D8108] px-4 py-2.5 text-xs text-[#241B17]"
        >
          <div className="max-w-[1280px] mx-auto flex items-center gap-2 font-medium">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('offline.banner')}</span>
          </div>
        </div>
      )}

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[#9D8108] bg-[#4F3D35] text-[#FAF6F0] mt-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#F6D579]">
              <BrandLogo className="w-5 h-5 shrink-0" />
              <span>{t('brand.name')}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#CBB8A0]">{t('footer.notice')}</p>
          </div>

          <nav aria-label={t('footer.ariaLabel')} className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#FAF6F0]">
            <Link to="/analyze" className="hover:text-[#F6D579] whitespace-nowrap">
              {t('footer.links.analyze')}
            </Link>
            <Link to="/resources" className="hover:text-[#F6D579] whitespace-nowrap">
              {t('footer.links.resources')}
            </Link>
            <Link to="/reports" className="hover:text-[#F6D579] whitespace-nowrap">
              {t('footer.links.reports')}
            </Link>
            <Link to="/about" className="hover:text-[#F6D579] whitespace-nowrap">
              {t('footer.links.about')}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
