# Delifora Android

Android companion app for the existing Delifora web platform.

## Important architecture decisions

- The existing Next.js/Vercel application remains the source of truth for screens, business rules, API routes, and Neon access.
- This Android client is a separate Capacitor container; it does not connect directly to Neon and contains no database credentials.
- Authentication continues through the existing Neon Auth web client and server session endpoints. Do not store database credentials or privileged tokens in the app.
- The Android build must use the trusted production origin and HTTPS. OAuth callback behavior, session persistence, file uploads, camera permissions, and back navigation must be tested on a physical Android device before release.
- Do not add a custom Flutter authentication implementation: Neon currently documents its managed client SDK for web/JavaScript, not an official Flutter SDK. Keep the same supported web auth flow until a separately verified native OAuth/OIDC integration is designed.

## Setup

From this directory:

```bash
npm install
npx cap add android
```

Then open the generated Android project:

```bash
npm run cap:open
```

Use Android Studio to build and sign the APK/AAB.

## Release gate

Before publishing, complete and verify:
1. Production-origin loading over HTTPS (no development server URL in release config).
2. Neon Auth email/password sign-in, sign-out, session restoration, and Google OAuth return flow.
3. API session resolution and organization switching.
4. Camera permission and QR scanning.
5. Android back navigation, keyboard behavior, safe areas, and offline/error states.
6. Release signing and Play Store data-safety disclosures.

This folder is the initial Android shell scaffold. It is not yet a compiled or release-ready APK.
