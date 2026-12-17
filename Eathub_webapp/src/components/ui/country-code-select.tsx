'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { countries, type Country } from '@/constants/countries';
import { cn } from '@/lib/utils';

export interface CountryCodeSelectProps {
  value: string;
  onChange: (code: string, country: Country) => void;
  countryName?: string;
  className?: string;
  popoverClassName?: string;
  disabled?: boolean;
  modal?: boolean;
  id?: string;
}

export function CountryCodeSelect({
  value,
  onChange,
  countryName,
  className,
  popoverClassName,
  disabled = false,
  modal = true,
  id,
}: CountryCodeSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [pickedName, setPickedName] = useState<string | null>(null);

  const selectedCountry = useMemo(() => {
    const preferredName = countryName || pickedName;
    if (preferredName) {
      const exactMatch = countries.find(
        (c) => c.code === value && c.name.toLowerCase() === preferredName.toLowerCase()
      );
      if (exactMatch) return exactMatch;
    }
    return (
      countries.find((c) => c.code === value) ||
      countries.find((c) => c.name === 'India') ||
      countries[0]
    );
  }, [value, countryName, pickedName]);

  const filteredCountries = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return countries;
    return countries.filter(
      (c) => c.name.toLowerCase().includes(query) || c.code.toLowerCase().includes(query)
    );
  }, [search]);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearch('');
      }}
      modal={modal}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            'min-w-[112px] w-auto h-10 px-2.5 justify-between font-normal text-xs bg-background shrink-0',
            className
          )}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-sm leading-none">{selectedCountry?.flag || '🇮🇳'}</span>
            <span className="font-medium">{value || selectedCountry?.code || '+91'}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 opacity-50 shrink-0 ml-1" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className={cn('w-[240px] p-0 shadow-2xl z-[100]', popoverClassName)}
        align="start"
      >
        <div className="flex items-center border-b px-3 py-2">
          <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          <input
            className="flex h-8 w-full rounded-md bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground"
            placeholder="Search country or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>
        <div
          className="max-h-[250px] overflow-y-auto py-1 text-xs"
          onWheel={(e) => e.stopPropagation()}
        >
          {filteredCountries.length === 0 ? (
            <div className="py-4 text-center text-muted-foreground">No country found</div>
          ) : (
            filteredCountries.map((c) => (
              <button
                key={`${c.name}-${c.code}`}
                type="button"
                className={cn(
                  'flex w-full items-center gap-2 px-3 py-2 hover:bg-muted transition-colors text-left',
                  selectedCountry?.name === c.name && c.code === value && 'bg-primary/10 font-medium'
                )}
                onClick={() => {
                  setPickedName(c.name);
                  onChange(c.code, c);
                  setOpen(false);
                  setSearch('');
                }}
              >
                <span className="text-base leading-none">{c.flag}</span>
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-muted-foreground shrink-0">{c.code}</span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
