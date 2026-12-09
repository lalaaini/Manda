package com.hanziflow.app.plugins

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.os.Process
import android.provider.Settings
import android.text.TextUtils
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray

/**
 * Capacitor Native Android Plugin for HanziFlow App Blocker.
 * Manages Usage Access & Accessibility permissions and syncs validated blocked package rules
 * into private SharedPreferences consumed by HanziFocusAccessibilityService.
 */
@CapacitorPlugin(name = "AppBlocker")
class AppBlockerPlugin : Plugin() {

    companion object {
        const val PREFS_NAME = "hanziflow_app_blocker_prefs"
        const val KEY_ENABLED = "blocker_enabled"
        const val KEY_GOAL_MET = "daily_goal_completed"
        const val KEY_GOAL_SUMMARY = "goal_summary_pt"
        const val KEY_BLOCKED_PACKAGES = "blocked_packages_json"
        private const val MAX_BLOCKED_PACKAGES = 30
        private const val MAX_SUMMARY_LENGTH = 160
        private val PACKAGE_NAME_REGEX = Regex("^[a-zA-Z][a-zA-Z0-9_]*(\\.[a-zA-Z0-9_]+)+$")
    }

    @PluginMethod
    fun checkPermissions(call: PluginCall) {
        val result = JSObject()
        result.put("usageAccessGranted", hasUsageStatsPermission(context))
        result.put("accessibilityEnabled", isAccessibilityServiceEnabled(context))
        result.put("isNativeAndroid", true)
        call.resolve(result)
    }

    @PluginMethod
    fun requestUsageAccessPermission(call: PluginCall) {
        try {
            val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().put("opened", true))
        } catch (e: Exception) {
            call.reject("Unable to open Usage Access settings", e)
        }
    }

    @PluginMethod
    fun requestAccessibilityPermission(call: PluginCall) {
        try {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().put("opened", true))
        } catch (e: Exception) {
            call.reject("Unable to open Accessibility settings", e)
        }
    }

    @PluginMethod
    fun syncBlockRules(call: PluginCall) {
        val enabled = call.getBoolean("enabled", true) ?: true
        val dailyGoalCompleted = call.getBoolean("dailyGoalCompleted", false) ?: false
        val rawSummary = call.getString("goalSummaryPt", "Conclua sua meta diária no HanziFlow")
            ?: "Conclua sua meta diária no HanziFlow"
        val safeSummary = rawSummary
            .replace(Regex("[\\r\\n\\t]+"), " ")
            .trim()
            .take(MAX_SUMMARY_LENGTH)

        val rawPackages = call.getArray("blockedPackages") ?: JSONArray()
        val sanitizedPackages = JSONArray()
        val seen = HashSet<String>()
        for (i in 0 until rawPackages.length()) {
            if (sanitizedPackages.length() >= MAX_BLOCKED_PACKAGES) break
            val pkg = rawPackages.optString(i, "").trim()
            if (
                pkg.length in 3..120 &&
                pkg != context.packageName &&
                PACKAGE_NAME_REGEX.matches(pkg) &&
                seen.add(pkg)
            ) {
                sanitizedPackages.put(pkg)
            }
        }

        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putBoolean(KEY_ENABLED, enabled)
            .putBoolean(KEY_GOAL_MET, dailyGoalCompleted)
            .putString(KEY_GOAL_SUMMARY, safeSummary)
            .putString(KEY_BLOCKED_PACKAGES, sanitizedPackages.toString())
            .apply()

        call.resolve(JSObject().put("synced", true).put("count", sanitizedPackages.length()))
    }

    private fun hasUsageStatsPermission(ctx: Context): Boolean {
        val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.unsafeCheckOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(),
            ctx.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun isAccessibilityServiceEnabled(ctx: Context): Boolean {
        val expectedService = "${ctx.packageName}/${HanziFocusAccessibilityService::class.java.canonicalName}"
        val enabledServices = Settings.Secure.getString(
            ctx.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false

        val splitter = TextUtils.SimpleStringSplitter(':')
        splitter.setString(enabledServices)
        while (splitter.hasNext()) {
            if (splitter.next().equals(expectedService, ignoreCase = true)) {
                return true
            }
        }
        return false
    }
}
