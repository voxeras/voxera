package com.voxera.mobile

import android.content.Intent
import android.os.Bundle
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "VoxeraMobile"

  /**
   * react-native-screens restores its own fragments; passing the saved state through would
   * recreate them twice and crash after the OS kills the app in the background.
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
    dismissActedNotification(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    dismissActedNotification(intent)
  }

  /** An Approve / Reject tap opens the app with a deep link; clear the notification it came from. */
  private fun dismissActedNotification(intent: Intent?) {
    val id = intent?.getIntExtra(VoxeraMessagingService.EXTRA_NOTIFICATION_ID, -1) ?: -1
    if (id >= 0) NotificationManagerCompat.from(this).cancel(id)
  }

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
