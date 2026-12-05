# DJOUMA FOOT LIVE — Guide Sportradar, Firebase & Génération APK/AAB Android

**Créée par Djouma Coulibaly**

## 1. Sécurisation de Sportradar Soccer API v4 & Firebase (`djouma-foot-live`)
- La clé **`SPORTRADAR_API_KEY`** n'est **jamais** intégrée dans le code frontend ni dans l'application Android Flutter.
- Elle est stockée exclusivement côté serveur Express et dans **Firebase Secret Manager** :

```bash
# 1. Enregistrer votre clé Sportradar dans Firebase Secret Manager
firebase functions:secrets:set SPORTRADAR_API_KEY --project djouma-foot-live

# 2. Déployer les Cloud Functions (synchronisation, cache Firestore, notifications FCM)
cd functions
npm install
npm run build
cd ..
firebase deploy --only functions,firestore:rules --project djouma-foot-live
```

## 2. Système publicitaire Web (Adsterra) & Sponsors (« Nos partenaires »)
- Aucune publicité de test Google AdMob n'est présente dans l'application.
- Les emplacements bannières web (page d'accueil et entre les actualités) sont prêts pour Adsterra et restent vides tant que le compte éditeur n'est pas validé avec les codes officiels.
- La section **« Nos partenaires »** et les emplacements sponsors sont gérés depuis le **Panneau administrateur** sécurisé par Firebase Auth + Firestore (`coulibalydjouma199@gmail.com`).

## 3. Générer le nouvel APK et le fichier AAB (Google Play Store)
Sur un poste disposant de **Flutter SDK (3.19+)**, **Java 17** et **Android SDK / Gradle** :
```bash
cd android-flutter
flutter pub get
chmod +x build_apk.sh build_aab.sh

# APK Release
./build_apk.sh

# Android App Bundle (.aab) pour Google Play Store
./build_aab.sh
```
Sorties générées :
- **Nouvel APK** : `android-flutter/build/app/outputs/flutter-apk/app-release.apk`
- **AAB (Play Store)** : `android-flutter/build/app/outputs/bundle/release/app-release.aab`
