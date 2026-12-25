// Las etapas de una campaña abierta: el `SectionPillbar` de la app más el check de la etapa que el analista cerró
// (ADR 0161 §3). Sin él, cerrar una etapa desde la portada o desde el menú no se veía dentro de la campaña.
// Una etapa cerrada ya no cuenta pendientes: cerrarla es decir que no queda nada por hacer en ella.

import { createContext, useContext } from "react";

import { SectionPillbar, type SectionPillbarProps, type SectionPillbarItem } from "../../../components/SectionPillbar";

const SIN_CERRAR: readonly string[] = [];

/** Las etapas cerradas de la campaña abierta. Las publica `MaterialCampoShell`, que tiene el registro. */
export const EtapasCerradas = createContext<readonly string[]>(SIN_CERRAR);

export function conCierre(items: readonly SectionPillbarItem[], cerradas: readonly string[]): SectionPillbarItem[] {
  return items.map((item) => (cerradas.includes(item.id) ? { ...item, pendientes: 0, lista: true, nota: "Etapa cerrada" } : item));
}

export function SeccionesDeCampana({ items, ...resto }: SectionPillbarProps) {
  return <SectionPillbar {...resto} items={conCierre(items, useContext(EtapasCerradas))} />;
}
