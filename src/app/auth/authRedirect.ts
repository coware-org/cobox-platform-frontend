export const DRIVER_REGISTRATION_PATH = '/auth/driver-registration';
export const CLIENT_REGISTRATION_PATH = '/auth/client-registration';
export const PENDING_DRIVER_SIGNUP_KEY = 'cobox.pending-driver-signup';
export const PENDING_CLIENT_SIGNUP_KEY = 'cobox.pending-client-signup';
const SIGNUP_INTENT_TTL_MS = 24 * 60 * 60 * 1000;

function isSignupIntentPending(startedAt: string | null, now: number): boolean {
  const timestamp = Number(startedAt);
  return Number.isFinite(timestamp) && timestamp > 0 && now >= timestamp
    && now - timestamp < SIGNUP_INTENT_TTL_MS;
}

export function getAuthRedirectPath(
  returnTo: string | undefined,
  driverSignupStartedAt: string | null,
  now = Date.now(),
  clientSignupStartedAt: string | null = null,
): string {
  const driverPending = isSignupIntentPending(driverSignupStartedAt, now);
  const clientPending = isSignupIntentPending(clientSignupStartedAt, now);
  if (clientPending && (!driverPending || Number(clientSignupStartedAt) > Number(driverSignupStartedAt))) {
    return CLIENT_REGISTRATION_PATH;
  }
  if (driverPending) return DRIVER_REGISTRATION_PATH;
  return returnTo ?? '/dashboard';
}
