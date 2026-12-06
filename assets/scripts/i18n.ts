import { th } from './lang/th';
import { en } from './lang/en';

export type Lang = 'th' | 'en';
export const LANGS: Record<Lang, Record<string, string>> = { th, en };
export const DEFAULT_LANG: Lang = 'th';
export const LANGUAGE_KEY = 'jungle-moto-language-v1';

type LanguageStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
const supported = (value: unknown): value is Lang => value === 'th' || value === 'en';

/** A valid preview override is temporary. Only an explicit player choice is written. */
export function readLanguage(storage?: Pick<LanguageStorage, 'getItem'> | null, override?: string | null): Lang {
    if (supported(override)) return override;
    try {
        const saved = storage?.getItem(LANGUAGE_KEY);
        if (supported(saved)) return saved;
    } catch { /* Storage can be unavailable when playing offline. */ }
    return DEFAULT_LANG;
}

export function saveLanguage(storage: Pick<LanguageStorage, 'setItem'> | null | undefined, lang: Lang): void {
    if (!supported(lang)) return;
    try { storage?.setItem(LANGUAGE_KEY, lang); } catch { /* The selection still works for this session. */ }
}

let current: Lang = DEFAULT_LANG;
export function setLang(lang: Lang): void { if (supported(lang)) current = lang; }
export function getLang(): Lang { return current; }

export function t(key: string, params?: Record<string, string | number>): string {
    let s = LANGS[current][key];
    if (!s) s = th[key];
    if (s === undefined) s = key;
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
    return s;
}
/** 同 t(), 但去掉 <b> 之类的标签(Cocos 的 Label 不认 HTML)。 */
export function tPlain(key: string, params?: Record<string, string | number>): string {
    return t(key, params).replace(/<[^>]+>/g, '');
}

// ---- 常用名字 ----
export const bikeName = (id: string): string => t('bike.' + id);
export const bikeDesc = (id: string): string => t('bikeDesc.' + id);
/** 衣服 / 动物装扮的短名(“墨镜”)。id 为 null = 默认的橙色 T 恤。 */
export const cosmeticName = (id: string | null): string => t('cos.' + (id ?? 'default'));
/** 动物装扮的全名(“猫·墨镜”); 骑手衣服就是短名。 */
export function cosmeticFullName(id: string, target: string): string {
    return target === 'rider' ? cosmeticName(id) : t('cos.petFull', { animal: animalName(target), item: cosmeticName(id) });
}
export const animalName = (id: string): string => t('animal.' + id);
export const zoneName = (id: string): string => t('zone.' + id);
export const tierName = (index: number): string => t('tier.' + index);
