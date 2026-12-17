package dev.andikune.iogetplay

import android.app.Activity
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import org.json.JSONObject
import java.security.MessageDigest
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var downloadManager: DownloadManager
    private lateinit var assetLoader: WebViewAssetLoader
    private val activeDownloadIds = java.util.Collections.synchronizedSet(mutableSetOf<Long>())
    private val completedInstallQueue = java.util.ArrayDeque<Uri>()
    private var pendingInstallUri: Uri? = null
    private var receiverRegistered = false
    private var activityResumed = false

    private val downloadReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action != DownloadManager.ACTION_DOWNLOAD_COMPLETE) return
            val id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
            if (!activeDownloadIds.remove(id)) return
            val query = DownloadManager.Query().setFilterById(id)
            val cursor: Cursor? = downloadManager.query(query)
            cursor?.use {
                if (it.moveToFirst()) {
                    val status = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
                    if (status == DownloadManager.STATUS_SUCCESSFUL) {
                        downloadManager.getUriForDownloadedFile(id)?.let { uri ->
                            runOnUiThread {
                                completedInstallQueue.addLast(uri)
                                if (pendingInstallUri == null && activityResumed) {
                                    pendingInstallUri = completedInstallQueue.pollFirst()
                                    installDownloadedApk()
                                }
                            }
                        }
                    } else if (status == DownloadManager.STATUS_FAILED) {
                        runOnUiThread { Toast.makeText(this@MainActivity, "Unduhan APK gagal. Coba lagi.", Toast.LENGTH_LONG).show() }
                    }
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(247, 248, 252)
        window.navigationBarColor = android.graphics.Color.WHITE
        if (Build.VERSION.SDK_INT >= 23) {
            window.decorView.systemUiVisibility = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        }
        downloadManager = getSystemService(DOWNLOAD_SERVICE) as DownloadManager
        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this)
        webView.setBackgroundColor(android.graphics.Color.rgb(247, 248, 252))
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = false
        webView.settings.allowContentAccess = false
        webView.settings.javaScriptCanOpenWindowsAutomatically = false
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
        webView.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                if (uri.host == "appassets.androidplatform.net") return false
                if (uri.scheme == "https") {
                    openExternal(uri.toString())
                    return true
                }
                return true
            }
        }
        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        registerDownloadReceiver()
    }

    override fun onResume() {
        super.onResume()
        activityResumed = true
        if (pendingInstallUri == null && completedInstallQueue.isNotEmpty()) {
            pendingInstallUri = completedInstallQueue.pollFirst()
            installDownloadedApk()
        }
        webView.post { webView.evaluateJavascript("if(window.iOGetPlayRefreshDownloads)window.iOGetPlayRefreshDownloads();", null) }
    }

    override fun onPause() {
        activityResumed = false
        super.onPause()
    }

    private fun registerDownloadReceiver() {
        val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
        ContextCompat.registerReceiver(this, downloadReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
        receiverRegistered = true
    }

    private inner class AndroidBridge {
        @JavascriptInterface
        fun getSupportedAbis(): String = Build.SUPPORTED_ABIS.joinToString(",")


        @JavascriptInterface
        fun downloadApk(url: String, fileName: String, expectedDigest: String): Long {
            return try {
                val uri = Uri.parse(url)
                val host = uri.host.orEmpty()
                if (uri.scheme != "https" || !(host == "github.com" || host.endsWith(".githubusercontent.com"))) {
                    runOnUiThread { Toast.makeText(this@MainActivity, "Sumber unduhan tidak diizinkan.", Toast.LENGTH_LONG).show() }
                    return -1L
                }
                val safeName = fileName.replace(Regex("[^A-Za-z0-9._-]"), "_").take(120).ifBlank { "aplikasi.apk" }
                val request = DownloadManager.Request(uri)
                    .setTitle(safeName)
                    .setDescription("Mengunduh melalui iO GetPlay")
                    .setMimeType(if (safeName.endsWith(".apk", true)) "application/vnd.android.package-archive" else "application/octet-stream")
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setAllowedOverMetered(true)
                    .setAllowedOverRoaming(false)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "iO GetPlay/$safeName")
                val id = downloadManager.enqueue(request)
                if (expectedDigest.startsWith("sha256:", true)) {
                    getSharedPreferences("downloads", MODE_PRIVATE).edit()
                        .putString("sha256_$id", expectedDigest.substringAfter(":").trim().lowercase())
                        .apply()
                }
                activeDownloadIds.add(id)
                runOnUiThread { Toast.makeText(this@MainActivity, "Unduhan dimulai dan tetap berjalan di latar belakang.", Toast.LENGTH_SHORT).show() }
                id
            } catch (e: Exception) {
                runOnUiThread { Toast.makeText(this@MainActivity, "Tidak dapat memulai unduhan: " + (e.message ?: "kesalahan"), Toast.LENGTH_LONG).show() }
                -1L
            }
        }

        @JavascriptInterface
        fun getDownloadStatus(id: Long): String {
            return try {
                val cursor = downloadManager.query(DownloadManager.Query().setFilterById(id))
                cursor?.use {
                    if (!it.moveToFirst()) return JSONObject().put("id", id).put("status", 16).put("reason", "Unduhan tidak ditemukan").toString()
                    val status = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
                    val downloaded = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                    val total = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                    val reason = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON))
                    val expected = getSharedPreferences("downloads", MODE_PRIVATE).getString("sha256_$id", null)
                    val prefs = getSharedPreferences("downloads", MODE_PRIVATE)
                    var actual: String? = prefs.getString("sha256_actual_$id", null)
                    var checksumValid: Boolean? = if (prefs.contains("sha256_valid_$id")) prefs.getBoolean("sha256_valid_$id", false) else null
                    if (status == DownloadManager.STATUS_SUCCESSFUL && !expected.isNullOrBlank() && actual == null) {
                        actual = calculateSha256(id)
                        if (actual != null) {
                            checksumValid = actual.equals(expected, ignoreCase = true)
                            prefs.edit().putString("sha256_actual_$id", actual)
                                .putBoolean("sha256_valid_$id", checksumValid == true).apply()
                        }
                    }
                    val progress = if (total > 0) (downloaded * 100L / total).toInt() else 0
                    JSONObject().put("id", id).put("status", status).put("downloaded", downloaded)
                        .put("total", total).put("progress", progress).put("reason", reason)
                        .put("checksumExpected", expected ?: JSONObject.NULL)
                        .put("sha256", actual ?: JSONObject.NULL)
                        .put("checksumValid", checksumValid ?: JSONObject.NULL).toString()
                } ?: JSONObject().put("id", id).put("status", 16).put("reason", "Status tidak tersedia").toString()
            } catch (e: Exception) {
                JSONObject().put("id", id).put("status", 16).put("reason", e.message ?: "Kesalahan").toString()
            }
        }

        private fun calculateSha256(id: Long): String? {
            return try {
                val uri = downloadManager.getUriForDownloadedFile(id) ?: return null
                val digest = MessageDigest.getInstance("SHA-256")
                contentResolver.openInputStream(uri)?.use { input ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        digest.update(buffer, 0, count)
                    }
                } ?: return null
                digest.digest().joinToString("") { "%02x".format(it) }
            } catch (_: Exception) { null }
        }

        @JavascriptInterface
        fun removeDownload(id: Long): Boolean {
            return try {
                downloadManager.remove(id) > 0
            } catch (_: Exception) { false }
        }

        @JavascriptInterface
        fun installDownloadedApk(id: Long) {
            runOnUiThread {
                val uri = downloadManager.getUriForDownloadedFile(id)
                if (uri == null) {
                    Toast.makeText(this@MainActivity, "File APK belum siap dipasang.", Toast.LENGTH_SHORT).show()
                } else {
                    completedInstallQueue.addLast(uri)
                    if (pendingInstallUri == null && activityResumed) {
                        pendingInstallUri = completedInstallQueue.pollFirst()
                        installDownloadedApk()
                    }
                }
            }
        }

        @JavascriptInterface
        fun getInstalledAppVersion(packageName: String): String {
            if (!packageName.matches(Regex("^[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+$"))) return ""
            return try {
                @Suppress("DEPRECATION")
                val info = packageManager.getPackageInfo(packageName, 0)
                val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
                (info.versionName ?: "") + "|" + code
            } catch (_: Exception) { "" }
        }

        @JavascriptInterface
        fun launchInstalledApp(packageName: String) {
            if (!packageName.matches(Regex("^[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+$"))) return
            runOnUiThread {
                try {
                    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
                    if (launchIntent != null) startActivity(launchIntent)
                    else Toast.makeText(this@MainActivity, "Aplikasi tidak dapat dibuka.", Toast.LENGTH_SHORT).show()
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "Aplikasi tidak dapat dibuka.", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun shareText(value: String) {
            val text = value.take(4000)
            runOnUiThread {
                try {
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, text)
                    }
                    startActivity(Intent.createChooser(send, "Bagikan aplikasi"))
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "Tidak dapat membuka menu berbagi.", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread { this@MainActivity.openExternal(url) }
        }
    }

    private fun openExternal(url: String) {
        try {
            val uri = Uri.parse(url)
            if (uri.scheme == "https") startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: Exception) {
            Toast.makeText(this, "Tautan tidak dapat dibuka.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun installDownloadedApk() {
        val uri = pendingInstallUri ?: return
        if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
            pendingInstallUri = uri
            Toast.makeText(this, "Izinkan iO GetPlay memasang aplikasi dari sumber ini.", Toast.LENGTH_LONG).show()
            val settings = Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:$packageName"))
            startActivityForResult(settings, REQUEST_INSTALL_PERMISSION)
            return
        }
        try {
            val install = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(install)
            pendingInstallUri = null
            if (completedInstallQueue.isNotEmpty()) {
                pendingInstallUri = completedInstallQueue.removeFirst()
                webView.post { installDownloadedApk() }
            }
        } catch (e: Exception) {
            Toast.makeText(this, "Installer Android tidak dapat dibuka: " + (e.message ?: "kesalahan"), Toast.LENGTH_LONG).show()
        }
    }

    @Deprecated("Deprecated by Android; retained for Android 6–15 compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_INSTALL_PERMISSION) installDownloadedApk()
    }

    @Deprecated("Deprecated by Android; WebView handles in-app navigation")
    override fun onBackPressed() {
        webView.evaluateJavascript("(function(){return !!(window.iOGetPlayBack && window.iOGetPlayBack());})()") { handled ->
            if (handled != "true") finish()
        }
    }

    override fun onDestroy() {
        if (receiverRegistered) {
            try { unregisterReceiver(downloadReceiver) } catch (_: Exception) {}
        }
        webView.destroy()
        super.onDestroy()
    }

    companion object { private const val REQUEST_INSTALL_PERMISSION = 731 }
}
