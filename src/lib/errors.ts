
export class NotFoundError extends Error {
  constructor(
    public resource: string,
    public id: string,
  ) {
    super(`${resource} with id "${id}" not found`);
    this.name = 'NotFoundError';
  }
}

export class PipelineNotFoundError extends Error {
  constructor(pipelineId: string) {
    super(`Pipeline not found: ${pipelineId}`);
    this.name = 'PipelineNotFoundError';
  }
}

export function isPrismaNotFound(error: unknown): boolean {
  if (error instanceof Error && error.name === 'NotFoundError') return true;
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    (error as { code: string }).code === 'P2025'
  ) {
    return true;
  }
  return false;
}