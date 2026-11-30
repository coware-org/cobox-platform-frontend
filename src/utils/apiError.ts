// Temporal: los mensajes de error viven en `lib/errors` (ux-foundations R9). Se borra en el PR
// de cierre (R13.5).
export {
  apiErrorCode,
  apiErrorMessage,
  conflictIncidentId,
  translateBackendMessage,
} from '../lib/errors/apiError.ts';
