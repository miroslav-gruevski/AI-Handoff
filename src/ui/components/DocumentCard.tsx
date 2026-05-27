/** @jsx h */
import { IconLayerGroup16 } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import { copy } from '../copy'
import { SetupRowCard } from './SetupRowCard'

export function DocumentCard(): JSX.Element {
  return (
    <SetupRowCard
      tone="context"
      icon={<IconLayerGroup16 />}
      title={copy.setup.documentReadyTitle}
      detail={copy.setup.documentReadyBody}
    />
  )
}
