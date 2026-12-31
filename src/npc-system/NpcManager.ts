import * as T from "three";
import type { CycleEventBus } from "../cycle-system/CycleEvents";
import type { HeightMap } from "../open-world/terrain/HeightMap";
import type { CivilianSnapshot, Phase8NpcAdapter } from "../reaping/NpcIntegrationAdapter";
import { buildNpcRig, type NpcRig } from "./NpcRigBuilder";
import type { NpcActivity, NpcProfile } from "./NpcTypes";

export const DAWNFALL_NPC_PROFILES: readonly NpcProfile[] = [
  {
    id: "npc_lyra",
    name: "Lyra",
    role: "Childhood Friend",
    personality: "Warm, observant, haunted by faint deja vu",
    tunicColor: 0x3b6382,
    accentColor: 0xd4b475,
    hairColor: 0x2c1d18,
    heightScale: 0.96,
    accessory: "scarf",
    homePos: { x: -10, z: 76 },
    workPos: { x: -4, z: 70 },
    shelterPos: { x: -14, z: 78 },
    patrolPos: { x: 2, z: 74 },
    isEssentialStory: true,
  },
  {
    id: "npc_blacksmith",
    name: "Blacksmith",
    role: "Master Smith",
    personality: "Stoic, protective, proud of his forge",
    tunicColor: 0x4b3d35,
    accentColor: 0x7c8691,
    hairColor: 0x1d1917,
    heightScale: 1.07,
    accessory: "hammer",
    homePos: { x: 15, z: 74 },
    workPos: { x: 14, z: 72 },
    shelterPos: { x: 16, z: 78 },
    isEssentialStory: true,
  },
  {
    id: "npc_merchant",
    name: "Merchant",
    role: "Travelling Trader",
    personality: "Shrewd, well-traveled, watchful",
    tunicColor: 0x783238,
    accentColor: 0xc9a56a,
    hairColor: 0x4b3222,
    heightScale: 0.99,
    accessory: "pack",
    homePos: { x: 6, z: 66 },
    workPos: { x: 4, z: 67 },
    shelterPos: { x: 8, z: 78 },
    patrolPos: { x: -2, z: 66 },
  },
  {
    id: "npc_elder",
    name: "Village Elder",
    role: "Lorekeeper",
    personality: "Wise, solemn, keeper of Aetherian myths",
    tunicColor: 0x5c5864,
    accentColor: 0xc9a56a,
    hairColor: 0xc8c4bc,
    heightScale: 0.95,
    accessory: "staff",
    homePos: { x: -4, z: 62 },
    workPos: { x: -3, z: 64 },
    shelterPos: { x: -8, z: 60 },
  },
  {
    id: "npc_guard_1",
    name: "Gate Guard",
    role: "Village Watch",
    personality: "Disciplined, alert",
    tunicColor: 0x3b4452,
    accentColor: 0x9aa4b2,
    hairColor: 0x26211e,
    heightScale: 1.04,
    accessory: "spear",
    homePos: { x: -16, z: 68 },
    workPos: { x: -18, z: 66 },
    shelterPos: { x: -12, z: 70 },
    patrolPos: { x: -12, z: 62 },
  },
  {
    id: "npc_guard_2",
    name: "Bridge Guard",
    role: "Village Watch",
    personality: "Steadfast, cautious",
    tunicColor: 0x3b4452,
    accentColor: 0x9aa4b2,
    hairColor: 0x3a2a20,
    heightScale: 1.03,
    accessory: "spear",
    homePos: { x: 18, z: 64 },
    workPos: { x: 20, z: 60 },
    shelterPos: { x: 12, z: 68 },
    patrolPos: { x: 14, z: 58 },
  },
  {
    id: "npc_farmer_1",
    name: "Farmer Bram",
    role: "Farmer",
    personality: "Simple, hardworking",
    tunicColor: 0x5b6043,
    accentColor: 0xb89c62,
    hairColor: 0x4e3b29,
    heightScale: 1.0,
    accessory: "hat",
    homePos: { x: -22, z: 80 },
    workPos: { x: -24, z: 84 },
    shelterPos: { x: -14, z: 80 },
  },
  {
    id: "npc_farmer_2",
    name: "Farmer Mara",
    role: "Farmer",
    personality: "Kind, observant",
    tunicColor: 0x6b5142,
    accentColor: 0xb89c62,
    hairColor: 0x33221a,
    heightScale: 0.94,
    accessory: "hat",
    homePos: { x: 22, z: 80 },
    workPos: { x: 24, z: 82 },
    shelterPos: { x: 14, z: 80 },
  },
];

