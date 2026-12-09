import { useT } from '../i18n/useT';
import { recentFinds } from '../notebook/queries';
import { useLive } from '../notebook/useLive';
import { FindList } from './FindList';

export function RecentFinds() {
  const t = useT();
  const finds = useLive(recentFinds);
  if (finds === undefined) return null;
  if (finds.length === 0) return <p className="faded">{t('home.empty')}</p>;
  return <FindList finds={finds} />;
}
