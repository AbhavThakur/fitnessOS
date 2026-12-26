import { BasePage } from '@zeppos/zml/base-page'
import * as hmUI from '@zos/ui'
import { localStorage } from '@zos/storage'
import { start as startService } from '@zos/app-service'

Page(
  BasePage({
    onInit() {},

    build() {
      const last = localStorage.getItem('fitnessos_last_sync')
      const lastLabel = last ? `Last: ${last.slice(5, 16).replace('T', ' ')}` : 'Not synced yet'

      hmUI.createWidget(hmUI.widget.TEXT, {
        x: 40,
        y: 120,
        w: 400,
        h: 48,
        color: 0xf5b82e,
        text_size: 32,
        align_h: hmUI.align.CENTER_H,
        text: 'fitnessOS Sync',
      })

      const statusText = hmUI.createWidget(hmUI.widget.TEXT, {
        x: 40,
        y: 185,
        w: 400,
        h: 40,
        color: 0x94a3b8,
        text_size: 22,
        align_h: hmUI.align.CENTER_H,
        text: lastLabel,
      })

      hmUI.createWidget(hmUI.widget.BUTTON, {
        x: 110,
        y: 255,
        w: 260,
        h: 72,
        radius: 36,
        normal_color: 0xf5b82e,
        press_color: 0xd99b18,
        color: 0x090b10,
        text_size: 26,
        text: 'Sync Now',
        click_func: () => {
          statusText.setProperty(hmUI.prop.TEXT, 'Syncing…')
          startService({
            url: 'app-service/sync',
            complete_func: (info) => {
              statusText.setProperty(
                hmUI.prop.TEXT,
                info?.result ? 'Queued · Auto 2h ON' : 'Start failed',
              )
            },
          })
        },
      })

      hmUI.createWidget(hmUI.widget.TEXT, {
        x: 50,
        y: 350,
        w: 380,
        h: 50,
        color: 0x64748b,
        text_size: 18,
        align_h: hmUI.align.CENTER_H,
        text: 'Runs headless every 2h in background',
      })
    },
  }),
)
