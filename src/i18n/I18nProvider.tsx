import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { catalogues, intlTag, loadLocale, saveLocale, type Locale } from './locale';

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(loadLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = catalogues[locale]['app.name'];
  }, [locale]);

  const setLocale = (next: Locale) => {
    saveLocale(next);
    setLocaleState(next);
  };

  return (
    <LocaleContext value={{ locale, setLocale }}>
      <IntlProvider locale={intlTag[locale]} defaultLocale="en-GB" messages={catalogues[locale]}>
        {children}
      </IntlProvider>
    </LocaleContext>
  );
}

export function useLocale(): LocaleState {
  const state = useContext(LocaleContext);
  if (!state) throw new Error('useLocale needs an I18nProvider');
  return state;
}
