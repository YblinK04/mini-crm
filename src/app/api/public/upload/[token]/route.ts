import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { rateLimiter } from '@/lib/rate-limiter';

const MAX_FILE_SIZE = 5 * 1024 * 1024; 
const ALLOWED_IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const ALLOWED_DOC_EXTS = ['pdf', 'doc', 'docx', 'txt'];

function getAttachmentType(mimeType: string, fileName: string): 'image' | 'document' {
  if (mimeType.startsWith('image/')) return 'image';
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (ext && ALLOWED_IMAGE_EXTS.includes(ext)) return 'image';
  return 'document';
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

  const ipLimit = rateLimiter.check(`public-upload-ip:${ip}`, 5, 60_000);
  if (ipLimit.limited) return NextResponse.json({ error: 'Слишком много запросов' }, { status: 429 });

  const tokenLimit = rateLimiter.check(`public-upload-token:${token}`, 10, 60_000);
  if (tokenLimit.limited) return NextResponse.json({ error: 'Слишком много загрузок в этом чате' }, { status: 429 });

  try {
    const deal = await prisma.deal.findUnique({
      where: { publicToken: token },
      select: {
        id: true,
        publicTokenExpiresAt: true,
        chatClosedAt: true,
        organization: { select: { isActive: true } },
        contacts: { take: 1, select: { blockedAt: true } },
      },
    });

    if (!deal || !deal.organization.isActive) {
      return NextResponse.json({ error: 'Чат недоступен' }, { status: 403 });
    }
    if (deal.publicTokenExpiresAt && deal.publicTokenExpiresAt < new Date()) {
      return NextResponse.json({ error: 'Срок действия чата истёк' }, { status: 410 });
    }
    if (deal.chatClosedAt || deal.contacts[0]?.blockedAt) {
      return NextResponse.json({ error: 'Доступ заблокирован' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) return NextResponse.json({ error: 'Файл не предоставлен' }, { status: 400 });
    if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: 'Файл слишком большой (максимум 5 МБ)' }, { status: 400 });

    const ext = file.name.split('.').pop()?.toLowerCase();
    const isImageExt = ext ? ALLOWED_IMAGE_EXTS.includes(ext) : false;
    const isDocExt = ext ? ALLOWED_DOC_EXTS.includes(ext) : false;

    if (!isImageExt && !isDocExt) {
      return NextResponse.json({ error: 'Недопустимый тип файла.' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = process.env.UPLOAD_DIR ?? path.join(process.cwd(), 'public', 'uploads', 'messages');
    await mkdir(uploadDir, { recursive: true });

    let finalBuffer: Buffer;
    let finalExt: string;

    if (isImageExt) {
      try {
        const targetFormat = ext === 'png' ? 'png' : 'jpeg';
        finalBuffer = await sharp(buffer)
          .resize({ width: 1920, height: 1920, withoutEnlargement: true, fit: 'inside' })
          .toFormat(targetFormat, targetFormat === 'png' ? {} : { quality: 85 })
          .toBuffer();
        finalExt = targetFormat === 'png' ? 'png' : 'jpg';
      } catch (sharpError) {
        console.error('[PUBLIC_UPLOAD_SHARP_ERROR]', sharpError);
        return NextResponse.json({ error: 'Файл повреждён' }, { status: 400 });
      }
    } else {
      finalExt = ext || 'bin';
      finalBuffer = buffer;
    }

    const finalName = `${randomUUID()}.${finalExt}`;
    await writeFile(path.join(uploadDir, finalName), finalBuffer);

    const fileUrl = `/api/uploads/${finalName}`;
    const attachmentType = getAttachmentType(file.type, file.name);

    return NextResponse.json({
      success: true,
      url: fileUrl,
      name: file.name,
      type: attachmentType,
      size: file.size,
    });
  } catch (error) {
    console.error('[PUBLIC_UPLOAD_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка обработки файла' }, { status: 400 });
  }
}