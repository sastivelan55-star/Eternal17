import type { SeededRandom } from "../config/EnemyDifficulty";
import type {
  DifficultyProfile,
  EnemyAttackDefinition,
  ObservablePlayerAction,
  PlayerTendencySnapshot,
  Vec3Like,
  WeaponCategory,
} from "../types";

interface ActionSample {
  action: ObservablePlayerAction;
  weapon: WeaponCategory;
  distance: number;
  timestamp: number;
}

export interface AdaptiveTactics {
  evaluated: boolean;
  increaseGuard: boolean;
  attemptTimedCounter: boolean;
  increaseLateralReposition: boolean;
  punishHeavyRecovery: boolean;
  useDelayedAdvancingThrust: boolean;
  introduceFeints: boolean;
  closeLongDistance: boolean;
  useEchoDodge: boolean;
  patternBrokenByPlayer: boolean;
  dominantHabitLabel: string;
}

export class ReflectionAdaptation {
  private history: ActionSample[] = [];
  private readonly maxHistory = 32;
  private readonly minSamples = 6;
  private lastWeapon: WeaponCategory = "unknown";
  private weaponSwitchCount = 0;

  constructor(initialSnapshot?: PlayerTendencySnapshot | null) {
    if (initialSnapshot && initialSnapshot.sampleCount >= this.minSamples) {
      this.seedFromAggregate(initialSnapshot);
    }
  }

  private seedFromAggregate(snap: PlayerTendencySnapshot): void {
    const now = snap.lastUpdatedTimestamp || 0;
    const count = Math.min(12, snap.sampleCount);
    for (let i = 0; i < count; i++) {
      const r = i / count;
      let action: ObservablePlayerAction = "light_attack";
      if (r < snap.lightAttackRatio) action = "light_attack";
      else if (r < snap.lightAttackRatio + snap.heavyAttackRatio)
        action = "heavy_attack";
      else if (
        r <
        snap.lightAttackRatio + snap.heavyAttackRatio + snap.parryRatio
      )
        action = "parry";
      else if (snap.preferredDodge === "back") action = "dodge_back";
      this.history.push({
        action,
        weapon: snap.dominantWeapon,
        distance: snap.averageCombatDistance,
        timestamp: now,
      });
    }
  }

  recordObservation(
    action: ObservablePlayerAction,
    weapon: WeaponCategory,
    distance: number,
    timestamp: number,
  ): void {
    if (action === "idle" || action === "move") return;
    if (this.lastWeapon !== "unknown" && weapon !== this.lastWeapon) {
      this.weaponSwitchCount++;
    }
    this.lastWeapon = weapon;

    const prev = this.history[this.history.length - 1];
    if (prev && prev.action === action && timestamp - prev.timestamp < 0.18)
      return;

    this.history.push({ action, weapon, distance, timestamp });
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
  }

  getTendencySnapshot(now = 0): PlayerTendencySnapshot {
    const n = this.history.length;
    if (n === 0) {
      return {
        sampleCount: 0,
        dominantWeapon: "unknown",
        lightAttackRatio: 0,
        heavyAttackRatio: 0,
        parryRatio: 0,
        preferredDodge: "none",
        backDodgeRatio: 0,
        averageCombatDistance: 3.0,
        repeatedComboScore: 0,
        lastUpdatedTimestamp: now,
      };
    }

    let lights = 0;
    let heavies = 0;
    let parries = 0;
    let backDodges = 0;
    let leftDodges = 0;
    let rightDodges = 0;
    let forwardDodges = 0;
    let distSum = 0;
    let repeats = 0;
    const weaponCounts = new Map<WeaponCategory, number>();

    for (let i = 0; i < n; i++) {
      const s = this.history[i];
      distSum += s.distance;
      weaponCounts.set(s.weapon, (weaponCounts.get(s.weapon) ?? 0) + 1);
      if (s.action === "light_attack") lights++;
      else if (s.action === "heavy_attack") heavies++;
      else if (s.action === "parry") parries++;
      else if (s.action === "dodge_back") backDodges++;
      else if (s.action === "dodge_left") leftDodges++;
      else if (s.action === "dodge_right") rightDodges++;
      else if (s.action === "dodge_forward") forwardDodges++;
      if (i > 0 && this.history[i - 1].action === s.action) repeats++;
    }

    let dominantWeapon: WeaponCategory = "unknown";
    let bestW = 0;
    for (const [w, c] of weaponCounts) {
      if (c > bestW) {
        bestW = c;
        dominantWeapon = w;
      }
    }

    const dodgeCounts: [PlayerTendencySnapshot["preferredDodge"], number][] = [
      ["back", backDodges],
      ["left", leftDodges],
      ["right", rightDodges],
      ["forward", forwardDodges],
    ];
    dodgeCounts.sort((a, b) => b[1] - a[1]);
    const preferredDodge = dodgeCounts[0][1] > 0 ? dodgeCounts[0][0] : "none";

    return {
      sampleCount: n,
      dominantWeapon,
      lightAttackRatio: lights / n,
      heavyAttackRatio: heavies / n,
      parryRatio: parries / n,
      preferredDodge,
      backDodgeRatio: backDodges / n,
      averageCombatDistance: distSum / n,
      repeatedComboScore: n > 1 ? repeats / (n - 1) : 0,
      lastUpdatedTimestamp: now,
    };
  }

