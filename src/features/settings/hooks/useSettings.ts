import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shouldRetryProfileRequest } from '@/features/profile/hooks/useProfile';
import { settingsService } from '../services/settingsService';
import type { UpdateSettingsPayload } from '../types';

export function useSettings() {
  return useQuery({
    queryKey: ['settings', 'me'],
    queryFn: () => settingsService.getSettings(),
    retry: shouldRetryProfileRequest,
    // Como en Perfil: un error ya mostrado no se vuelve a pedir en cada montaje; se ofrece Reintentar.
    retryOnMount: false,
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSettingsPayload) => settingsService.updateSettings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings', 'me'] });
    },
  });
}