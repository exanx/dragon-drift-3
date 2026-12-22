# Dragon Drift — Google Play Store Release Kit

## Store Listing Copy

- **App Name** (12 / 30 chars): `Dragon Drift`
- **Short Description** (74 / 80 chars): `Hold to rise, release to sink. Match spirit orbs and grow your sky dragon.`
- **Category**: Games → Arcade (secondary tag: Casual, Relaxing, Offline)
- **Content Rating**: Everyone (IARC) — mild fantasy storm clouds, no violence, no ads, no chat, no IAP
- **Pricing**: Free
- **Target API Level**: Android 16 (API 36) / Min SDK Android 7.0 (API 24)
- **Package ID**: `com.dragondrift.game`

### Full Description

Soar peacefully through shifting celestial skies in **Dragon Drift** — a serene, one-button arcade flight game crafted for effortless mobile play.

Hold anywhere to rise on the wind. Release to glide downward. Collect luminous spirit orbs in amber, lotus rose, and jade mint, chain matching trios for **Harmony** bursts, catch golden festival lanterns, and grow a majestic celestial dragon across 40 alternating cultural and natural realms.

**Features**
- **Pure one-button flight**: Smooth, responsive touch controls with subtle native haptics.
- **Classic & Zen modes**: Dodge mist, thunder, and gale clouds in Classic mode, or unwind endlessly in serene Zen Flight.
- **40 shifting realms & full day-night cycle**: Glide past pagodas, misty valleys, volcanic calderas, bamboo forests, castles, dunes, and moonlit oceans as sun and moon trace real arcs overhead.
- **Harmony trios & Sky Pearls**: Match 3 orbs of the same color for bonus Light, grab floating lanterns for +3 Light, and catch Sky Pearls to pull nearby orbs and restore hearts.
- **4 unlockable dragon coats**: Earn Light to unlock Vermilion, Jade River, Lotus Dawn, and Moonlit Sky.
- **Procedural pentatonic soundtrack**: Warm guzheng- and celesta-inspired chimes react to every pickup and combo.
- **100% offline & private**: Zero ads, zero tracking, zero account required. High scores and preferences stay on your device.

## Google Play Console Assets Checklist

- [x] **App Icon (512 × 512 PNG)**: `store/assets/icon-512x512.png`
- [x] **Feature Graphic (1024 × 500 PNG)**: `store/assets/feature-graphic-1024x500.png`
- [x] **Adaptive Launcher Icons** (`mipmap-mdpi` through `mipmap-xxxhdpi` + round + foreground): generated in `android/app/src/main/res/`
- [x] **Splash Screens** (portrait & landscape, `mdpi` through `xxxhdpi`): generated in `android/app/src/main/res/`
- [ ] **Phone Screenshots (min 2, 16:9 or 9:16)**: capture live gameplay screens on Android emulator/device (Title screen, Classic flight with Harmony combo, Zen realm sunset, Coats modal)
- [ ] **Privacy Policy URL**: host `store/PRIVACY_POLICY.md` at a public HTTPS URL and paste into Play Console → App content → Privacy policy

## Data Safety Form (Play Console)

Because Dragon Drift is completely offline and uses no analytics, ad SDKs, or accounts:
- **Does your app collect or share any of the required user data types?** → **No**
- All scores, unlocked coats, mode preference, and mute state are stored locally on the device (`localStorage`).

## Build & Upload Signed AAB (on your machine with Android Studio / JDK 17–21)

1. Install dependencies & sync web build into Android project:
   ```bash
   npm install
   npm run android:sync
   ```
2. Generate your Google Play upload keystore (keep it safe & backed up — never commit it):
   ```bash
   keytool -genkey -v -keystore dragon-drift-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias dragon-drift
   ```
3. Copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your keystore path and passwords (or set `KEYSTORE_PATH`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` env vars).
4. Build the signed release Android App Bundle (`.aab`):
   ```bash
   npm run android:bundle
   ```
   Output: `android/app/build/outputs/bundle/release/app-release.aab`
5. Upload `app-release.aab` to Google Play Console → **Testing → Internal testing** (or **Closed testing** for new personal developer accounts, 12 testers / 14 days), verify on a real device, then promote to **Production**.
6. For future updates, increment `versionCode` and `versionName` in `android/app/build.gradle`.
