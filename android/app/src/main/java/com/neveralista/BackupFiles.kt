package com.neveralista

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.Executors

class BackupFiles(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val worker = Executors.newSingleThreadExecutor()
    private data class Request(val promise: Promise, val text: String?)
    private var pending: Request? = null

    override fun getName() = "BackupFiles"

    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != REQUEST) return
            val request = pending ?: return
            pending = null
            val uri = data?.data
            if (resultCode != Activity.RESULT_OK || uri == null) {
                request.promise.resolve(null)
                return
            }
            worker.execute {
                try {
                    require(uri.scheme == "content")
                    val resolver = context.contentResolver
                    if (request.text != null) {
                        val bytes = request.text.toByteArray()
                        checkNotNull(resolver.openOutputStream(uri, "wt")).use { it.write(bytes) }
                        request.promise.resolve(true)
                    } else {
                        val output = ByteArrayOutputStream()
                        checkNotNull(resolver.openInputStream(uri)).use { input ->
                            val buffer = ByteArray(8192)
                            while (true) {
                                val size = input.read(buffer)
                                if (size < 0) break
                                require(output.size() + size <= LIMIT)
                                output.write(buffer, 0, size)
                            }
                        }
                        request.promise.resolve(output.toByteArray().decodeToString(throwOnInvalidSequence = true))
                    }
                } catch (e: Exception) {
                    request.promise.reject("BACKUP_IO", e)
                }
            }
        }
    }

    init { context.addActivityEventListener(listener) }

    @ReactMethod
    fun select(text: String?, promise: Promise) {
        context.runOnUiQueueThread {
            if (pending != null) {
                promise.reject("BUSY", "Picker already open")
                return@runOnUiQueueThread
            }
            try {
                val intent = if (text == null) {
                    Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*")
                } else {
                    Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE, fileName())
                }
                pending = Request(promise, text)
                checkNotNull(context.currentActivity).startActivityForResult(intent.addCategory(Intent.CATEGORY_OPENABLE), REQUEST)
            } catch (e: Exception) {
                pending = null
                promise.reject("PICKER", e)
            }
        }
    }

    @ReactMethod
    fun clearCache(promise: Promise) {
        worker.execute {
            try {
                File(context.cacheDir, "backup-share").listFiles()?.forEach {
                    check(it.delete() || !it.exists())
                }
                promise.resolve(null)
            } catch (e: Exception) {
                promise.reject("BACKUP_CACHE", e)
            }
        }
    }

    @ReactMethod
    fun share(text: String, promise: Promise) {
        worker.execute {
            try {
                val folder = File(context.cacheDir, "backup-share")
                folder.mkdirs()
                folder.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86400000L }
                    ?.forEach { it.delete() }
                val file = File(folder, fileName())
                file.writeText(text)
                val uri = FileProvider.getUriForFile(context, context.packageName + ".backups", file)
                val intent = Intent(Intent.ACTION_SEND).setType("application/json")
                    .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                intent.clipData = ClipData.newRawUri(file.name, uri)
                context.startActivity(Intent.createChooser(intent, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("SHARE", e)
            }
        }
    }

    override fun invalidate() {
        context.removeActivityEventListener(listener)
        worker.shutdown()
        super.invalidate()
    }

    private fun fileName() = "NeveraLista-${System.currentTimeMillis()}.json"

    companion object {
        const val REQUEST = 18523
        const val LIMIT = 16 * 1024 * 1024
    }
}
