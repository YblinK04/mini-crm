import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { z } from 'zod';

export async function GET() {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Forbidden: Organization missing' }, { status: 403 });
  }

  try {
    const replies = await prisma.quickReply.findMany({
      where: { organizationId: session.user.organizationId },
      orderBy: { createdAt: 'asc' },
    });
    
    return NextResponse.json(replies);
  } catch (error) {
    console.error('Error fetching quick replies:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

const PostSchema = z.object({
  title: z.string().min(1).max(50),
  text: z.string().min(1).max(4000),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Forbidden: Organization missing' }, { status: 403 });
  }

  const parsed = PostSchema.safeParse(await req.json().catch(() => null));
  
  if (!parsed.success) {
    return NextResponse.json(
      { 
        error: 'Invalid data', 
        details: parsed.error.issues 
      }, 
      { status: 400 }
    );
  }

  try {
    const reply = await prisma.quickReply.create({
      data: {
        organizationId: session.user.organizationId,
        title: parsed.data.title,
        text: parsed.data.text,
      },
    });
    
    return NextResponse.json(reply);
  } catch (error) {
    console.error('Error creating quick reply:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}