# Delifora Native Android — Staging

This branch is for native Android development and validation.

- Vercel staging project: `delifora-native-staging`
- Neon Auth: development endpoint only
- Database: least-privilege development branch connection
- Preview environment variables are scoped to `feat/android-native-flutter`.
- Production website and production Neon branch are not deployment targets for this work.
- Do not merge this branch or publish an APK as production-ready until sign-in, session restore, sign-out, organization membership, and core API access have been verified.

The Android APK is built by the `Build Delifora Native Android` GitHub Actions workflow.
