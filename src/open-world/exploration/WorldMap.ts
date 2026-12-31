import { HALF_WORLD } from "../core/WorldConfig";
import { AETHERIA_LOCATIONS, AETHERIA_RIVER, AETHERIA_ROADS } from "../core/WorldRegistry";
import type { HeightMap } from "../terrain/HeightMap";
import type { LocationId, Vec2, Vec3, WorldWaypoint } from "../types";

export class WorldMapModel {
  zoom = 1.0;
  panX = 0;
  panZ = 0;
  waypoints: WorldWaypoint[] = [];
  selectedLocation: LocationId | null = null;
  private wpSerial = 1;

  worldToMap(wx: number, wz: number, width: number, height: number): { x: number; y: number } {
    const scale = (Math.min(width, height) / (HALF_WORLD * 2)) * this.zoom;
    return {
      x: width * 0.5 + (wx - this.panX) * scale,
      y: height * 0.5 + (wz - this.panZ) * scale,
    };
  }

  mapToWorld(mx: number, my: number, width: number, height: number): Vec2 {
    const scale = (Math.min(width, height) / (HALF_WORLD * 2)) * this.zoom;
    return {
      x: (mx - width * 0.5) / scale + this.panX,
      z: (my - height * 0.5) / scale + this.panZ,
    };
  }

  addWaypoint(wx: number, wz: number, label?: string): WorldWaypoint {
    const wp: WorldWaypoint = {
      id: `wp_${this.wpSerial++}`,
      label: label ?? `Marker ${this.wpSerial - 1}`,
      position: { x: Math.round(wx), z: Math.round(wz) },
    };
    this.waypoints.push(wp);
    return wp;
  }

  removeNearestWaypoint(wx: number, wz: number, maxDist = 28): boolean {
    const idx = this.waypoints.findIndex(
      (w) => Math.hypot(w.position.x - wx, w.position.z - wz) <= maxDist,
    );
    if (idx >= 0) {
      this.waypoints.splice(idx, 1);
      return true;
    }
    return false;
  }

  distanceBetween(a: Vec2, b: Vec2): number {
    return Math.round(Math.hypot(a.x - b.x, a.z - b.z));
  }
}

export class WorldMapRenderer {
  readonly model = new WorldMapModel();
  private terrainCache: HTMLCanvasElement;

  constructor(private readonly heightMap: HeightMap) {
    this.terrainCache = document.createElement("canvas");
    this.terrainCache.width = 400;
    this.terrainCache.height = 400;
    this.bakeTerrainParchment();
  }

  private bakeTerrainParchment(): void {
    const ctx = this.terrainCache.getContext("2d");
    if (!ctx) return;
    const w = this.terrainCache.width;
    const h = this.terrainCache.height;
    const img = ctx.createImageData(w, h);

    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const wx = ((px / w) - 0.5) * (HALF_WORLD * 2);
        const wz = ((py / h) - 0.5) * (HALF_WORLD * 2);
        const sample = this.heightMap.sampleDetails(wx, wz);

        // Parchment contour shading driven by actual terrain elevation & slope
        const contour = Math.abs((sample.height % 4) - 2) < 0.25 ? -18 : 0;
        let r = 204 + sample.height * 0.65 + contour;
        let g = 186 + sample.height * 0.45 + contour;
        let b = 152 + sample.height * 0.2 + contour;

        if (sample.biome === "ashen_waste" || sample.biome === "volcanic_ruin") {
          r -= 24;
          g -= 36;
          b -= 34;
        } else if (sample.biome === "forest") {
          r -= 16;
          g -= 6;
          b -= 18;
        }
        const idx = (py * w + px) * 4;
        img.data[idx] = Math.max(20, Math.min(245, r));
        img.data[idx + 1] = Math.max(20, Math.min(245, g));
        img.data[idx + 2] = Math.max(20, Math.min(245, b));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  render(
    canvas: HTMLCanvasElement,
    playerPos: Vec3,
    playerYaw: number,
    discovered: ReadonlySet<LocationId>,
  ): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = "#191512";
    ctx.fillRect(0, 0, w, h);

    // Draw baked terrain scaled with pan/zoom
    const topLeft = this.model.worldToMap(-HALF_WORLD, -HALF_WORLD, w, h);
    const botRight = this.model.worldToMap(HALF_WORLD, HALF_WORLD, w, h);
    ctx.drawImage(
      this.terrainCache,
      topLeft.x,
      topLeft.y,
      botRight.x - topLeft.x,
      botRight.y - topLeft.y,
    );

    // Draw Silver River
    ctx.strokeStyle = "#487c8c";
    ctx.lineWidth = Math.max(2, 4 * this.model.zoom);
    ctx.beginPath();
    AETHERIA_RIVER.points.forEach((pt, i) => {
      const m = this.model.worldToMap(pt.x, pt.z, w, h);
      if (i === 0) ctx.moveTo(m.x, m.y);
      else ctx.lineTo(m.x, m.y);
    });
    ctx.stroke();

    // Draw Roads
    for (const road of AETHERIA_ROADS) {
      ctx.strokeStyle = road.kind === "shortcut" ? "rgba(92,70,48,0.65)" : "#5c4630";
      ctx.lineWidth = Math.max(1.2, (road.kind === "primary" ? 2.4 : 1.5) * this.model.zoom);
      ctx.setLineDash(road.kind === "shortcut" ? [4, 4] : []);
      ctx.beginPath();
      road.points.forEach((pt, i) => {
        const m = this.model.worldToMap(pt.x, pt.z, w, h);
        if (i === 0) ctx.moveTo(m.x, m.y);
        else ctx.lineTo(m.x, m.y);
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Fog of discovery + Location markers
    for (const loc of AETHERIA_LOCATIONS) {
      const m = this.model.worldToMap(loc.center.x, loc.center.z, w, h);
      const isFound = discovered.has(loc.id);

      if (!isFound) {
        ctx.fillStyle = "rgba(18, 16, 15, 0.42)";
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(14, 24 * this.model.zoom), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isFound ? "#c9a56a" : "#786e60";
      ctx.strokeStyle = "#14110f";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFound ? "#1b140f" : "#4a4339";
      ctx.font = "600 11px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(isFound ? loc.name : "???", m.x, m.y - 9);
    }

    // Custom Waypoints
    for (const wp of this.model.waypoints) {
      const m = this.model.worldToMap(wp.position.x, wp.position.z, w, h);
      const dist = this.model.distanceBetween({ x: playerPos.x, z: playerPos.z }, wp.position);
      ctx.fillStyle = "#a52b32";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - 7);
      ctx.lineTo(m.x + 5, m.y);
      ctx.lineTo(m.x, m.y + 7);
      ctx.lineTo(m.x - 5, m.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1b140f";
      ctx.font = "10px system-ui, sans-serif";
      ctx.fillText(`${wp.label} (${dist}m)`, m.x, m.y + 16);
    }

    // Player marker & facing chevron
    const pm = this.model.worldToMap(playerPos.x, playerPos.z, w, h);
    ctx.save();
    ctx.translate(pm.x, pm.y);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = "#2b6e8c";
    ctx.strokeStyle = "#f2ebdd";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
