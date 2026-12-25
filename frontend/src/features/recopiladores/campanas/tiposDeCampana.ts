// tiposDeCampana.ts: el ícono de cada tipo de campaña y sus etapas según el manifiesto (ADR 0161).

import type { CampanaMaterial, TipoDeCampana } from "../../../api/materialCampanas";
import { PROSECNUR_MODULES } from "../../../lib/modules";
import { Backpack, Mail, MapPinned, PhoneCall, ShieldCheck, type LucideIcon } from "../../../vendor/lucide-react";

export const ICONO_DEL_TIPO: Readonly<Record<CampanaMaterial["tipo"], LucideIcon>> = {
  aulas: Backpack,
  territorial: MapPinned,
  correo: Mail,
  telefonica: PhoneCall,
  supervision: ShieldCheck,
};

const MODOS_DE_MATERIAL = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos ?? [];

/** Las etapas de una campaña de ese tipo, en el orden del manifiesto. */
export function seccionesDelTipo(tipo: TipoDeCampana): { id: string; label: string }[] {
  const modo = MODOS_DE_MATERIAL.find((m) => m.id === tipo);
  return (modo?.sections ?? []).map((s) => ({ id: s.id, label: s.label }));
}
