/**
 * Dev Mode codegen: one tab that returns the same SCREEN.md the UI would emit.
 */

import { PLUGIN_DISPLAY_NAME } from '../constants'
import { buildScreenSpec, makeBudget } from './buildSpec'

let codegenListenersAttached = false

export function registerCodegen(): void {
  if (codegenListenersAttached) return
  codegenListenersAttached = true

  figma.codegen.on('preferenceschange', async () => {
    figma.codegen.refresh()
  })

  figma.codegen.on('generate', async (event) => {
    const focused = event.node
    const focusAsRoot =
      focused.type === 'FRAME' ||
      focused.type === 'COMPONENT' ||
      focused.type === 'COMPONENT_SET' ||
      focused.type === 'INSTANCE' ||
      focused.type === 'SECTION'

    if (!focusAsRoot) {
      return [
        {
          title: PLUGIN_DISPLAY_NAME,
          language: 'PLAINTEXT',
          code: 'Select a frame, component, or section to copy its SCREEN.md.'
        }
      ]
    }

    try {
      const budget = makeBudget('screen', () => {})
      const payload = await buildScreenSpec(
        [focused as SceneNode],
        {
          mode: 'screen',
          includeThumbnail: false,
          dedupeColors: true,
          includeSectionSnapshots: false
        },
        budget
      )
      return [{ title: PLUGIN_DISPLAY_NAME, language: 'PLAINTEXT', code: payload.markdown }]
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return [
        {
          title: PLUGIN_DISPLAY_NAME,
          language: 'PLAINTEXT',
          code: `Could not generate SCREEN.md.\n\n${message}`
        }
      ]
    }
  })
}