  evaluateTactics(
    phase: number,
    currentDistance: number,
    currentWeapon: WeaponCategory,
    difficulty: DifficultyProfile,
    rng: SeededRandom,
  ): AdaptiveTactics {
    const snap = this.getTendencySnapshot();
    if (phase < 2 || snap.sampleCount < this.minSamples) {
      return {
        evaluated: false,
        increaseGuard: false,
        attemptTimedCounter: false,
        increaseLateralReposition: false,
        punishHeavyRecovery: false,
        useDelayedAdvancingThrust: false,
        introduceFeints: false,
        closeLongDistance: currentDistance > 6.5,
        useEchoDodge: phase >= 3,
        patternBrokenByPlayer: false,
        dominantHabitLabel:
          snap.sampleCount < this.minSamples
            ? "Observing fighting style..."
            : "Phase 1: Observing",
      };
    }

    // Preserve fair uncertainty & mistakes
    const makesMistake = rng.next() < difficulty.adaptationMistakeRate;
    const recentWeaponChanged =
      snap.dominantWeapon !== "unknown" &&
      currentWeapon !== "unknown" &&
      currentWeapon !== snap.dominantWeapon;
    const patternBrokenByPlayer =
      recentWeaponChanged || this.weaponSwitchCount >= 2;

    const lightSpam = snap.lightAttackRatio >= 0.45 && !makesMistake;
    const heavySpam = snap.heavyAttackRatio >= 0.35 && !makesMistake;
    const backDodgeHabit = snap.backDodgeRatio >= 0.3 && !makesMistake;
    const parryHabit = snap.parryRatio >= 0.25 && !makesMistake;
    const longRangeHabit =
      (snap.averageCombatDistance >= 5.5 || currentDistance >= 6.5) &&
      !makesMistake;

    let label = "Balanced Tactics";
    if (patternBrokenByPlayer) label = "Disrupted by Tactician";
    else if (lightSpam) label = "Countering Light Spam";
    else if (heavySpam) label = "Punishing Heavy Windups";
    else if (parryHabit) label = "Feinting Parry Timing";
    else if (backDodgeHabit) label = "Chasing Back-Dodges";
    else if (longRangeHabit) label = "Closing Distance";

    return {
      evaluated: true,
      increaseGuard: lightSpam && !patternBrokenByPlayer,
      attemptTimedCounter:
        lightSpam && !patternBrokenByPlayer && rng.next() < 0.55,
      increaseLateralReposition: heavySpam && !patternBrokenByPlayer,
      punishHeavyRecovery: heavySpam && !patternBrokenByPlayer,
      useDelayedAdvancingThrust: backDodgeHabit && !patternBrokenByPlayer,
      introduceFeints: parryHabit && !patternBrokenByPlayer,
      closeLongDistance: longRangeHabit,
      useEchoDodge: phase >= 3 && (!patternBrokenByPlayer || rng.next() < 0.5),
      patternBrokenByPlayer,
      dominantHabitLabel: label,
    };
  }

  getAttackBias(tactics: AdaptiveTactics, atk: EnemyAttackDefinition): number {
    if (!tactics.evaluated) return 1.0;
    if (tactics.patternBrokenByPlayer) return 0.9;
    let bias = 1.0;
    if (tactics.attemptTimedCounter && atk.id === "memory_counter") bias *= 1.8;
    if (
      (tactics.useDelayedAdvancingThrust || tactics.introduceFeints) &&
      atk.id === "delayed_feint_thrust"
    ) {
      bias *= 1.75;
    }
    if (tactics.useEchoDodge && atk.id === "echo_eclipse_combo") bias *= 1.45;
    return bias;
  }

  computeCounterDirection(
    playerPos: Vec3Like,
    selfPos: Vec3Like,
    preferredDodge: string,
  ): number {
    const baseAngle = Math.atan2(
      playerPos.x - selfPos.x,
      playerPos.z - selfPos.z,
    );
    if (preferredDodge === "left") return baseAngle - 0.55;
    if (preferredDodge === "right") return baseAngle + 0.55;
    return baseAngle;
  }

  reset(): void {
    this.history = [];
    this.lastWeapon = "unknown";
    this.weaponSwitchCount = 0;
  }
}
