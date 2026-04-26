# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Firebase Notification Messages Setup

1. Install Firebase (already added in this project):

   ```bash
   npm install firebase
   ```

2. Copy `.env.example` to `.env` and fill in your Firebase project values.

3. Restart Metro so `EXPO_PUBLIC_*` env variables are loaded:

   ```bash
   npx expo start -c
   ```

4. Firestore collection used by the app:
   - `notification_messages`

The app now:
- writes broadcast messages into Firebase from `app/admin_broadcast.jsx`
- reads Firebase messages in `app/(tabs)/noti.jsx`
- merges Firebase + API notifications in one list

## Firebase Cloud Messaging (FCM) Setup

This app now includes an FCM-ready push system:
- token registration and sync in `services/fcmService.js`
- push permission + token bundle helpers in `utils/notifications.js`
- app-level listener hookup in `app/_layout.jsx`

### Native credentials required

For Android FCM device tokens:
1. Download `google-services.json` from Firebase Console.
2. Place it in the project root (or configure your preferred path).
3. Reference it in Expo config (`app.json`) when you are ready to build:
   - `expo.android.googleServicesFile`

For iOS push notifications:
1. Configure APNS key/cert in Apple Developer.
2. Upload credentials via Expo/EAS for your iOS bundle ID.

### Important build note

FCM/APNS device tokens are only available in a development build or production build.
They are not available in Expo Go.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
