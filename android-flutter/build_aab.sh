#!/usr/bin/env bash
set -euo pipefail

# Script de generation du Android App Bundle (.aab) pour Google Play Store - DJOUMA FOOT LIVE
# Prerequis : Flutter SDK + Android SDK + cle de signature (android/key.properties) configures localement

BACKEND_URL="${1:-https://ais-pre-6aduuaju7s3abta3ye5pqp-602470159748.europe-west3.run.app}"

echo "1. Installation des dependances Flutter..."
flutter pub get

echo "2. Verification statique..."
flutter analyze

echo "3. Generation du Android App Bundle (.aab) pour Google Play Store..."
flutter build appbundle --release --dart-define=BACKEND_URL="$BACKEND_URL"

echo "AAB pret pour Google Play Console : build/app/outputs/bundle/release/app-release.aab"
