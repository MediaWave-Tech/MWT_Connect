import { api } from './api';

export interface DashboardOverview {
  timezone: string;
  currentDateIST: string;
  unreadNotifications: number;
  kpis: {
    totalInterns: number;
    activeInterns: number;
    completedInternships: number;
    totalClients: number;
    totalProjects: number;
    activeProjects: number;
    todaysNewInterns: number;
    todaysNewClients: number;
  };
  charts: {
    monthlyInternRegistrations: Array<{ month: string; key: string; count: number }>;
    monthlyClientRegistrations: Array<{ month: string; key: string; count: number }>;
    domainDistribution: Array<{ domainId: string; name: string; isActive: boolean; count: number }>;
  };
  recentInterns: Array<{
    id: string;
    internCode: string;
    studentName: string;
    email: string;
    collegeName: string;
    domainName: string;
    startDate: string;
    endDate: string;
    registrationDate: string;
    status: string;
  }>;
  recentClients: Array<{
    id: string;
    clientCode: string;
    clientName: string;
    contactNumber: string;
    email: string;
    projectCount: number;
    registrationDate: string;
  }>;
  upcomingInternReminders: Array<{
    id: string;
    internCode: string;
    studentName: string;
    domainName: string;
    endDate: string;
    daysRemaining: number;
    status: string;
  }>;
  expiredInterns: Array<{
    id: string;
    internCode: string;
    studentName: string;
    domainName: string;
    endDate: string;
    certificateStatus: string;
    daysExpired: number;
  }>;
  upcomingProjectReminders: Array<{
    id: string;
    projectCode: string;
    projectTitle: string;
    clientName: string;
    expectedCompletionDate: string;
    daysRemaining: number;
    status: string;
    pendingAmount: number;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    entityLabel: string;
    description: string;
    performedByName: string;
    createdAt: string;
  }>;
}

export const dashboardService = {
  async getOverview() {
    const { data } = await api.get<{ success: boolean; data: DashboardOverview }>('/dashboard/overview');
    return data.data;
  },
};
