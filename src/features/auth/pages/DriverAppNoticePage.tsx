import { Smartphone } from 'lucide-react';
import { Card } from '@/components/ui';

/**
 * Lo que ve un conductor en la web.
 *
 * El panel anterior reutilizaba la página de órdenes de gestión, cuyos endpoints exigen ROLE_MANAGER:
 * el conductor siempre terminaba en errores 403. La operación del conductor vive en la app móvil, que
 * tiene sus propios endpoints; aquí solo se le indica que la use.
 */
export function DriverAppNoticePage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md p-6 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#DFF6F1] text-[#0F766E]">
          <Smartphone className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-slate-950">Usa la app móvil de CoBox</h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Tus rutas, entregas, evidencias e incidencias se gestionan desde la aplicación móvil para conductores.
          Inicia sesión allí con esta misma cuenta.
        </p>
      </Card>
    </div>
  );
}
