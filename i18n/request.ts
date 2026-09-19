import { getRequestConfig } from 'next-intl/server';
import { headers } from 'next/headers';
import { mergeMessages } from './merge-messages';
import { localeFromAcceptLanguage } from './locale-matcher';
import { routing, type Locale } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;

  if (!locale || !routing.locales.includes(locale as Locale)) {
    const accept = (await headers()).get('accept-language');
    locale = localeFromAcceptLanguage(accept, routing.locales) ?? routing.defaultLocale;
  }

  // Use static imports for better compatibility
  let messages;
  switch (locale) {
    case 'fr':
      messages = (await import('../locales/fr/common.json')).default;
      break;
    default:
      messages = (await import('../locales/en/common.json')).default;
  }

  if (locale !== 'en') {
    const enBase = (await import('../locales/en/common.json')).default as Record<string, unknown>;
    messages = mergeMessages(enBase, messages as Record<string, unknown>);
  }

  return {
    locale,
    messages,
    timeZone: 'Europe/Paris',
    now: new Date()
  };
});
