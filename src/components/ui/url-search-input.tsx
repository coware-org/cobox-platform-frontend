import { useState } from 'react';
import { Input } from './input';

export function UrlSearchInput({ value, onSearch, label, placeholder, className }: {
  value: string;
  onSearch: (query: string) => void;
  label: string;
  placeholder: string;
  className?: string;
}) {
  // El códec recorta espacios. El borrador permite escribirlos entre palabras.
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    if (value !== draft.trim()) setDraft(value);
  }

  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      onChange={(event) => {
        setDraft(event.target.value);
        onSearch(event.target.value);
      }}
      className={className}
    />
  );
}
