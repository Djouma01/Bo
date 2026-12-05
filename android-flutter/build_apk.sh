#!/usr/bin/env bash
set -euo pipefail

# Script de compilation APK Android - DJOUMA FOOT LIVE
# Prerequis : Flutter SDK + Android SDK (Gradle) installes sur la machine locale

BACKEND_URL="${1:-https://ais-pre-6aduuaju7s3abta3ye5pqp-602470159748.europe-west3.run.app}"

echo "1. Installation des dependances Flutter..."
flutter pub get

echo "2. Verification statique..."
flutter analyze

echo "3. Generation de l'APK Release connecte au backend: $BACKEND_URL"
flutter build apk --release --dart-define=BACKEND_URL="$BACKEND_URL"

echo "APK pret : build/app/outputs/flutter-apk/app-release.apk"
