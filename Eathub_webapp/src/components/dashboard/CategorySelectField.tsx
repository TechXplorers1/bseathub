'use client';

import * as React from 'react';
import { Plus, X } from 'lucide-react';
import {
  FormControl,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';

const OTHER_OPTION_VALUE = '__other__';

interface CategorySelectFieldProps {
  value: string;
  onChange: (value: string) => void;
  categories: string[];
  existingCategories?: string[];
  isOpen?: boolean;
  label?: string;
  placeholder?: string;
  labelClassName?: string;
  triggerClassName?: string;
  inputClassName?: string;
  scrollDropdown?: boolean;
}

export function CategorySelectField({
  value,
  onChange,
  categories,
  existingCategories = [],
  isOpen,
  label = 'Category',
  placeholder = 'Select category',
  labelClassName,
  triggerClassName,
  inputClassName,
  scrollDropdown = false,
}: CategorySelectFieldProps) {
  const [isCustomMode, setIsCustomMode] = React.useState(false);
  const [customCategories, setCustomCategories] = React.useState<string[]>([]);

  React.useEffect(() => {
    setIsCustomMode(false);
  }, [isOpen]);

  const mergedCategories = React.useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];

    const addOption = (raw?: string | null) => {
      const cleaned = raw?.trim();
      if (!cleaned) return;
      const lower = cleaned.toLowerCase();
      if (lower === OTHER_OPTION_VALUE || lower === 'other') return;
      if (!seen.has(lower)) {
        seen.add(lower);
        result.push(cleaned);
      }
    };

    categories.forEach(addOption);
    existingCategories.forEach(addOption);
    customCategories.forEach(addOption);
    if (!isCustomMode) {
      addOption(value);
    }

    return result;
  }, [categories, existingCategories, customCategories, value, isCustomMode]);

  const handleSelectChange = (selected: string) => {
    if (selected === OTHER_OPTION_VALUE) {
      setIsCustomMode(true);
      onChange('');
      return;
    }
    setIsCustomMode(false);
    onChange(selected);
  };

  const commitCustomCategory = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setCustomCategories((prev) =>
      prev.some((c) => c.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]
    );
    onChange(trimmed);
    setIsCustomMode(false);
  };

  const cancelCustomMode = () => {
    setIsCustomMode(false);
    const trimmed = value.trim();
    if (!trimmed) {
      onChange('');
    }
  };

  const itemsList = (
    <>
      {mergedCategories.map((cat) => (
        <SelectItem key={cat} value={cat}>
          {cat}
        </SelectItem>
      ))}
      <SelectSeparator />
      <SelectItem value={OTHER_OPTION_VALUE} className="font-semibold text-primary">
        Other (Add New Category)
      </SelectItem>
    </>
  );

  return (
    <FormItem>
      <FormLabel className={labelClassName}>{label}</FormLabel>
      {isCustomMode ? (
        <div className="flex items-center gap-2">
          <FormControl>
            <Input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitCustomCategory();
                }
              }}
              placeholder="Enter new category name..."
              className={inputClassName}
              autoFocus
            />
          </FormControl>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={commitCustomCategory}
            disabled={!value.trim()}
            title="Add category to list"
            className="shrink-0 h-10 px-3"
          >
            <Plus className="h-4 w-4 mr-1" />
            Add
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={cancelCustomMode}
            title="Choose from category list"
            className="shrink-0 h-10 w-10"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <Select value={value} onValueChange={handleSelectChange}>
          <FormControl>
            <SelectTrigger className={triggerClassName}>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            {scrollDropdown ? (
              <ScrollArea className="h-48">{itemsList}</ScrollArea>
            ) : (
              itemsList
            )}
          </SelectContent>
        </Select>
      )}
      <FormMessage />
    </FormItem>
  );
}
