import { useState } from 'react';
import { FormField, Input } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { parseLimaDateTimeInput } from '@/utils/dates';

export function LimaDateTimeField({ label, name, defaultValue, disabled, error }: {
  label: string;
  name: string;
  defaultValue?: string;
  disabled?: boolean;
  error?: string;
}) {
  const [value, setValue] = useState(defaultValue ?? '');
  const instant = parseLimaDateTimeInput(value);

  return (
    <FormField label={label} required error={error} help={instant ? formatDateTime(instant.toISOString()) : 'Hora de Lima'}>
      {(field) => <Input {...field} name={name} type="datetime-local" required defaultValue={defaultValue}
        disabled={disabled} onChange={(event) => setValue(event.currentTarget.value)} />}
    </FormField>
  );
}
