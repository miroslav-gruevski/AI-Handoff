import type { DesignMdModel } from '../../shared/designMd'

import type { InstanceObservation } from './collect'
import { synthesizeComponentProps } from './componentProps'

/** Style props for components that were not in the async resolve cap. */
export function fillComponentPropsFromInstances(
  model: DesignMdModel,
  instances: Map<string, InstanceObservation>
): void {
  for (const c of model.components) {
    if (c.isIcon) continue
    if (Object.keys(c.props).length > 0) continue
    const obs = instances.get(c.name)
    if (!obs) continue
    const props = synthesizeComponentProps(obs.sampleInstance, model)
    if (Object.keys(props).length > 0) c.props = props
  }
}
