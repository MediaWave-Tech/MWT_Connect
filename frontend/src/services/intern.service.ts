import { api } from './api';

export type InternStatus = 'Upcoming' | 'Active' | 'Expiring Soon' | 'Completed';
export type CertificateStatus = 'Not Issued' | 'In Progress' | 'Issued';

export interface InternStatusHistoryEntry {
  status: InternStatus;
  changedAt: string;
  note: string;
}

export interface InternRecord {
  id: string;
  internCode: string;
  studentName: string;
  mobileNumber: string;
  email: string;
  collegeName: string;
  academicYear: string;
  department: string;
  domain: {
    id: string;
    name: string;
    isActive: boolean;
  } | null;
  city: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  registrationDate: string;
  status: InternStatus;
  certificateStatus: CertificateStatus;
  notes: string;
  statusHistory: InternStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface InternListResponse {
  interns: InternRecord[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface InternPayload {
  studentName: string;
  mobileNumber: string;
  email: string;
  collegeName: string;
  academicYear: string;
  department: string;
  domain: string;
  city: string;
  startDate: string;
  endDate: string;
  certificateStatus?: CertificateStatus;
  notes?: string;
}

export interface InternFilterOptions {
  colleges: string[];
  departments: string[];
  academicYears: string[];
  cities: string[];
  domains: Array<{ id: string; name: string; isActive: boolean }>;
}

export const internService = {
  async list(params: Record<string, string | number | undefined>) {
    const { data } = await api.get<{
      success: boolean;
      data: { interns: InternRecord[] };
      meta: InternListResponse['meta'];
    }>('/interns', { params });
    return {
      interns: data.data.interns,
      meta: data.meta,
    };
  },

  async getFilterOptions() {
    const { data } = await api.get<{ success: boolean; data: InternFilterOptions }>('/interns/filters');
    return data.data;
  },

  async getById(id: string) {
    const { data } = await api.get<{ success: boolean; data: { intern: InternRecord } }>(`/interns/${id}`);
    return data.data.intern;
  },

  async create(payload: InternPayload) {
    const { data } = await api.post<{ success: boolean; data: { intern: InternRecord } }>('/interns', payload);
    return data.data.intern;
  },

  async update(id: string, payload: InternPayload) {
    const { data } = await api.put<{ success: boolean; data: { intern: InternRecord } }>(
      `/interns/${id}`,
      payload
    );
    return data.data.intern;
  },

  async remove(id: string) {
    await api.delete(`/interns/${id}`);
  },
};
