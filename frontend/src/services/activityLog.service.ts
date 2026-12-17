import { api } from './api';

export interface ActivityLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  description: string;
  metadata: Record<string, unknown> | null;
  performedBy: {
    name: string;
    email: string;
  };
  createdAt: string;
}

export const activityLogService = {
  async list(params: Record<string, string | number | undefined>) {
    const { data } = await api.get<{
      success: boolean;
      data: { logs: ActivityLogEntry[] };
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>('/activity-logs', { params });
    return {
      logs: data.data.logs,
      meta: data.meta,
    };
  },
};
