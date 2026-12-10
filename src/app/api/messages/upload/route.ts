import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { rateLimiter } from '@/lib/rate-limiter';

const MAX_FILE_SIZE = 10 * 1024 * 1024; 

const ALLOWED_IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
const ALLOWED_DOC_EXTS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt'];

function getAttachmentType(mimeType: string, fileName: string): 'image' | 'document' {
  if (mimeType.startsWith('image/')) return 'image';
  
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (ext && ALLOWED_IMAGE_EXTS.includes(ext)) {
    return 'image';
  }
  
  return 'document';
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rateStatus = rateLimiter.check(`upload:${session.user.id}`, 20, 60_000);
  if (rateStatus.limited) {
    return NextResponse.json(
      { error: 'Слишком много загрузок. Подождите минуту.' },
      { status: 429 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'Файл не предоставлен' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'Файл слишком большой (максимум 10 МБ)' },
        { status: 400 }
      );
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    const isImageExt = ext ? ALLOWED_IMAGE_EXTS.includes(ext) : false;
    const isDocExt = ext ? ALLOWED_DOC_EXTS.includes(ext) : false;

    if (!isImageExt && !isDocExt) {
      return NextResponse.json(
        { error: 'Недопустимый тип файла. Разрешены: JPG, PNG, WEBP, GIF, PDF, DOC, DOCX, XLS, XLSX, TXT' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'messages');
    await mkdir(uploadDir, { recursive: true });

    let finalBuffer: Buffer;
    let finalExt: string;
    let finalName: string;

    if (isImageExt) {
      try {
        const targetFormat = ext === 'png' ? 'png' : 'jpeg';
        
        finalBuffer = await sharp(buffer)
          .resize({ width: 1920, height: 1920, withoutEnlargement: true, fit: 'inside' })
          .toFormat(targetFormat, targetFormat === 'png' ? {} : { quality: 85 })
          .toBuffer();
        
        finalExt = targetFormat === 'png' ? 'png' : 'jpg';
      } catch (sharpError) {
        console.error('[SHARP_ERROR]', sharpError);
        return NextResponse.json(
          { error: 'Файл повреждён или не является действительным изображением' },
          { status: 400 }
        );
      }
    } else {
      finalExt = ext || 'bin';
      finalBuffer = buffer;
    }

    finalName = `${randomUUID()}.${finalExt}`;
    await writeFile(path.join(uploadDir, finalName), finalBuffer);

    const fileUrl = `/uploads/messages/${finalName}`;
    
    const attachmentType = getAttachmentType(file.type, file.name);

    return NextResponse.json({
      success: true,
      url: fileUrl,
      name: file.name,
      type: attachmentType, 
      size: file.size,
      mimeType: file.type,
    });
  } catch (error) {
    console.error('[UPLOAD_ERROR]', error);
    return NextResponse.json(
      { error: 'Ошибка обработки файла. Убедитесь, что файл корректен.' },
      { status: 400 }
    );
  }
}