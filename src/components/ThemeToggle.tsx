import { useEffect, useState } from 'react';
import { getLanguage, onLanguageChange, setLanguage, startTranslator, type Language } from '../lib/translator';

const storageKey = 'duuo-theme';

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [isAtPageEnd, setIsAtPageEnd] = useState(false);
  const [language, setCurrentLanguage] = useState<Language>(getLanguage);

  // Apply a saved French choice once the page has drawn, and follow later changes.
  useEffect(() => {
    const stopListening = onLanguageChange(setCurrentLanguage);
    startTranslator();
    return () => {
      stopListening();
    };
  }, []);

  // Step out of the way at the end of long pages, so the last buttons and the footer aren't covered.
  useEffect(() => {
    const checkPosition = () => {
      const { scrollHeight } = document.documentElement;
      const isLongPage = scrollHeight > window.innerHeight + 200;
      const distanceToEnd = scrollHeight - (window.scrollY + window.innerHeight);
      setIsAtPageEnd(isLongPage && distanceToEnd < 160);
    };
    checkPosition();
    window.addEventListener('scroll', checkPosition, { passive: true });
    window.addEventListener('resize', checkPosition);
    return () => {
      window.removeEventListener('scroll', checkPosition);
      window.removeEventListener('resize', checkPosition);
    };
  }, []);

  const toggleTheme = () => {
    const nextIsDark = !isDark;
    const applyTheme = () => document.documentElement.classList.toggle('dark', nextIsDark);
    // Fade between the themes where the browser supports it, unless the client prefers less motion.
    const prefersLessMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !prefersLessMotion) {
      document.startViewTransition(applyTheme);
    } else {
      applyTheme();
    }
    try {
      localStorage.setItem(storageKey, nextIsDark ? 'dark' : 'light');
    } catch {
      // The theme still changes for this visit if storage is blocked.
    }
    setIsDark(nextIsDark);
  };

  const hiddenProps = { tabIndex: isAtPageEnd ? -1 : undefined, 'aria-hidden': isAtPageEnd || undefined };
  const buttonClass =
    'flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-gray-200 bg-white text-ford-blue shadow-lg transition-transform hover:scale-105';

  return (
    <div
      className={`fixed bottom-4 right-4 z-[60] flex flex-col gap-2 transition-all duration-300 print:hidden ${
        isAtPageEnd ? 'pointer-events-none translate-y-4 opacity-0' : ''
      }`}
    >
    <button
      type="button"
      data-no-translate
      onClick={() => setLanguage(language === 'fr' ? 'en' : 'fr')}
      aria-label={language === 'fr' ? 'Switch to English' : 'Passer au français'}
      title={language === 'fr' ? 'English' : 'Français'}
      lang={language === 'fr' ? 'en' : 'fr'}
      {...hiddenProps}
      className={`${buttonClass} text-sm font-bold`}
    >
      {language === 'fr' ? 'EN' : 'FR'}
    </button>
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      {...hiddenProps}
      className={buttonClass}
    >
      {isDark ? (
        <svg className="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
        </svg>
      ) : (
        <svg className="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
    </div>
  );
}
