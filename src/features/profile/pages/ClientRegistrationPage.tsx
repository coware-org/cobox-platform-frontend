import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth0 } from '@auth0/auth0-react';
import { PENDING_CLIENT_SIGNUP_KEY } from '@/app/auth';
import { Button } from '@/components/ui';
import { ProfileForm } from '../components';
import { useUpdateProfile } from '../hooks';
import { composeProfile } from '../services/profileMappers';
import type { UpdateProfilePayload } from '../types';

export function ClientRegistrationPage() {
  const { isAuthenticated, isLoading, logout, user } = useAuth0();
  const updateProfile = useUpdateProfile();
  const [registered, setRegistered] = useState(false);
  const profile = user?.sub ? { ...composeProfile(user), phone: '', photoUrl: null } : null;

  useEffect(() => {
    localStorage.removeItem(PENDING_CLIENT_SIGNUP_KEY);
  }, []);

  if (isLoading) {
    return <p role="status" className="text-center text-sm text-slate-500">Verificando tu cuenta...</p>;
  }

  if (!isAuthenticated || !user?.sub) return <Navigate to="/auth/login" replace />;

  if (registered) {
    return (
      <section role="status" className="space-y-4 text-center">
        <h1 className="text-2xl font-bold text-slate-950">Gracias por registrarte como cliente</h1>
        <p className="text-sm text-slate-600">Tu perfil de cliente está listo.</p>
        <Button
          type="button"
          onClick={() => logout({ logoutParams: { returnTo: `${window.location.origin}/auth/login` } })}
        >
          Regresar a inicio
        </Button>
      </section>
    );
  }

  if (!profile) return <Navigate to="/auth/login" replace />;

  const handleSubmit = async (payload: UpdateProfilePayload): Promise<boolean> => {
    try {
      await updateProfile.mutateAsync({
        email: payload.email,
        firstName: payload.firstName,
        lastName: payload.lastName,
        ...(payload.phone ? { phone: payload.phone } : {}),
      });
      setRegistered(true);
      return true;
    } catch {
      throw new Error('No se pudo guardar tu perfil de cliente. Inténtalo nuevamente.');
    }
  };

  return (
    <section className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-950">Completa tu registro de cliente</h1>
        <p className="mt-2 text-sm text-slate-500">Usaremos el correo autenticado con Auth0 para crear o actualizar tu perfil.</p>
      </div>
      <ProfileForm
        key={profile.auth0Subject}
        profile={profile}
        isSubmitting={updateProfile.isPending}
        onSubmit={handleSubmit}
      />
    </section>
  );
}
