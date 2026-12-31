import type { WorldEventBus } from "../core/WorldEvents";
import { AETHERIA_LOCATIONS, LOCATION_BY_ID } from "../core/WorldRegistry";
import type { LocationDefinition, LocationId, Vec3 } from "../types";

export class DiscoverySystem {
  readonly discovered = new Set<LocationId>();
  currentRegion: LocationId | null = null;
  activeBanner: { title: string; subtitle: string; remaining: number } | null = null;

  constructor(
    private readonly events?: WorldEventBus,
    initialDiscovered: readonly LocationId[] = [],
    private readonly onPersist?: (id: LocationId) => void,
  ) {
    for (const id of initialDiscovered) this.discovered.add(id);
  }

  detectRegionAt(pos: Vec3): LocationDefinition | null {
    for (const loc of AETHERIA_LOCATIONS) {
      if (loc.underground) {
        if (Math.hypot(pos.x - loc.center.x, pos.z - loc.center.z) <= loc.radius && pos.y < 6) {
          return loc;
        }
        continue;
      }
      if (Math.hypot(pos.x - loc.center.x, pos.z - loc.center.z) <= loc.radius) {
        return loc;
      }
    }
    return null;
  }

  update(dt: number, playerPos: Vec3): void {
    if (this.activeBanner) {
      this.activeBanner.remaining = Math.max(0, this.activeBanner.remaining - dt);
      if (this.activeBanner.remaining === 0) this.activeBanner = null;
    }

    const region = this.detectRegionAt(playerPos);
    const nextId = region?.id ?? null;

    if (nextId !== this.currentRegion) {
      const prev = this.currentRegion;
      this.currentRegion = nextId;
      this.events?.emit("RegionChanged", { from: prev, to: nextId });
    }

    if (region && !this.discovered.has(region.id)) {
      this.discovered.add(region.id);
      this.onPersist?.(region.id);
      this.activeBanner = {
        title: region.name.toUpperCase(),
        subtitle: region.subtitle,
        remaining: 4.0,
      };
      this.events?.emit("LocationDiscovered", {
        id: region.id,
        name: region.name,
        subtitle: region.subtitle,
      });
    }
  }

  getLocationInfo(id: LocationId): LocationDefinition | undefined {
    return LOCATION_BY_ID.get(id);
  }
}
