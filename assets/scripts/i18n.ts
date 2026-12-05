// 多语言: 游戏里所有给玩家看的文字都通过 t('key') 取, 文字本身在 lang/ 下的表里。
// 浏览器原型和 Cocos 用的是同一套(原型通过 sim.js 拿到)。
import { zh } from './lang/zh';
import { th } from './lang/th';
import { en } from './lang/en';

export type Lang = 'zh' | 'th' | 'en';
export const LANGS: Record<Lang, Record<string, string>> = { zh, th, en };

/** Leave null to follow the device, or set a language for a fixed-language build. */
export const DEFAULT_LANG: Lang | null = null;

export function resolveLanguage(device?: string | null, override?: string | null): Lang {
    if (override === 'en' || override === 'th' || override === 'zh') return override;
    if (DEFAULT_LANG) return DEFAULT_LANG;
    const primary = device?.trim().toLowerCase().split(/[-_]/)[0];
    return primary === 'th' || primary === 'zh' ? primary : 'en';
}

let current: Lang = resolveLanguage();

export function setLang(l: Lang): void { if (Object.prototype.hasOwnProperty.call(LANGS, l)) current = l; }
export function getLang(): Lang { return current; }

/**
 * 取文字。{name} 占位符换成 params 里的值。
 * 当前语言的表里没填(空字符串或没有这个 key)时, 先退回中文表, 再退回 key 本身(方便发现漏了哪个)。
 */
export function t(key: string, params?: Record<string, string | number>): string {
    let s = LANGS[current][key];
    if (!s) s = zh[key];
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
