package com.hanziflow.app.plugins

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast
import com.hanziflow.app.MainActivity
import org.json.JSONArray

/**
 * Android AccessibilityService that intercepts launches of blocked packages
 * (e.g. com.google.android.youtube, com.google.android.apps.bard) while the
 * learner's daily HanziFlow study goal is still incomplete.
 */
class HanziFocusAccessibilityService : AccessibilityService() {

    private var lastInterceptTimestamp = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            return
        }

        val targetPackage = event.packageName?.toString() ?: return
        if (targetPackage == packageName) return

        val prefs = getSharedPreferences(AppBlockerPlugin.PREFS_NAME, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(AppBlockerPlugin.KEY_ENABLED, false)
        val dailyGoalMet = prefs.getBoolean(AppBlockerPlugin.KEY_GOAL_MET, false)

        if (!enabled || dailyGoalMet) return

        val blockedRaw = prefs.getString(AppBlockerPlugin.KEY_BLOCKED_PACKAGES, "[]") ?: "[]"
        val blockedSet = parseBlockedPackages(blockedRaw)
        if (!blockedSet.contains(targetPackage)) return

        // Throttle intercept loop (1.2s)
        val now = System.currentTimeMillis()
        if (now - lastInterceptTimestamp < 1200L) return
        lastInterceptTimestamp = now

        val goalSummary = prefs.getString(
            AppBlockerPlugin.KEY_GOAL_SUMMARY,
            "Complete sua meta diária de Mandarim para liberar este app."
        )

        // Return to Home first, then bring HanziFlow Blocking Screen to front
        performGlobalAction(GLOBAL_ACTION_HOME)

        Toast.makeText(
            applicationContext,
            "HanziFlow Modo Foco: $goalSummary",
            Toast.LENGTH_LONG
        ).show()

        val launchIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("blocked_package", targetPackage)
            putExtra("blocker_notice", goalSummary)
        }
        startActivity(launchIntent)
    }

    override fun onInterrupt() {
        // Required override; no-op
    }

    private fun parseBlockedPackages(rawJson: String): Set<String> {
        val result = mutableSetOf<String>()
        try {
            val arr = JSONArray(rawJson)
            for (i in 0 until arr.length()) {
                val pkg = arr.optString(i)
                if (pkg.isNotBlank()) result.add(pkg)
            }
        } catch (_: Exception) {
            // Ignore malformed JSON
        }
        return result
    }
}
