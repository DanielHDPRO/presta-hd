package com.prestahd.pro

import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import java.io.File

class WhatsAppShareModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "WhatsAppShare"

    /**
     * Share an image directly to a specific WhatsApp (or WhatsApp Business) contact.
     * @param imagePath   Local file path of the image (e.g. from react-native-view-shot)
     * @param phone       Phone number with country code, digits only (e.g. "51987654321")
     * @param useWaBusiness  true = WhatsApp Business, false = WhatsApp Normal
     * @param promise     Resolved on success, rejected on error
     */
    @ReactMethod
    fun shareImageToContact(
        imagePath: String,
        phone: String,
        useWaBusiness: Boolean,
        promise: Promise
    ) {
        try {
            val currentActivity = currentActivity
                ?: return promise.reject("NO_ACTIVITY", "No hay actividad activa")

            val imageFile = File(imagePath.replace("file://", ""))
            if (!imageFile.exists()) {
                return promise.reject("FILE_NOT_FOUND", "Imagen no encontrada: $imagePath")
            }

            // Build a content:// URI via FileProvider so WhatsApp can read it
            val authority = "${reactApplicationContext.packageName}.rnshare.fileprovider"
            val contentUri: Uri = FileProvider.getUriForFile(
                reactApplicationContext,
                authority,
                imageFile
            )

            val packageName = if (useWaBusiness) "com.whatsapp.w4b" else "com.whatsapp"
            val jid = "${phone}@s.whatsapp.net"

            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "image/png"
                setPackage(packageName)
                putExtra("jid", jid)
                putExtra(Intent.EXTRA_STREAM, contentUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            // Check if the target WhatsApp package is installed
            val resolved = reactApplicationContext.packageManager.resolveActivity(intent, 0)
            if (resolved != null) {
                currentActivity.startActivity(intent)
                promise.resolve("ok")
            } else {
                // Fallback: try the other WhatsApp variant
                val fallbackPackage = if (useWaBusiness) "com.whatsapp" else "com.whatsapp.w4b"
                val fallbackIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "image/png"
                    setPackage(fallbackPackage)
                    putExtra("jid", jid)
                    putExtra(Intent.EXTRA_STREAM, contentUri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                val fallbackResolved = reactApplicationContext.packageManager.resolveActivity(fallbackIntent, 0)
                if (fallbackResolved != null) {
                    currentActivity.startActivity(fallbackIntent)
                    promise.resolve("ok_fallback")
                } else {
                    promise.reject("WHATSAPP_NOT_FOUND", "WhatsApp no está instalado en este dispositivo")
                }
            }
        } catch (e: Exception) {
            promise.reject("SHARE_ERROR", e.message ?: "Error desconocido al compartir")
        }
    }
}
