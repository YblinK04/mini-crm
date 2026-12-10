import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('logo') as File;

    if (!file) {
      return NextResponse.json({ error: 'Файл не загружен' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'Можно загружать только изображения' }, { status: 400 });
    }

    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ error: 'Файл слишком большой (макс 2MB)' }, { status: 400 });
    }

    const ext = file.name.split('.').pop() || 'png';
    const filename = `logo_${randomUUID()}.${ext}`;
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    const filepath = path.join(uploadDir, filename);

    await mkdir(uploadDir, { recursive: true });

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(filepath, buffer);

    const logoUrl = `/uploads/${filename}`;
    await prisma.organization.update({
      where: { id: session.user.organizationId },
      data: { companyLogo: logoUrl },
    });

    return NextResponse.json({ 
      success: true, 
      logoUrl 
    });
  } catch (error) {
    console.error('[LOGO_UPLOAD_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка загрузки логотипа' }, { status: 500 });
  }
}

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await prisma.organization.update({
      where: { id: session.user.organizationId },
      data: { companyLogo: null },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[LOGO_DELETE_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка удаления логотипа' }, { status: 500 });
  }
}