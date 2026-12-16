import type { ReactNode } from 'react';
import { I18nContext, getDict, type Lang } from '@/lib/i18n';

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const dict = getDict(lang);
  const t = (key: string): string => dict[key] ?? key;
  return <I18nContext.Provider value={{ lang, t }}>{children}</I18nContext.Provider>;
}
