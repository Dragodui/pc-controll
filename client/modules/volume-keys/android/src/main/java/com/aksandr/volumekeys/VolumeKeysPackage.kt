package com.aksandr.volumekeys

import android.content.Context
import android.view.KeyEvent
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityHandler

/** Connects the activity, which receives the keys, with the JS module. */
internal object VolumeKeys {
  /** Receives "up" or "down". While null, the buttons work as usual. */
  @Volatile
  var listener: ((String) -> Unit)? = null
}

class VolumeKeysPackage : Package {
  override fun createReactActivityHandlers(activityContext: Context?): List<ReactActivityHandler> =
    listOf(VolumeKeysHandler())
}

private class VolumeKeysHandler : ReactActivityHandler {
  // Holding the button repeats onKeyDown, so the volume keeps changing.
  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    val direction = direction(keyCode) ?: return false
    val listener = VolumeKeys.listener ?: return false
    listener(direction)
    return true
  }

  // Consumed as well, otherwise Android plays its volume feedback sound.
  override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean =
    direction(keyCode) != null && VolumeKeys.listener != null

  private fun direction(keyCode: Int): String? = when (keyCode) {
    KeyEvent.KEYCODE_VOLUME_UP -> "up"
    KeyEvent.KEYCODE_VOLUME_DOWN -> "down"
    else -> null
  }
}
