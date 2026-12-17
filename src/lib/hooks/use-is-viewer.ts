'use client';

import { useSession } from 'next-auth/react';

export function useIsViewer(): boolean {
  const { data: session } = useSession();
  return session?.user?.role === 'VIEWER';
}