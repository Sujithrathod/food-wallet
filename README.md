# Food budget (₹250/day)

A small Expo / React Native app for Android and iPhone.

## How the money works
- Every day adds **₹250**.
- What you don't spend carries forward to the next day; overspending carries forward as a smaller next day (spend ₹320 with ₹250 available → next day you have ₹180).
- On the **1st of every month** the carry-over resets and you start again at ₹250.
- Balances are always recalculated from the daily amounts, so editing a past day (tap its bar) fixes every day after it.

## The daily popup
- Every evening at **8:45 PM** a notification pops up asking how much you spent today.
- Tap it to open the entry popup, or use **Enter amount** to type the number right in the notification.
- If the app is already open at 8:45 PM, the entry popup opens straight away.
- If you open the app after 8:45 PM and today isn't filled in, the popup opens automatically.
- If you forgot yesterday, the popup asks about yesterday the next time you open the app.
- Each popup shows once a day. Close it and it won't keep coming back; you can always use **Log today's spend**.

## Run it
```bash
npm install
npx expo start
```
Scan the QR code with **Expo Go** on your phone. Press `w` for a browser preview (the reminder only works on a phone).

## Change the daily amount or reminder time
- Daily amount: `DAILY_ALLOWANCE` in `src/budget.ts`
- Reminder time: `REMINDER_HOUR` / `REMINDER_MINUTE` in `src/reminder.ts`

## Files
- `src/budget.ts`: carry-over and monthly reset math
- `src/reminder.ts`: daily notification
- `src/storage.ts`: saves entries on the device
- `App.tsx`, `src/components/`: screens
