import { api } from './api';

export interface ReportsOverview {
  timezone: string;
  filters: { from: string | null; to: string | null };
  internshipSummary: {
    totalRegistrations: number;
    upcoming: number;
    active: number;
    expiringSoon: number;
    completed: number;
  };
  domainWiseRegistrations: Array<{
    domainId: string;
    name: string;
    isActive: boolean;
    total: number;
    active: number;
    completed: number;
  }>;
  collegeWiseRegistrations: Array<{
    collegeName: string;
    count: number;
    activeCount: number;
    completedCount: number;
  }>;
  monthlyInternshipStats: Array<{
    monthKey: string;
    label: string;
    count: number;
  }>;
  clientRegistrationStats: {
    totalClients: number;
    monthly: Array<{
      monthKey: string;
      label: string;
      count: number;
    }>;
  };
  projectStatusReport: Array<{
    status: string;
    count: number;
    totalCost: number;
    totalPaid: number;
    totalPending: number;
  }>;
  projectCostReport: {
    totalProjects: number;
    totalProjectCost: number;
    totalAmountPaid: number;
    totalPendingAmount: number;
    averageProjectCost: number;
    items: Array<{
      id: string;
      projectCode: string;
      projectTitle: string;
      clientId: string;
      clientName: string;
      contactNumber: string;
      startDate: string;
      expectedCompletionDate: string;
      status: string;
      projectCost: number;
      amountPaid: number;
      pendingAmount: number;
    }>;
  };
  pendingPaymentReport: {
    totalPendingProjects: number;
    totalPendingAmount: number;
    items: Array<{
      id: string;
      projectCode: string;
      projectTitle: string;
      clientId: string;
      clientName: string;
      contactNumber: string;
      startDate: string;
      expectedCompletionDate: string;
      status: string;
      projectCost: number;
      amountPaid: number;
      pendingAmount: number;
    }>;
  };
}

export const reportService = {
  async getOverview(params?: { from?: string; to?: string }) {
    const { data } = await api.get<{ success: boolean; data: ReportsOverview }>('/reports/overview', {
      params,
    });
    return data.data;
  },
};
