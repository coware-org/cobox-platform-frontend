import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, X } from 'lucide-react';
import {
  filterEntityOptions,
  resolveEntityName,
  type EntityOption,
  type SelectableEntityKind,
} from '@/lib/domain/entities';
import { useEntityOptions } from '@/lib/domain/useEntityName';
import { cn } from '@/utils';
import type { AccessibleName } from './form-field';
import { CLOSED, comboboxStep, type ComboboxEvent } from './entity-select-state';
import { CONTROL, FOCUS_RING } from './tone';

/** Nombre de la lista para el lector de pantalla. */
const LIST_LABEL: Record<SelectableEntityKind, string> = {
  vehicle: 'Vehículos',
  driver: 'Conductores',
  route: 'Rutas',
  order: 'Órdenes',
  user: 'Usuarios',
};

const PLACEHOLDER: Record<SelectableEntityKind, string> = {
  vehicle: 'Busca por placa',
  driver: 'Busca por nombre o correo',
  route: 'Busca por título',
  order: 'Busca por dirección',
  user: 'Busca por nombre o correo',
};

export type EntitySelectPopupProps = {
  listId: string;
  label: string;
  open: boolean;
  options: EntityOption[];
  activeIndex: number;
  value: string | null;
  loading: boolean;
  error: boolean;
  onPick: (option: EntityOption) => void;
};

/** La lista desplegable. Los avisos (cargando, error, sin resultados) van fuera del `listbox`. */
export function EntitySelectPopup({ listId, label, open, options, activeIndex, value, loading, error, onPick }: EntitySelectPopupProps) {
  const status = loading
    ? 'Cargando…'
    : error
      ? 'No se pudo cargar la lista. Inténtalo en unos minutos.'
      : options.length === 0
        ? 'Sin resultados'
        : null;
  return (
    <div
      className={cn(
        'absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-border bg-surface shadow-lg',
        !open && 'hidden',
      )}
    >
      <ul id={listId} role="listbox" aria-label={label} hidden={!open} className="max-h-64 overflow-y-auto py-1">
        {options.map((option, index) => (
          <li
            key={option.id}
            id={`${listId}-${option.id}`}
            role="option"
            aria-selected={option.id === value}
            data-active={index === activeIndex ? 'true' : undefined}
            // mousedown, no click: así el input no pierde el foco antes de elegir.
            onMouseDown={(event) => {
              event.preventDefault();
              onPick(option);
            }}
            className={cn(
              'cursor-pointer px-3 py-2 text-sm text-text',
              index === activeIndex && 'bg-brand-subtle',
              option.id === value && 'font-semibold',
            )}
          >
            <span className="block">{option.name}</span>
            {option.secondary ? <span className="block text-xs text-text-muted">{option.secondary}</span> : null}
          </li>
        ))}
      </ul>
      {open && status ? (
        <p role="status" className="px-3 py-2 text-sm text-text-muted">
          {status}
        </p>
      ) : null}
    </div>
  );
}

export type EntitySelectProps = AccessibleName & {
  kind: SelectableEntityKind;
  value: string | null;
  onChange: (id: string | null) => void;
  /** Restringe las opciones (por ejemplo, solo vehículos operativos). */
  filter?: (option: EntityOption) => boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  'aria-required'?: true;
};

/**
 * Elegir un vehículo, conductor, ruta, orden o usuario por su nombre humano en lugar de teclear su
 * ID (ux-foundations R11.4, U13). Combobox editable con lista (ARIA 1.2): escribir filtra por
 * nombre, placa o correo; las flechas recorren, Enter elige y Escape cierra la lista sin cerrar el
 * diálogo. Como `Input`, no compila sin nombre accesible (R8.5); dentro de `FormField`: `{...field}`.
 */
export function EntitySelect({ kind, value, onChange, filter, placeholder, disabled, className, ...aria }: EntitySelectProps) {
  const listId = useId();
  const { options: all, loading, error } = useEntityOptions(kind);
  const [state, setState] = useState(CLOSED);
  const inputRef = useRef<HTMLInputElement>(null);

  const available = useMemo(() => (filter ? all.filter(filter) : all), [all, filter]);
  const visible = useMemo(() => filterEntityOptions(available, state.dirty ? state.query : ''), [available, state.dirty, state.query]);
  const selected = value ? all.find((option) => option.id === value) : undefined;
  const selectedName = !value ? '' : selected ? selected.name : loading ? '' : resolveEntityName(kind, value, {}).name;
  const active = state.open && state.active >= 0 ? visible[state.active] : undefined;

  const dispatch = (event: ComboboxEvent) => {
    const outcome = comboboxStep(state, event);
    setState(outcome.state);
    if (outcome.select !== undefined) onChange(visible[outcome.select].id);
    return outcome.handled;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (dispatch({ type: 'key', key: event.key, count: visible.length })) event.preventDefault();
  };

  const pick = (option: EntityOption) => {
    onChange(option.id);
    setState(CLOSED);
  };

  return (
    <div className={cn('relative', className)}>
      <input
        {...aria}
        ref={inputRef}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={state.open}
        aria-controls={listId}
        aria-activedescendant={active ? `${listId}-${active.id}` : undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={loading && value ? 'Cargando…' : (placeholder ?? PLACEHOLDER[kind])}
        value={state.dirty ? state.query : selectedName}
        onChange={(event) => {
          const query = event.target.value;
          dispatch({ type: 'type', query, count: filterEntityOptions(available, query).length });
        }}
        onKeyDown={onKeyDown}
        onBlur={() => dispatch({ type: 'close' })}
        className={cn(CONTROL, 'w-full', value && !disabled ? 'pr-16' : 'pr-9')}
      />
      <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
        {value && !disabled ? (
          <button
            type="button"
            aria-label="Quitar la selección"
            onClick={() => {
              onChange(null);
              inputRef.current?.focus();
            }}
            className={cn('inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text', FOCUS_RING)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          tabIndex={-1}
          aria-label={state.open ? 'Ocultar opciones' : 'Mostrar opciones'}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            inputRef.current?.focus();
            dispatch({ type: 'toggle', count: visible.length });
          }}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <EntitySelectPopup
        listId={listId}
        label={LIST_LABEL[kind]}
        open={state.open}
        options={visible}
        activeIndex={state.active}
        value={value}
        loading={loading}
        error={error}
        onPick={pick}
      />
    </div>
  );
}
