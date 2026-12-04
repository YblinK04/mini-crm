
export interface SerializedPipelineDataDTO {
  id: string;
  name: string;
  organizationId: string;
  isInbox: boolean;
  createdAt: string;
  updatedAt: string;
  stages: {
    id: string;
    name: string;
    color: string | null;
    order: number;
    isInbox: boolean;
    isFinal: boolean;
    pipelineId: string;
    updatedAt: string; 
    createdAt: string; 
    totalBudget: number;
    autoTaskTitle: string | null;
    autoTaskDays: number | null;
    deals: {
      id: string;
      title: string;
      description: string | null;
      budget: number;
      priority: string;
      order: number;
      closeDate: string | null;
      pipelineId: string;
      stageId: string;
      stageEnteredAt: string;
      assigneeId: string | null;
      companyId: string | null;
      channel: string | null;
      organizationId: string;
      chatClosedAt: string | null;
      customFields: Record<string, string>;
      createdAt: string;
      updatedAt: string;
      company: { name: string } | null;
      assignee: {
        id: string;
        name: string | null;
        email: string;
        image: string | null;
      } | null;
      contacts: {
        id: string;
        firstName: string;
        phone: string | null;
        blockedAt: string | null;
      }[];
    }[];
  }[];
}