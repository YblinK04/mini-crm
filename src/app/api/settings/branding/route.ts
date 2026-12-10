import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const BrandingSchema = z.object({
  companyName: z.string().trim().max(100).optional(),
});

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = BrandingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Некорректные данные', details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    await prisma.organization.update({
      where: { id: session.user.organizationId },
      data: parsed.data,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[BRANDING_UPDATE_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка обновления' }, { status: 500 });
  }
}