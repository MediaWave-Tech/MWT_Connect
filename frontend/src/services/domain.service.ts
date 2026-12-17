import { api } from './api';

export interface InternshipDomainItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  internCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DomainPayload {
  name: string;
  description?: string;
  isActive?: boolean;
}

export const domainService = {
  async list(params?: { activeOnly?: boolean; search?: string }) {
    const { data } = await api.get<{ success: boolean; data: { domains: InternshipDomainItem[] } }>(
      '/domains',
      { params }
    );
    return data.data.domains;
  },

  async create(payload: DomainPayload) {
    const { data } = await api.post<{ success: boolean; data: { domain: InternshipDomainItem } }>(
      '/domains',
      payload
    );
    return data.data.domain;
  },

  async update(id: string, payload: DomainPayload) {
    const { data } = await api.put<{ success: boolean; data: { domain: InternshipDomainItem } }>(
      `/domains/${id}`,
      payload
    );
    return data.data.domain;
  },

  async toggle(id: string) {
    const { data } = await api.patch<{ success: boolean; data: { domain: InternshipDomainItem } }>(
      `/domains/${id}/toggle`
    );
    return data.data.domain;
  },

  async remove(id: string) {
    await api.delete(`/domains/${id}`);
  },
};
