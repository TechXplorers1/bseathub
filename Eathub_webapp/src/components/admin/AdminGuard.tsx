'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { verifyAdminAccess } from '@/services/api';

type GuardStatus = 'checking' | 'authorized' | 'denied';

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<GuardStatus>('checking');

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      const result = await verifyAdminAccess();
      if (!active) return;

      if (result.authorized) {
        setStatus('authorized');
        return;
      }

      setStatus('denied');
      if (result.reason === 'unauthenticated') {
        router.replace('/login?redirect=/admin/dashboard');
      } else {
        router.replace('/');
      }
    };

    checkAccess();

    const handleAuthChange = () => {
      setStatus('checking');
      checkAccess();
    };

    window.addEventListener('auth-change', handleAuthChange);
    window.addEventListener('storage', handleAuthChange);

    return () => {
      active = false;
      window.removeEventListener('auth-change', handleAuthChange);
      window.removeEventListener('storage', handleAuthChange);
    };
  }, [router]);

  if (status === 'checking') {
    return (
      <div className="flex min-h-[70vh] w-full flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm font-semibold">Verifying administrator access...</p>
      </div>
    );
  }

  if (status === 'denied') {
    return (
      <div className="flex min-h-[70vh] w-full flex-col items-center justify-center gap-3 text-muted-foreground">
        <ShieldAlert className="h-9 w-9 text-destructive" />
        <p className="text-sm font-semibold">Admin login required. Redirecting...</p>
      </div>
    );
  }

  return <>{children}</>;
}
