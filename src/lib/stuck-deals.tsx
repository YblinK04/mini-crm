export const STUCK_THRESHOLD_DAYS = 3;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const STUCK_THRESHOLD_MS = STUCK_THRESHOLD_DAYS * MS_PER_DAY;


function parseStageTimestamp(stageEnteredAt: string | Date | null | undefined): number | null {
  if (!stageEnteredAt) return null;
  
  const t = typeof stageEnteredAt === 'string'
    ? new Date(stageEnteredAt).getTime()
    : stageEnteredAt.getTime();
  
  return Number.isNaN(t) ? null : t;
}

export function isStuckByDate(stageEnteredAt: string | Date | null | undefined): boolean {
  const t = parseStageTimestamp(stageEnteredAt);
  if (t === null) return false;
  
  return t < Date.now() - STUCK_THRESHOLD_MS;
}

export function daysStuck(stageEnteredAt: string | Date | null | undefined): number {
  const t = parseStageTimestamp(stageEnteredAt);
  if (t === null) return 0;
  
  const diff = Date.now() - t;
  return diff > 0 ? Math.floor(diff / MS_PER_DAY) : 0;
}