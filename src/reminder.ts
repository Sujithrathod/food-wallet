import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/** Every evening at 8:45 PM the app asks how much was spent today. */
export const REMINDER_HOUR = 20;
export const REMINDER_MINUTE = 45;

const CHANNEL_ID = 'daily_spend';
const CATEGORY_ID = 'daily_spend';
export const ENTER_ACTION_ID = 'enter_amount';

export const notificationsSupported = Platform.OS !== 'web';

if (notificationsSupported) {
  Notifications.setNotificationHandler({
    // If the app is already open, the in-app popup opens instead of a system banner.
    handleNotification: async (n) => {
      const daily = (n.request.content.data as { kind?: string } | undefined)?.kind === 'daily_spend';
      return { shouldShowBanner: !daily, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false };
    },
  });
}

/**
 * Creates the Android channel, asks for permission, registers the
 * "type the amount right in the notification" action and schedules the
 * daily 8:45 PM reminder. Safe to call on every launch.
 * Returns whether notifications are allowed.
 */
export async function setupDailyReminder(): Promise<boolean> {
  if (!notificationsSupported) return false;

  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Daily spend reminder',
      importance: Notifications.AndroidImportance.HIGH, // HIGH = pops up at the top of the screen
      vibrationPattern: [0, 200, 120, 200],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }

  let perms = await Notifications.getPermissionsAsync();
  if (!perms.granted && perms.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) {
    perms = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
  }
  const allowed =
    perms.granted || perms.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  if (!allowed) return false;

  await Notifications.setNotificationCategoryAsync(CATEGORY_ID, [
    {
      identifier: ENTER_ACTION_ID,
      buttonTitle: 'Enter amount',
      textInput: { placeholder: 'e.g. 180', submitButtonTitle: 'Save' },
      options: { opensAppToForeground: true },
    },
  ]);

  // Re-create the schedule so there is always exactly one daily reminder.
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🍽️ How much did you spend today?',
      body: 'Tap to log today’s food spend and see tomorrow’s balance.',
      categoryIdentifier: CATEGORY_ID,
      data: { kind: 'daily_spend' },
      sound: true,
      priority: Notifications.AndroidNotificationPriority.MAX, // heads-up popup on Android
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: REMINDER_HOUR,
      minute: REMINDER_MINUTE,
      channelId: CHANNEL_ID,
    },
  });
  return true;
}

/** True once it is 8:45 PM or later. */
export function isPastReminderTime(now = new Date()): boolean {
  return now.getHours() * 60 + now.getMinutes() >= REMINDER_HOUR * 60 + REMINDER_MINUTE;
}
