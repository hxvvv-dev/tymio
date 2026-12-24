import {normalizeLocale,type Locale} from './locale';
export * from './locale';
import {errorTranslations} from './i18n/errors';
import {accountTranslations} from './i18n/account';
import {commonTranslations} from './i18n/common';
import {marketingTranslations} from './i18n/marketing';
import {workspaceTranslations} from './i18n/workspace';
import {businessTranslations} from './i18n/business';

const english:Record<string,string>={...errorTranslations,...accountTranslations,...commonTranslations,...marketingTranslations,...workspaceTranslations,...businessTranslations};
export type Translator=(text:string,english?:string)=>string;
export function createTranslator(locale:Locale):Translator{
 return (text,explicit)=>locale==='en'?(explicit??(Object.hasOwn(english,text)?english[text]:text)):text;
}
// Used only for imperative browser operations (network errors and voice sessions).
// Rendered UI uses LanguageProvider so the server and client start in the same locale.
export function browserLocale():Locale{
 return typeof document==='undefined'?'fr':normalizeLocale(document.documentElement.lang);
}
export function translateBrowser(text:string,english?:string){return createTranslator(browserLocale())(text,english);}
