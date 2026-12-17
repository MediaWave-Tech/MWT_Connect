import { api } from './api';

export type InternStatus = 'Upcoming' | 'Active' | 'Expiring Soon' | 'Completed';
export type CertificateStatus = 'Not Issued' | 'In Progress' | 'Issued';
export type FeeStatus = 'No Fee' | 'Unpaid' | 'Partial' | 'Paid';

export interface InternStatusHistoryEntry {
  status: InternStatus;
  changedAt: string;
  note: string;
}

export interface InternFeePaymentEntry {
  id: string;
  amount: number;
  paidAt: string;
  paymentMethod: string;
  note: string;
}

export interface InternFeeAdjustmentEntry {
  id: string;
  previousFees: number;
  newFees: number;
  reason: string;
  adjustedAt: string;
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
  totalFees: number;
  feesPaid: number;
  pendingFees: number;
  feeStatus: FeeStatus;
  feePayments: InternFeePaymentEntry[];
  feeAdjustments: InternFeeAdjustmentEntry[];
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
  totalFees?: number;
  feesPaid?: number;
  paymentMethod?: string;
  paidAt?: string;
  paymentNote?: string;
  feeAdjustmentReason?: string;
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

  async recordFeePayment(
    id: string,
    payload: { amount: number; paymentMethod: string; paidAt?: string; note?: string }
  ) {
    const { data } = await api.post<{ success: boolean; data: { intern: InternRecord } }>(
      `/interns/${id}/fee-payments`,
      payload
    );
    return data.data.intern;
  },

  async deleteFeePayment(id: string, paymentId: string) {
    const { data } = await api.delete<{ success: boolean; data: { intern: InternRecord } }>(
      `/interns/${id}/fee-payments/${paymentId}`
    );
    return data.data.intern;
  },

  async adjustFees(id: string, payload: { totalFees: number; reason?: string }) {
    const { data } = await api.patch<{ success: boolean; data: { intern: InternRecord } }>(
      `/interns/${id}/fees`,
      payload
    );
    return data.data.intern;
  },

  async remove(id: string) {
    await api.delete(`/interns/${id}`);
  },
};
