import {cookies,headers} from 'next/headers';
import {createTranslator,intlLocaleFor,isLocale,localeCookie,normalizeLocale,type Locale} from './i18n';

export async function getServerI18n(explicit?:Locale){
 const header=(await headers()).get('x-tymio-locale');
 const locale=explicit??(isLocale(header)?header:normalizeLocale((await cookies()).get(localeCookie)?.value));
 return {locale,intlLocale:intlLocaleFor(locale),t:createTranslator(locale)};
}
