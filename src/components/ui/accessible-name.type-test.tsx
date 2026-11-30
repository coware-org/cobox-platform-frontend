/**
 * Comprobación de tipos de ux-foundations R8.5: la ejecuta `tsc` (no se importa en la app). Si
 * `Input` o `Select` vuelven a aceptar un control sin nombre accesible, `@ts-expect-error` falla.
 */
import { FormField } from './form-field';
import { Input } from './input';
import { Select } from './select';

export function AccessibleNameTypeTest() {
  return (
    <>
      {/* @ts-expect-error -- sin nombre accesible no compila */}
      <Input placeholder="Buscar" />
      {/* @ts-expect-error -- sin nombre accesible no compila */}
      <Select />
      <Input aria-label="Buscar alertas" />
      <Select aria-labelledby="filtro-estado" />
      <label htmlFor="placa">Placa</label>
      <Input id="placa" />
      <FormField label="Estado">{(field) => <Select {...field} />}</FormField>
    </>
  );
}
