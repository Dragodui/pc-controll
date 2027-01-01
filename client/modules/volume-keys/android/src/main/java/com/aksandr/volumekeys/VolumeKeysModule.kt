package com.aksandr.volumekeys

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class VolumeKeysModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VolumeKeys")

    Events("onVolumeKey")

    Function("setEnabled") { enabled: Boolean ->
      VolumeKeys.listener = if (enabled) {
        { direction -> sendEvent("onVolumeKey", mapOf("direction" to direction)) }
      } else {
        null
      }
    }

    OnDestroy {
      VolumeKeys.listener = null
    }
  }
}
