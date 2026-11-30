import { Search } from 'lucide-react';
import { Input } from '@/components/ui';

type SearchBarProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Nombre accesible del campo; el placeholder no lo es. */
  label?: string;
};

export function SearchBar({
  value,
  onChange,
  placeholder = 'Buscar por título, ID o usuario...',
  label = 'Buscar tickets',
}: SearchBarProps) {
  return (
    <div className="relative w-full">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
      <Input aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="pl-9"
      />
    </div>
  );
}