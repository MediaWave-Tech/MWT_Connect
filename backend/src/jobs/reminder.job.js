import cron from 'node-cron';
import { generateSmartReminders } from '../services/notification.service.js';
import { IST_TIMEZONE } from '../utils/dateIST.js';

let scheduledTask = null;

export function startReminderJob() {
  // Run once on startup to catch any missed transitions/reminders
  generateSmartReminders()
    .then((res) => {
      console.log(`[CRON] Initial reminder scan (${res.scannedAtIST}): +${res.generatedCount} new`);
    })
    .catch((err) => {
      console.error('[CRON] Initial reminder scan failed:', err);
    });

  // Schedule hourly check at minute 5 in Asia/Kolkata timezone
  scheduledTask = cron.schedule(
    '5 * * * *',
    async () => {
      try {
        const res = await generateSmartReminders();
        if (res.generatedCount > 0) {
          console.log(`[CRON] IST reminder scan (${res.scannedAtIST}): +${res.generatedCount} new`);
        }
      } catch (err) {
        console.error('[CRON] Scheduled reminder scan failed:', err);
      }
    },
    { timezone: IST_TIMEZONE }
  );

  return scheduledTask;
}

export function stopReminderJob() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}
