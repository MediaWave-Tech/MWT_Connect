import { api } from './api';
import type { ProjectStatus } from './client.service';

export interface PaymentEntry {
  id?: string;
  amount: number;
  paidAt: string;
  paymentMethod: string;
  note: string;
}

export interface CostAdjustmentEntry {
  id?: string;
  previousCost: number;
  newCost: number;
  reason: string;
  adjustedAt: string;
}

export interface ProjectRecord {
  id: string;
  projectCode: string;
  client: {
    id: string;
    clientCode: string;
    clientName: string;
    contactNumber: string;
    email: string;
  } | null;
  projectTitle: string;
  projectDescription: string;
  startDate: string;
  expectedCompletionDate: string;
  actualCompletionDate: string | null;
  durationDays: number;
  projectCost: number;
  amountPaid: number;
  pendingAmount: number;
  status: ProjectStatus;
  internalNotes: string;
  paymentHistory: PaymentEntry[];
  costAdjustments: CostAdjustmentEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectPayload {
  client: string;
  projectTitle: string;
  projectDescription: string;
  startDate: string;
  expectedCompletionDate: string;
  projectCost: number;
  amountPaid: number;
  status: ProjectStatus;
  internalNotes?: string;
}

export interface UpdateProjectPayload {
  client: string;
  projectTitle: string;
  projectDescription: string;
  startDate: string;
  expectedCompletionDate: string;
  status: ProjectStatus;
  internalNotes?: string;
}

export const projectService = {
  async list(params: Record<string, string | number | undefined>) {
    const { data } = await api.get<{
      success: boolean;
      data: { projects: ProjectRecord[] };
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>('/projects', { params });
    return {
      projects: data.data.projects,
      meta: data.meta,
    };
  },

  async getById(id: string) {
    const { data } = await api.get<{ success: boolean; data: { project: ProjectRecord } }>(`/projects/${id}`);
    return data.data.project;
  },

  async create(payload: CreateProjectPayload) {
    const { data } = await api.post<{ success: boolean; data: { project: ProjectRecord } }>(
      '/projects',
      payload
    );
    return data.data.project;
  },

  async update(id: string, payload: UpdateProjectPayload) {
    const { data } = await api.put<{ success: boolean; data: { project: ProjectRecord } }>(
      `/projects/${id}`,
      payload
    );
    return data.data.project;
  },

  async updateStatus(id: string, status: ProjectStatus, note?: string) {
    const { data } = await api.patch<{ success: boolean; data: { project: ProjectRecord } }>(
      `/projects/${id}/status`,
      { status, note }
    );
    return data.data.project;
  },

  async recordPayment(
    id: string,
    payload: { amount: number; paymentMethod: string; paidAt?: string; note?: string }
  ) {
    const { data } = await api.post<{ success: boolean; data: { project: ProjectRecord } }>(
      `/projects/${id}/payments`,
      payload
    );
    return data.data.project;
  },

  async adjustCost(id: string, payload: { newProjectCost: number; reason: string }) {
    const { data } = await api.patch<{ success: boolean; data: { project: ProjectRecord } }>(
      `/projects/${id}/adjust-cost`,
      payload
    );
    return data.data.project;
  },

  async remove(id: string) {
    await api.delete(`/projects/${id}`);
  },
};
