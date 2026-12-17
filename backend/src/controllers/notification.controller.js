import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as notificationService from '../services/notification.service.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listNotifications(req.query);
  return ApiResponse.success(res, {
    message: 'Notifications retrieved',
    data: {
      notifications: result.notifications,
      unreadCount: result.unreadCount,
    },
    meta: result.meta,
  });
});

export const syncNotifications = asyncHandler(async (_req, res) => {
  const summary = await notificationService.generateSmartReminders();
  return ApiResponse.success(res, {
    message: 'Reminder scan completed',
    data: summary,
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const updated = await notificationService.markNotificationRead(req.params.id);
  return ApiResponse.success(res, {
    message: 'Notification marked as read',
    data: { notification: updated },
  });
});

export const markAllAsRead = asyncHandler(async (_req, res) => {
  const result = await notificationService.markAllNotificationsRead();
  return ApiResponse.success(res, {
    message: 'All notifications marked as read',
    data: result,
  });
});