export interface NpcRuntime {
  profile: NpcProfile;
  rig: NpcRig;
  position: T.Vector3;
  yaw: number;
  activity: NpcActivity;
  threatened: boolean;
  safe: boolean;
  phase: number;
}

export class NpcManager implements Phase8NpcAdapter {
  readonly group = new T.Group();
  readonly npcs: NpcRuntime[] = [];
  private dangerLevel: "calm" | "disturbed" | "dying" | "reaping" = "calm";
  private emergency = false;
  private unsubs: (() => void)[] = [];
  private time = 0;

  constructor(
    scene: T.Scene,
    private readonly heightMap?: HeightMap,
    cycleEvents?: CycleEventBus,
  ) {
    this.group.name = "AetheriaLivingNPCs";
    for (let i = 0; i < DAWNFALL_NPC_PROFILES.length; i++) {
      const profile = DAWNFALL_NPC_PROFILES[i];
      const rig = buildNpcRig(profile);
      const y = heightMap ? heightMap.sampleHeight(profile.workPos.x, profile.workPos.z) : 4.0;
      const pos = new T.Vector3(profile.workPos.x, y, profile.workPos.z);
      rig.root.position.copy(pos);
      this.group.add(rig.root);
      this.npcs.push({
        profile,
        rig,
        position: pos,
        yaw: 0,
        activity: "working",
        threatened: false,
        safe: false,
        phase: i * 1.17,
      });
    }
    scene.add(this.group);

    if (cycleEvents) {
      this.unsubs.push(
        cycleEvents.on("NPCDangerState", ({ level }) => {
          this.dangerLevel = level;
        }),
        cycleEvents.on("NPCSeekShelter", ({ regionId }) => {
          this.requestEvacuation(regionId);
        }),
        cycleEvents.on("VillageEmergency", ({ active }) => {
          this.emergency = active;
        }),
      );
    }
  }

