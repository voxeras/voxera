package com.voxera.mobile

import android.Manifest
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.RemoteMessage
import io.invertase.firebase.messaging.ReactNativeFirebaseMessagingService

/**
 * Replaces React Native Firebase's messaging service (see AndroidManifest.xml) to add
 * Approve / Reject buttons. The API sends approval pushes as data-only messages, which Android
 * never displays by itself, so this service draws them. Every message is still handed to
 * React Native Firebase afterwards, so JS `onMessage` and the background handler keep working.
 */
class VoxeraMessagingService : ReactNativeFirebaseMessagingService() {

  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val data = remoteMessage.data
    val requestId = data["approvalRequestId"]
    if (remoteMessage.notification == null && data["category"] == "approval" && !requestId.isNullOrBlank()) {
      showApproval(requestId, data)
    }
    super.onMessageReceived(remoteMessage)
  }

  private fun showApproval(requestId: String, data: Map<String, String>) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      return
    }
    val notificationId = requestId.hashCode() and 0x7fffffff
    // voxera://approvals/<id>?action=approve&organizationId=...&workspaceId=... (handled by JS Linking)
    fun link(action: String?): String {
      val uri = Uri.Builder().scheme("voxera").authority("approvals").appendPath(requestId)
      action?.let { uri.appendQueryParameter("action", it) }
      data["organizationId"]?.let { uri.appendQueryParameter("organizationId", it) }
      data["workspaceId"]?.let { uri.appendQueryParameter("workspaceId", it) }
      return uri.build().toString()
    }
    fun open(url: String, code: Int): PendingIntent {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url), this, MainActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        putExtra(EXTRA_NOTIFICATION_ID, notificationId)
      }
      return PendingIntent.getActivity(
        this, notificationId + code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }
    val notification = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.drawable.ic_stat_voxera)
      .setContentTitle(data["title"] ?: "Approval needed")
      .setContentText(data["body"] ?: "")
      .setStyle(NotificationCompat.BigTextStyle().bigText(data["body"] ?: ""))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .setContentIntent(open(link(null), 0))
      .addAction(0, getString(R.string.action_approve), open(link("approve"), 1))
      .addAction(0, getString(R.string.action_reject), open(link("reject"), 2))
      .build()
    NotificationManagerCompat.from(this).notify(notificationId, notification)
  }

  companion object {
    const val CHANNEL_ID = "voxera-default"
    const val EXTRA_NOTIFICATION_ID = "voxera_notification_id"
  }
}
