import { DrawnButton } from '../ui/draw/Drawn';
import { useLocale } from './I18nProvider';
import { LOCALES } from './locale';
import { useT } from './useT';

export function LanguageSwitch() {
  const { locale, setLocale } = useLocale();
  const t = useT();
  return (
    <div className="language-switch" role="group" aria-label={t('language.label')}>
      {LOCALES.map((option) => (
        <DrawnButton
          key={option}
          seed={`language-${option}`}
          lang={option}
          aria-pressed={option === locale}
          onClick={() => {
            setLocale(option);
          }}
        >
          {t(`language.${option}`)}
        </DrawnButton>
      ))}
    </div>
  );
}
