import { prisma } from '@/lib/prisma';
import { rateLimiter } from '@/lib/rate-limiter';

export class PublicMessageService {
 
  static async validateAction(params: {
    token: string;
    messageId: string;
    requiredDirection: 'IN' | 'OUT';
    ip: string;
    rateLimitKey: string;
  }) {
    const { token, messageId, requiredDirection, ip, rateLimitKey } = params;

    const rateStatus = rateLimiter.check(rateLimitKey, 10, 60_000);
    if (rateStatus.limited) {
      throw new Error('RATE_LIMITED');
    }

    const record = await prisma.message.findFirst({
      where: { id: messageId, deal: { publicToken: token } },
      select: {
        id: true,
        direction: true,
        deletedAt: true,
        deal: {
          select: {
            chatClosedAt: true,
            publicTokenExpiresAt: true,
            contacts: { take: 1, select: { blockedAt: true } },
          },
        },
      },
    });

    if (!record || !record.deal) {
      throw new Error('NOT_FOUND');
    }

    const { chatClosedAt, publicTokenExpiresAt, contacts } = record.deal;
    if (chatClosedAt) throw new Error('CHAT_CLOSED');
    if (publicTokenExpiresAt && publicTokenExpiresAt < new Date()) throw new Error('TOKEN_EXPIRED');
    if (contacts[0]?.blockedAt) throw new Error('CONTACT_BLOCKED');

    if (record.direction !== requiredDirection) {
      throw new Error('FORBIDDEN_DIRECTION');
    }
    if (record.deletedAt) {
      throw new Error('ALREADY_DELETED');
    }

    return record;
  }
}