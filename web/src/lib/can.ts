// Amounts in terms of the watering can (care_settings.can_ml). Without a can everything stays in ml.

export type Share =
  | "sip" | "smallGlass" | "glass"
  | "quarter" | "third" | "half" | "twoThirds" | "threeQuarters" | "full"
  | "cans";

const STEPS: [number, Share][] = [[1 / 4, "quarter"], [1 / 3, "third"], [1 / 2, "half"], [2 / 3, "twoThirds"], [3 / 4, "threeQuarters"], [1, "full"]];

export const CAN_MIN = 200;
export const CAN_MAX = 20_000;

/** What `ml` is in cans, or in glasses when it is too little to judge in the can. `n` only for more than one can (half steps). */
export function share(ml: number | null, canMl: number | null): { key: Share; n: number } | null {
  if (!canMl || !ml || ml <= 0) return null;
  const part = ml / canMl;
  if (part >= 1.25) return { key: "cans", n: Math.round(part * 2) / 2 };
  if (part < 0.2) {
    if (ml <= 60) return { key: "sip", n: 1 };
    if (ml <= 125) return { key: "smallGlass", n: 1 };
    if (ml < 300) return { key: "glass", n: 1 };
  }
  const [, key] = STEPS.reduce((a, b) => (Math.abs(b[0] - part) < Math.abs(a[0] - part) ? b : a));
  return { key, n: 1 };
}
