import { Outlet } from 'react-router-dom';
import { BrandSignature } from './BrandSignature';

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface">
        <div className="p-6 sm:p-8">
          <div className="mb-8 flex justify-center">
            <BrandSignature large />
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
