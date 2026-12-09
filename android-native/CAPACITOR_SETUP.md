# Guia de Instalação (App PWA & APK Android Nativo)

O **HanziFlow** funciona de duas formas no celular:

## Opção 1 — App Instantâneo no Celular (PWA, sem computador)
1. Abra o link publicado do HanziFlow no **Google Chrome (Android)** ou **Safari (iPhone)**.
2. Toque no botão **“Instalar App”** no topo da tela (ou em **Configurações → Instalar no Celular**).
3. O HanziFlow é instalado na tela inicial com ícone próprio, tela cheia sem barra do navegador e cache offline (IndexedDB + Service Worker).

---

## Opção 2 — APK Android Nativo (.apk) com Trava de Apps (Capacitor + Kotlin)

### Via GitHub Actions (Automático na nuvem — sem Android Studio)
1. Exporte/envie este repositório para o GitHub.
2. Acesse a aba **Actions → Build Android APK (HanziFlow)** e clique em **Run workflow** (ou faça um push na branch `main`).
3. Em ~3 minutos, baixe o artefato **`HanziFlow-android-debug-apk`** contendo o arquivo `app-debug.apk` pronto para instalar no Android.

### Compilação Local (Node 24 + Java 21 + Android SDK)
```bash
npm install
npm run android:prepare
cd android
./gradlew assembleDebug
# APK gerado em: android/app/build/outputs/apk/debug/app-debug.apk
```

O comando `npm run android:prepare` automatiza tudo:
- Gera o bundle de produção (`dist/`);
- Cria a pasta `android/` via Capacitor;
- Copia `AppBlockerPlugin.kt` e `HanziFocusAccessibilityService.kt` para o pacote `com.hanziflow.app.plugins`;
- Registra `AppBlockerPlugin` na `MainActivity.java`;
- Configura `PACKAGE_USAGE_STATS`, `HanziFocusAccessibilityService` e `hanziflow_accessibility_config.xml` no `AndroidManifest.xml`;
- Habilita Kotlin no Gradle e aplica os ícones oficiais do HanziFlow.