  findNearestInteractable(playerPos: { x: number; y: number; z: number }, maxDist = 3.2): NpcRuntime | null {
    let best: NpcRuntime | null = null;
    let bestD = Infinity;
    for (const n of this.npcs) {
      const d = Math.hypot(n.position.x - playerPos.x, n.position.z - playerPos.z);
      if (d <= maxDist && d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  update(
    dt: number,
    playerPos: { x: number; y: number; z: number },
    remainingSeconds: number,
    threatPositions: readonly { x: number; z: number }[] = [],
  ): void {
    this.time += dt;

    for (const npc of this.npcs) {
      const distToPlayer = Math.hypot(npc.position.x - playerPos.x, npc.position.z - playerPos.z);
      // Distance optimization: skip detailed animation for distant NPCs
      if (distToPlayer > 95) continue;

      // Threat check
      const nearbyThreat = threatPositions.some(
        (t) => Math.hypot(t.x - npc.position.x, t.z - npc.position.z) < 18,
      );
      if (nearbyThreat) npc.threatened = true;

      // Determine target anchor based on routine + danger
      let tx = npc.profile.workPos.x;
      let tz = npc.profile.workPos.z;
      let moveSpeed = 1.4;

      if (this.emergency || this.dangerLevel === "reaping" || npc.threatened) {
        tx = npc.profile.shelterPos.x;
        tz = npc.profile.shelterPos.z;
        moveSpeed = 3.6;
        npc.activity = Math.hypot(tx - npc.position.x, tz - npc.position.z) < 1.2 ? "sheltered" : "fleeing";
      } else if (this.dangerLevel === "dying" || remainingSeconds <= 120) {
        tx = npc.profile.homePos.x;
        tz = npc.profile.homePos.z;
        moveSpeed = 2.0;
        npc.activity = "alert";
      } else if (npc.profile.patrolPos && Math.sin(this.time * 0.25 + npc.phase) > 0.1) {
        tx = npc.profile.patrolPos.x;
        tz = npc.profile.patrolPos.z;
        npc.activity = "walking";
      } else {
        npc.activity = npc.profile.id === "npc_elder" ? "resting" : "working";
      }

      // Simple obstacle separation from other NPCs
      let sepX = 0;
      let sepZ = 0;
      for (const other of this.npcs) {
        if (other === npc) continue;
        const dx = npc.position.x - other.position.x;
        const dz = npc.position.z - other.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 1.4) {
          sepX += (dx / d) * (1.4 - d) * 1.5;
          sepZ += (dz / d) * (1.4 - d) * 1.5;
        }
      }

      const dx = tx - npc.position.x + sepX;
      const dz = tz - npc.position.z + sepZ;
      const dist = Math.hypot(dx, dz);
      let moving = false;

      if (dist > 0.45 && distToPlayer > 1.7) {
        moving = true;
        const step = Math.min(dist, moveSpeed * dt);
        npc.position.x += (dx / dist) * step;
        npc.position.z += (dz / dist) * step;
        npc.yaw = Math.atan2(dx, dz);
        if (npc.activity !== "fleeing") npc.activity = "walking";
      } else if (distToPlayer < 6.5) {
        // Turn gently toward Jack during proximity
        const pYaw = Math.atan2(playerPos.x - npc.position.x, playerPos.z - npc.position.z);
        npc.yaw = pYaw;
      }

      npc.position.y = this.heightMap
        ? this.heightMap.sampleHeight(npc.position.x, npc.position.z)
        : 4.0;
      npc.rig.root.position.copy(npc.position);
      npc.rig.root.rotation.y = npc.yaw;

      // Procedural limb & head-tracking animation
      const t = this.time + npc.phase;
      if (moving) {
        const stride = Math.sin(t * (npc.activity === "fleeing" ? 11 : 6)) * 0.45;
        npc.rig.leftLeg.rotation.x = stride;
        npc.rig.rightLeg.rotation.x = -stride;
        npc.rig.leftArm.rotation.x = -stride * 0.7;
        npc.rig.rightArm.rotation.x = stride * 0.7;
      } else if (npc.activity === "working") {
        npc.rig.leftLeg.rotation.x = 0;
        npc.rig.rightLeg.rotation.x = 0;
        npc.rig.rightArm.rotation.x = -0.65 + Math.sin(t * 5.2) * 0.45;
        npc.rig.leftArm.rotation.x = Math.sin(t * 1.8) * 0.12;
      } else {
        npc.rig.leftLeg.rotation.x = 0;
        npc.rig.rightLeg.rotation.x = 0;
        npc.rig.leftArm.rotation.x = Math.sin(t * 1.5) * 0.06;
        npc.rig.rightArm.rotation.x = -Math.sin(t * 1.5) * 0.06;
      }

      // Smooth head tracking toward Jack
      if (distToPlayer < 7.0) {
        npc.rig.headPivot.rotation.y = Math.sin(t * 0.8) * 0.06;
        npc.rig.headPivot.rotation.x = -0.05;
      } else {
        npc.rig.headPivot.rotation.y = Math.sin(t * 0.7) * 0.18;
        npc.rig.headPivot.rotation.x = 0;
      }
    }
  }

  // Phase8NpcAdapter implementation
  getAvailableCivilians(): readonly CivilianSnapshot[] {
    return this.npcs.map((n) => ({
      id: n.profile.id,
      name: n.profile.name,
      locationId: "dawnfall_village",
      position: { x: n.position.x, y: n.position.y, z: n.position.z },
      threatened: n.threatened,
      safe: n.safe,
      rewardMemoryId:
        n.profile.id === "npc_lyra"
          ? "rescued_lyra"
          : n.profile.id === "npc_blacksmith"
            ? "rescued_blacksmith"
            : undefined,
    }));
  }

  requestEvacuation(regionId: string): void {
    void regionId;
    this.emergency = true;
    for (const n of this.npcs) {
      if (!n.safe) n.threatened = true;
    }
  }

  requestRescue(civilianId: string): boolean {
    const n = this.npcs.find((x) => x.profile.id === civilianId);
    if (!n || n.safe) return false;
    n.threatened = true;
    return true;
  }

  markCivilianSafe(civilianId: string): void {
    const n = this.npcs.find((x) => x.profile.id === civilianId);
    if (!n) return;
    n.threatened = false;
    n.safe = true;
  }

  getCivilianThreats(): readonly CivilianSnapshot[] {
    return this.getAvailableCivilians().filter((c) => c.threatened && !c.safe);
  }

  restoreCivilianState(): void {
    this.dangerLevel = "calm";
    this.emergency = false;
    for (const n of this.npcs) {
      n.threatened = false;
      n.safe = false;
      n.activity = "working";
      const y = this.heightMap ? this.heightMap.sampleHeight(n.profile.workPos.x, n.profile.workPos.z) : 4.0;
      n.position.set(n.profile.workPos.x, y, n.profile.workPos.z);
      n.rig.root.position.copy(n.position);
    }
  }

  clearTemporaryMemories(): void {
    // Ordinary villagers forget everything across world resets
    this.restoreCivilianState();
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.group.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
