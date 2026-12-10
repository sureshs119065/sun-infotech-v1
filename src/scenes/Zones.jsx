import StaticMerge from './perf/StaticMerge'
import { useMemo } from 'react'
import { ZONES, ZONE_DEFAULTS } from './roomConfig'
import { groupByZone } from './carouselLayouts'
import LaptopZone from './LaptopZone'
import MobileZone from './MobileZone'
import AccessoriesZone from './AccessoriesZone'
import ServiceZone from './ServiceZone'

// Places each zone in the room. Labels come from settings.zone_labels, visibility from settings.zones_visible.
const BUILT = {
  laptops: LaptopZone,
  mobiles: MobileZone,
  accessories: AccessoriesZone,
  services: ServiceZone,
}

export default function Zones({ settings, services, products }) {
  const byZone = useMemo(() => groupByZone(products), [products])
  const labels = { ...ZONE_DEFAULTS.labels, ...(settings?.zone_labels || {}) }
  const visible = { ...ZONE_DEFAULTS.visible, ...(settings?.zones_visible || {}) }
  return (
    <>
      {Object.entries(BUILT).map(([name, Zone]) =>
        visible[name] === false ? null : (
          <group key={name} name={`zone-${name}`} position={ZONES[name].position} rotation={[0, ZONES[name].rotationY, 0]}>
            <StaticMerge>
              <Zone label={labels[name]} services={name === 'services' ? services : undefined} products={byZone[name]} />
            </StaticMerge>
          </group>
        )
      )}
    </>
  )
}
