import { api } from './api';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'admin';
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const authService = {
  async login(payload: LoginPayload) {
    const { data } = await api.post<ApiEnvelope<{ token: string; expiresIn: string; admin: AdminUser }>>(
      '/auth/login',
      payload
    );
    return data.data;
  },

  async getMe() {
    const { data } = await api.get<ApiEnvelope<{ admin: AdminUser }>>('/auth/me');
    return data.data.admin;
  },

  async changePassword(payload: ChangePasswordPayload) {
    const { data } = await api.put<ApiEnvelope<{ token: string; expiresIn: string; admin: AdminUser }>>(
      '/auth/change-password',
      payload
    );
    return data.data;
  },

  async logout() {
    await api.post('/auth/logout');
  },
};
