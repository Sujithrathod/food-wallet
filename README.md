# Food Wallet: daily food budget

A small Expo / React Native app for Android and iPhone.

## How the money works
- On first launch you choose your **daily food budget** (₹250 by default). Tap **Edit** next to the amount to change it anytime; a change applies from that day on, and earlier days keep their old amount.
- Every day adds that amount, starting from the day you first open the app.
- What you don't spend carries forward to the next day; overspending carries forward as a smaller next day (spend ₹320 with ₹250 available → next day you have ₹180).
- On the **1st of every month** the carry-over resets and you start again at your daily amount.
- Balances are always recalculated from the daily amounts, so editing a past day (tap its bar) fixes every day after it.

## The daily popup
- Every evening at **8:45 PM** a notification pops up asking how much you spent today.
- Tap it to open the entry popup, or use **Enter amount** to type the number right in the notification.
- If the app is already open at 8:45 PM, the entry popup opens straight away.
- If you open the app after 8:45 PM and today isn't filled in, the popup opens automatically.
- If you forgot yesterday, the popup asks about yesterday the next time you open the app.
- Each popup shows once a day. Close it and it won't keep coming back; you can always use **Log today's spend**.

## Install on Android
Download the `.apk` from the [latest release](https://github.com/Sujithrathod/food-wallet/releases) on your phone and open it. Android will ask you to allow installing apps from your browser or file manager the first time.

## Run it from source
```bash
npm install
npx expo start
```
Scan the QR code with **Expo Go** on your phone. Press `w` for a browser preview (the reminder only works on a phone).

## Change the default amount or reminder time
- Default daily amount (before the user picks one): `DAILY_ALLOWANCE` in `src/budget.ts`
- Reminder time: `REMINDER_HOUR` / `REMINDER_MINUTE` in `src/reminder.ts`

## Files
- `src/budget.ts`: carry-over and monthly reset math
- `src/reminder.ts`: daily notification
- `src/storage.ts`: saves entries on the device
- `App.tsx`, `src/components/`: screens
