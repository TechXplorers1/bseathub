import { countries } from '@/constants/countries';
import mobileMetadata from 'libphonenumber-js/metadata.mobile.json';

export const DEFAULT_COUNTRY_CODE = '+91';

export interface CountryPhoneBounds {
  minDigits: number;
  maxDigits: number;
  allowedLengths: number[];
  placeholder: string;
}

/** Removes formatting characters like '-' from dial codes (e.g. '+1-268' -> '+1268'). */
export function normalizeDialCode(code?: string | null): string {
  if (!code) return DEFAULT_COUNTRY_CODE;
  const cleaned = code.replace(/[^\d+]/g, '');
  if (!cleaned) return DEFAULT_COUNTRY_CODE;
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

/** Resolves min/max and allowed national subscriber digit counts for the selected country code. */
export function getCountryPhoneBounds(countryCode?: string | null): CountryPhoneBounds {
  const code = (countryCode || DEFAULT_COUNTRY_CODE).trim();
  const parts = code.replace(/^\+/, '').split('-');
  const callingCode = parts[0];
  const areaPrefixLen = parts[1] ? parts[1].replace(/\D/g, '').length : 0;

  const callingCodes = (mobileMetadata as any).country_calling_codes as
    | Record<string, string[]>
    | undefined;
  const countryMap = (mobileMetadata as any).countries as
    | Record<string, any[]>
    | undefined;

  const isos = callingCodes?.[callingCode];
  const countryEntry = isos?.length ? countryMap?.[isos[0]] : undefined;
  const mobileTuple = countryEntry?.[11]?.[1];
  const rawLengths =
    Array.isArray(mobileTuple) && Array.isArray(mobileTuple[1])
      ? (mobileTuple[1] as number[])
      : (countryEntry?.[3] as number[] | undefined);

  const adjustedLengths = (rawLengths ?? [])
    .map((n) => n - areaPrefixLen)
    .filter((n) => n > 0);

  if (adjustedLengths.length === 0) {
    return {
      minDigits: 7,
      maxDigits: 15,
      allowedLengths: [7, 8, 9, 10, 11, 12, 13, 14, 15],
      placeholder: 'Enter mobile number',
    };
  }

  const allowedLengths = Array.from(new Set(adjustedLengths)).sort((a, b) => a - b);
  const minDigits = allowedLengths[0];
  const maxDigits = allowedLengths[allowedLengths.length - 1];
  const lengthLabel =
    minDigits === maxDigits ? `${maxDigits}-digit` : `${minDigits}-${maxDigits} digit`;

  return {
    minDigits,
    maxDigits,
    allowedLengths,
    placeholder: `Enter ${lengthLabel} number`,
  };
}

/** Strips non-digits and enforces the country-specific maximum digit length. */
export function clampPhoneDigits(rawValue: string, countryCode?: string | null): string {
  const { maxDigits } = getCountryPhoneBounds(countryCode);
  return rawValue.replace(/\D/g, '').slice(0, maxDigits);
}

/** Splits a stored phone string (e.g. '+2348909890987' or '8909890987') into countryCode + numeric subscriber digits. */
export function splitPhoneNumber(
  fullMobile?: string | null,
  explicitCode?: string | null
): { countryCode: string; mobileNumber: string } {
  const raw = (fullMobile ?? '').trim();
  const cleanExplicit = explicitCode?.trim() || null;

  if (!raw) {
    return {
      countryCode: cleanExplicit || DEFAULT_COUNTRY_CODE,
      mobileNumber: '',
    };
  }

  if (cleanExplicit && !raw.startsWith('+')) {
    return {
      countryCode: cleanExplicit,
      mobileNumber: clampPhoneDigits(raw, cleanExplicit),
    };
  }

  if (raw.startsWith('+')) {
    const compact = raw.replace(/[\s-]/g, '');
    const sorted = [...countries].sort(
      (a, b) => normalizeDialCode(b.code).length - normalizeDialCode(a.code).length
    );

    for (const c of sorted) {
      const dial = normalizeDialCode(c.code);
      if (compact.startsWith(dial)) {
        return {
          countryCode: c.code,
          mobileNumber: clampPhoneDigits(compact.substring(dial.length), c.code),
        };
      }
    }

    const fallbackMatch = compact.match(/^\+\d{1,4}/);
    const code = fallbackMatch?.[0] ?? cleanExplicit ?? DEFAULT_COUNTRY_CODE;
    return {
      countryCode: code,
      mobileNumber: clampPhoneDigits(compact.substring(code.length), code),
    };
  }

  const resolvedCode = cleanExplicit || DEFAULT_COUNTRY_CODE;
  return {
    countryCode: resolvedCode,
    mobileNumber: clampPhoneDigits(raw, resolvedCode),
  };
}

/** Builds a clean E.164-formatted phone string for persistence. */
export function buildFullPhoneNumber(countryCode: string, subscriberNumber: string): string {
  const dial = normalizeDialCode(countryCode);
  const digits = clampPhoneDigits(subscriberNumber, countryCode);
  return digits ? `${dial}${digits}` : '';
}

/** Validates a subscriber number against the selected country's allowed mobile digit counts. */
export function isValidMobileForCountry(countryCode: string, subscriberNumber: string): boolean {
  const digits = subscriberNumber.replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) return false;
  const { allowedLengths } = getCountryPhoneBounds(countryCode);
  return allowedLengths.includes(digits.length);
}
