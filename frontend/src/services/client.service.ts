import { api } from './api';

export type ProjectStatus = 'Planning' | 'In Progress' | 'On Hold' | 'Completed' | 'Cancelled';

export interface ClientProjectSummary {
  id: string;
  projectCode: string;
  projectTitle: string;
  projectDescription?: string;
  startDate: string;
  expectedCompletionDate: string;
  actualCompletionDate?: string | null;
  durationDays?: number;
  projectCost: number;
  amountPaid: number;
  pendingAmount: number;
  status: ProjectStatus;
  internalNotes?: string;
}

export interface ClientListItem {
  id: string;
  clientCode: string;
  clientName: string;
  contactNumber: string;
  email: string;
  address: string;
  registrationDate: string;
  internalNotes: string;
  projectCount: number;
  totalProjectCost: number;
  totalAmountPaid: number;
  totalPendingAmount: number;
  primaryProject: ClientProjectSummary | null;
}

export interface ClientDetail {
  id: string;
  clientCode: string;
  clientName: string;
  contactNumber: string;
  email: string;
  address: string;
  registrationDate: string;
  internalNotes: string;
  createdAt: string;
  updatedAt: string;
  summary: {
    totalProjects: number;
    totalProjectCost: number;
    totalAmountPaid: number;
    totalPendingAmount: number;
  };
  projects: ClientProjectSummary[];
}

export interface CreateClientPayload {
  clientName: string;
  contactNumber: string;
  email: string;
  address: string;
  internalNotes?: string;
  initialProject?: {
    projectTitle: string;
    projectDescription: string;
    startDate: string;
    expectedCompletionDate: string;
    projectCost: number;
    amountPaid: number;
    status: ProjectStatus;
  };
}

export interface UpdateClientPayload {
  clientName: string;
  contactNumber: string;
  email: string;
  address: string;
  internalNotes?: string;
}

export const clientService = {
  async list(params: Record<string, string | number | undefined>) {
    const { data } = await api.get<{
      success: boolean;
      data: { clients: ClientListItem[] };
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>('/clients', { params });
    return {
      clients: data.data.clients,
      meta: data.meta,
    };
  },

  async getById(id: string) {
    const { data } = await api.get<{ success: boolean; data: { client: ClientDetail } }>(`/clients/${id}`);
    return data.data.client;
  },

  async create(payload: CreateClientPayload) {
    const { data } = await api.post<{ success: boolean; data: { client: ClientDetail } }>('/clients', payload);
    return data.data.client;
  },

  async update(id: string, payload: UpdateClientPayload) {
    const { data } = await api.put<{ success: boolean; data: { client: ClientDetail } }>(
      `/clients/${id}`,
      payload
    );
    return data.data.client;
  },

  async remove(id: string, cascade = false) {
    await api.delete(`/clients/${id}`, { params: cascade ? { cascade: 'true' } : undefined });
  },
};
