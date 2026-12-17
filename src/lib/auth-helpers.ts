import { NextResponse } from 'next/server';
import type { Session } from 'next-auth';

const ADMIN_ROLES = new Set(['OWNER', 'ADMIN']);
const WRITE_ROLES = new Set(['OWNER', 'ADMIN', 'MANAGER']);

export function isOwnerOrAdmin(session: Session | null): boolean {
  if (!session?.user?.organizationId) return false;
  return ADMIN_ROLES.has(session.user.role ?? '');
}

export function isOwner(session: Session | null): boolean {
  return session?.user?.role === 'OWNER';
}

export function isViewer(session: Session | null): boolean {
  return session?.user?.role === 'VIEWER';
}

export function requireAuth(session: Session | null): NextResponse | null {
  if (!session?.user?.id || !session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}

export function requireWriteAccess(session: Session | null): NextResponse | null {
  const denied = requireAuth(session);
  if (denied) return denied;
  if (!WRITE_ROLES.has(session!.user.role ?? '')) {
    return NextResponse.json(
      { error: 'Демо-режим: только чтение' },
      { status: 403 },
    );
  }
  return null;
}

export function requireOwnerOrAdmin(session: Session | null): NextResponse | null {
  const denied = requireAuth(session);
  if (denied) return denied;
  if (!isOwnerOrAdmin(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return null;
}

export function requireOwner(session: Session | null): NextResponse | null {
  const denied = requireAuth(session);
  if (denied) return denied;
  if (!isOwner(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return null;
}