import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Auth0Provider } from '@auth0/auth0-react';
import {
  CLIENT_REGISTRATION_PATH,
  DRIVER_REGISTRATION_PATH,
  getAuthRedirectPath,
  PENDING_CLIENT_SIGNUP_KEY,
  PENDING_DRIVER_SIGNUP_KEY,
} from '@/app/auth/authRedirect';

type Auth0ProviderWithNavigateProps = {
  domain: string;
  clientId: string;
  audience?: string;
  children: ReactNode;
};

export function Auth0ProviderWithNavigate({
  domain,
  clientId,
  audience,
  children,
}: Auth0ProviderWithNavigateProps) {
  const navigate = useNavigate();

  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{
        redirect_uri: window.location.origin,
        scope: 'openid profile email',
        ...(audience ? { audience } : {}),
      }}
      useRefreshTokens
      cacheLocation="localstorage"
      onRedirectCallback={(appState) => {
        const signupStartedAt = localStorage.getItem(PENDING_DRIVER_SIGNUP_KEY);
        const clientSignupStartedAt = localStorage.getItem(PENDING_CLIENT_SIGNUP_KEY);
        const redirectPath = getAuthRedirectPath(
          appState?.returnTo,
          signupStartedAt,
          Date.now(),
          clientSignupStartedAt,
        );
        if (redirectPath !== DRIVER_REGISTRATION_PATH) localStorage.removeItem(PENDING_DRIVER_SIGNUP_KEY);
        if (redirectPath !== CLIENT_REGISTRATION_PATH) localStorage.removeItem(PENDING_CLIENT_SIGNUP_KEY);
        navigate(redirectPath);
      }}
    >
      {children}
    </Auth0Provider>
  );
}
