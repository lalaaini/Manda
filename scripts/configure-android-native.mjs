import fs from "fs";
import path from "path";

const rootDir = process.cwd();
const androidDir = path.join(rootDir, "android");
const appDir = path.join(androidDir, "app");

if (!fs.existsSync(appDir)) {
  console.error(
    "[configure-android-native] android/ directory not found. Run `npx cap add android` first (requires Node >= 24)."
  );
  process.exit(1);
}

// 1. Copy Kotlin native plugin files
const pluginsTargetDir = path.join(
  appDir,
  "src/main/java/com/hanziflow/app/plugins"
);
fs.mkdirSync(pluginsTargetDir, { recursive: true });

for (const fileName of [
  "AppBlockerPlugin.kt",
  "HanziFocusAccessibilityService.kt",
]) {
  const src = path.join(rootDir, "android-native", fileName);
  const dst = path.join(pluginsTargetDir, fileName);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
    console.log(`[android-native] Copied ${fileName}`);
  }
}

// 2. Write Accessibility Service XML config & HTTPS-only Network Security Config
const xmlDir = path.join(appDir, "src/main/res/xml");
fs.mkdirSync(xmlDir, { recursive: true });

const accessibilityXml = `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:notificationTimeout="150"
    android:canRetrieveWindowContent="false"
    android:description="@string/app_name" />
`;
fs.writeFileSync(
  path.join(xmlDir, "hanziflow_accessibility_config.xml"),
  accessibilityXml,
  "utf8"
);

// Strictly forbid cleartext HTTP traffic in Android APKs (HTTPS-only with system CAs)
const networkSecurityXml = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`;
fs.writeFileSync(
  path.join(xmlDir, "network_security_config.xml"),
  networkSecurityXml,
  "utf8"
);
console.log("[android-native] Wrote HTTPS-only network_security_config.xml");

// 3. Patch AndroidManifest.xml idempotently (disable ADB/cloud backup, block cleartext, register service)
const manifestPath = path.join(appDir, "src/main/AndroidManifest.xml");
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, "utf8");

  if (!manifest.includes("xmlns:tools=")) {
    manifest = manifest.replace(
      "<manifest ",
      '<manifest xmlns:tools="http://schemas.android.com/tools" '
    );
  }

  // Harden <application> attributes to prevent ADB backup extraction and plaintext HTTP
  if (manifest.includes('android:allowBackup="true"')) {
    manifest = manifest.replace(
      'android:allowBackup="true"',
      'android:allowBackup="false"'
    );
  } else if (!manifest.includes("android:allowBackup=")) {
    manifest = manifest.replace(
      "<application",
      '<application\n        android:allowBackup="false"'
    );
  }

  if (!manifest.includes("android:fullBackupContent=")) {
    manifest = manifest.replace(
      "<application",
      '<application\n        android:fullBackupContent="false"'
    );
  }

  if (manifest.includes('android:usesCleartextTraffic="true"')) {
    manifest = manifest.replace(
      'android:usesCleartextTraffic="true"',
      'android:usesCleartextTraffic="false"'
    );
  } else if (!manifest.includes("android:usesCleartextTraffic=")) {
    manifest = manifest.replace(
      "<application",
      '<application\n        android:usesCleartextTraffic="false"'
    );
  }

  if (!manifest.includes("android:networkSecurityConfig=")) {
    manifest = manifest.replace(
      "<application",
      '<application\n        android:networkSecurityConfig="@xml/network_security_config"'
    );
  }

  if (!manifest.includes("android.permission.PACKAGE_USAGE_STATS")) {
    manifest = manifest.replace(
      "<application",
      `    <uses-permission
        android:name="android.permission.PACKAGE_USAGE_STATS"
        tools:ignore="ProtectedPermissions" />

    <application`
    );
  }

  if (!manifest.includes("HanziFocusAccessibilityService")) {
    const serviceXml = `
        <service
            android:name=".plugins.HanziFocusAccessibilityService"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"
            android:exported="false">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/hanziflow_accessibility_config" />
        </service>
    </application>`;
    manifest = manifest.replace("</application>", serviceXml);
  }

  fs.writeFileSync(manifestPath, manifest, "utf8");
  console.log("[android-native] Hardened AndroidManifest.xml (allowBackup=false, HTTPS-only)");
}

// 4. Register AppBlockerPlugin inside MainActivity.java
const mainActivityJavaPath = path.join(
  appDir,
  "src/main/java/com/hanziflow/app/MainActivity.java"
);
if (fs.existsSync(mainActivityJavaPath)) {
  const mainActivitySource = `package com.hanziflow.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.hanziflow.app.plugins.AppBlockerPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppBlockerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;
  fs.writeFileSync(mainActivityJavaPath, mainActivitySource, "utf8");
  console.log("[android-native] Registered AppBlockerPlugin in MainActivity.java");
}

// 5. Enable Kotlin Android plugin + R8/ProGuard obfuscation on release builds
const rootGradlePath = path.join(androidDir, "build.gradle");
if (fs.existsSync(rootGradlePath)) {
  let rootGradle = fs.readFileSync(rootGradlePath, "utf8");
  if (!rootGradle.includes("kotlin-gradle-plugin")) {
    rootGradle = rootGradle.replace(
      /dependencies\s*\{/,
      `dependencies {
        classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21'`
    );
    fs.writeFileSync(rootGradlePath, rootGradle, "utf8");
    console.log("[android-native] Added kotlin-gradle-plugin to android/build.gradle");
  }
}

const appGradlePath = path.join(appDir, "build.gradle");
if (fs.existsSync(appGradlePath)) {
  let appGradle = fs.readFileSync(appGradlePath, "utf8");
  if (!appGradle.includes("kotlin-android") && !appGradle.includes("org.jetbrains.kotlin.android")) {
    appGradle = appGradle.replace(
      /apply plugin:\s*['"]com\.android\.application['"]/,
      `apply plugin: 'com.android.application'
apply plugin: 'org.jetbrains.kotlin.android'`
    );
  }
  if (appGradle.includes("minifyEnabled false")) {
    appGradle = appGradle.replace(
      "minifyEnabled false",
      "minifyEnabled true\n            shrinkResources true"
    );
  }
  fs.writeFileSync(appGradlePath, appGradle, "utf8");
  console.log("[android-native] Enabled Kotlin plugin and R8 minification in android/app/build.gradle");
}

// 6. Copy HanziFlow launcher icon PNGs into mipmap-xxxhdpi
const iconSrc = path.join(rootDir, "public/pwa-512x512.png");
const maskIconSrc = path.join(rootDir, "public/pwa-maskable-512x512.png");
const mipmapDir = path.join(appDir, "src/main/res/mipmap-xxxhdpi");
if (fs.existsSync(iconSrc) && fs.existsSync(mipmapDir)) {
  fs.copyFileSync(iconSrc, path.join(mipmapDir, "ic_launcher.png"));
  fs.copyFileSync(iconSrc, path.join(mipmapDir, "ic_launcher_round.png"));
  if (fs.existsSync(maskIconSrc)) {
    fs.copyFileSync(maskIconSrc, path.join(mipmapDir, "ic_launcher_foreground.png"));
  }
  console.log("[android-native] Copied HanziFlow launcher icons into mipmap-xxxhdpi");
}
