import type { ComponentType } from "react";
import type { BootManifestPeekItem } from "../../api/bootClient";
import { PROSECNUR_PRIMARY_ACTIVE_MODULES } from "../../lib/modules";

/**
 * Las luces de módulos de un proyecto reciente: los módulos con datos según el resumen que viaja en manifest.json
 * (modules_summary), leído sin abrir el proyecto. Vivía en BootGate; lo comparten el selector de un proyecto y el
 * lobby (ADR 0154).
 */
const BOOT_ALIVE_STATES = new Set(["ready", "active", "warning"]);

export const BOOT_MODULE_STATE_LABEL: Record<string, string> = {
  ready: "listo",
  active: "en curso",
  warning: "por revisar",
  pending: "sin empezar",
};

export type BootModuleLight = {
  slug: string;
  label: string;
  Icon: ComponentType<{ size?: number | string; strokeWidth?: number | string; "aria-hidden"?: boolean | "true" | "false" }>;
  accent: string;
  soft: string;
  border: string;
  state: string;
};

function normalizeAddedSlugs(added?: string[] | string | null): string[] | null {
  if (Array.isArray(added)) return added;
  if (typeof added === "string" && added) return [added];
  return null;
}

export function projectModuleLights(peek?: BootManifestPeekItem): BootModuleLight[] {
  const summary = peek?.modules_summary;
  if (!summary || typeof summary !== "object") return [];
  const states = summary.states && typeof summary.states === "object" ? summary.states : {};
  const added = normalizeAddedSlugs(summary.added);
  return PROSECNUR_PRIMARY_ACTIVE_MODULES
    .map((module) => ({ module, state: String(states[module.slug] ?? "pending") }))
    .filter(({ module, state }) =>
      added ? added.includes(module.slug) : BOOT_ALIVE_STATES.has(state),
    )
    .map(({ module, state }) => ({
      slug: module.slug,
      label: module.shortLabel,
      Icon: module.icon,
      accent: module.tone.accent,
      soft: module.tone.accentSoft,
      border: module.tone.accentBorder,
      state,
    }));
}
