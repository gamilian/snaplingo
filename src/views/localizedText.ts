import english from './english.json';

type UiTranslator = (message: string, ...values: unknown[]) => string;

function interpolate(message: string, values: unknown[]) {
  return values.length ? message.replace(/\{(\d+)\}/g, (match, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : match) : message;
}

const chinese: UiTranslator = (message, ...values) => interpolate(message, values);
const translations: Readonly<Record<string, string>> = english;
const englishText: UiTranslator = (message, ...values) => interpolate(
  Object.prototype.hasOwnProperty.call(translations, message) ? translations[message] : message, values,
);

export function translatorFor(language?: string) {
  return language === 'en' ? englishText : chinese;
}
