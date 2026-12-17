'use client';

import type { ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { CountryCodeSelect } from '@/components/ui/country-code-select';
import type { Country } from '@/constants/countries';
import {
  clampPhoneDigits,
  getCountryPhoneBounds,
  isValidMobileForCountry,
} from '@/lib/phone-utils';
import { cn } from '@/lib/utils';

export interface PhoneNumberInputProps {
  countryCode: string;
  onCountryCodeChange: (code: string, country: Country) => void;
  value: string;
  onValueChange: (digits: string) => void;
  countryName?: string;
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  selectClassName?: string;
  inputClassName?: string;
  showDigitCount?: boolean;
  error?: boolean;
  leftIcon?: ReactNode;
}

export function PhoneNumberInput({
  countryCode,
  onCountryCodeChange,
  value,
  onValueChange,
  countryName,
  id,
  name,
  required = false,
  disabled = false,
  placeholder,
  className,
  selectClassName,
  inputClassName,
  showDigitCount = true,
  error = false,
  leftIcon,
}: PhoneNumberInputProps) {
  const digits = (value || '').replace(/\D/g, '');
  const bounds = getCountryPhoneBounds(countryCode);
  const isCompleteValid =
    digits.length > 0 && isValidMobileForCountry(countryCode, digits);
  const expectedLabel =
    bounds.minDigits === bounds.maxDigits
      ? `${bounds.maxDigits}`
      : `${bounds.minDigits}-${bounds.maxDigits}`;

  const handleCodeChange = (nextCode: string, country: Country) => {
    onCountryCodeChange(nextCode, country);
    const clamped = clampPhoneDigits(digits, nextCode);
    if (clamped !== digits) {
      onValueChange(clamped);
    }
  };

  return (
    <div className={cn('space-y-1.5 w-full', className)}>
      <div className="flex items-center gap-2 w-full">
        <CountryCodeSelect
          value={countryCode}
          countryName={countryName}
          onChange={handleCodeChange}
          disabled={disabled}
          className={selectClassName}
        />
        <div className="relative flex-1 min-w-[180px]">
          {leftIcon && (
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              {leftIcon}
            </div>
          )}
          <Input
            id={id}
            name={name}
            type="tel"
            inputMode="numeric"
            value={digits}
            maxLength={bounds.maxDigits}
            disabled={disabled}
            required={required}
            placeholder={placeholder || bounds.placeholder}
            onChange={(e) => {
              onValueChange(clampPhoneDigits(e.target.value, countryCode));
            }}
            className={cn(
              'w-full px-3.5 tabular-nums tracking-wider text-sm sm:text-base',
              leftIcon && 'pl-9',
              error && 'border-red-500 focus-visible:ring-red-500',
              inputClassName
            )}
          />
        </div>
      </div>

      {showDigitCount && (
        <div className="flex items-center justify-between text-[11px] px-0.5">
          <span
            className={cn(
              'font-medium tabular-nums',
              isCompleteValid
                ? 'text-emerald-600'
                : digits.length >= bounds.maxDigits && !isCompleteValid
                ? 'text-destructive'
                : 'text-muted-foreground'
            )}
          >
            {digits.length} / {expectedLabel} digits
          </span>
          <span className="text-muted-foreground">
            {isCompleteValid
              ? 'Valid number'
              : digits.length === 0
              ? `${countryCode} allows ${expectedLabel} digits`
              : digits.length < bounds.minDigits
              ? `Enter ${bounds.minDigits - digits.length} more digit${
                  bounds.minDigits - digits.length === 1 ? '' : 's'
                }`
              : 'Check number format'}
          </span>
        </div>
      )}
    </div>
  );
}
