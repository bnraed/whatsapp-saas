import { parsePhoneNumberFromString, isValidPhoneNumber } from 'libphonenumber-js';

/**
 * Normalise un numéro en E.164. Retourne { e164, country } ou { e164:null } si invalide.
 * @param raw téléphone saisi
 * @param defaultCountry code pays par défaut (ex: 'TN', 'FR') optionnel
 */
export function normalizePhone(raw: string, defaultCountry?: string) {
  const cleaned = (raw || '').toString().trim();

  try {
    const pn = parsePhoneNumberFromString(cleaned, defaultCountry as any)
      || parsePhoneNumberFromString(cleaned);

    if (pn && pn.isValid()) {
      return { e164: pn.number, country: pn.country as string | undefined };
    }
  } catch {
    /* ignore */
  }

  if (cleaned.startsWith('+') && isValidPhoneNumber(cleaned)) {
    return { e164: cleaned, country: undefined };
  }
  return { e164: null as any, country: undefined };
}

/** convertit "true"/"1"/1/true → boolean */
export function toBool(v: any) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return ['true', '1', 'yes', 'oui', 'y'].includes(v.toLowerCase().trim());
  return false;
}
