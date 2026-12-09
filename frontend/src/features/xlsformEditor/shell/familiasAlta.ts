// Familias del menú «Añadir pieza» (2026-10-20). Pedido de Gonzalo: cada tipo con su sello solo, sin recuadro, y
// agrupado por familia con un rótulo chico, para que se distinga de un vistazo. La familia sale del catálogo de tipos
// del kit (la misma que tiñe el sello), así el grupo y el color no pueden contradecirse.

import { tipoPregunta, type FamiliaTipo } from "../kit";
import type { AddMenuItem } from "../types";
import { bloque, esBloque, idDeBloque } from "../state/bloquesListos";

export type FamiliaAlta = "bloques" | "texto" | "opciones" | "fecha" | "multimedia" | "estructura" | "calculo" | "oculto" | "automatico";

export const FAMILIAS_ALTA: readonly { id: FamiliaAlta; nombre: string }[] = [
  // Lo más usado primero (2026-12-09): las preguntas con opciones quedaban debajo del pliegue, detrás de los bloques.
  { id: "opciones", nombre: "Opciones" },
  { id: "texto", nombre: "Texto y números" },
  // Varias piezas armadas de una vez: la cascada de lugares, el listado de personas y sus preguntas (2026-12-07).
  { id: "bloques", nombre: "Bloques listos" },
  { id: "fecha", nombre: "Fecha y lugar" },
  { id: "multimedia", nombre: "Multimedia" },
  { id: "estructura", nombre: "Estructura" },
  { id: "calculo", nombre: "Cálculo y nota" },
  { id: "oculto", nombre: "Campos ocultos" },
  // Los llena el dispositivo y sirven para auditar la entrevista: hora, lugar, equipo (decisión de Gonzalo, 2026-12-02).
  { id: "automatico", nombre: "Campos de auditoría" },
];

/** Clave del menú → tipo XLSForm cuyo sello se pinta. */
export const BASE_DE_CLAVE: Readonly<Record<string, string>> = {
  section: "begin_group",
  section_end: "end_group",
  repeat: "begin_repeat",
  "start+end": "start",
  // Escala Likert: una selección única con apariencia `likert` (2026-12-08).
  likert: "select_one",
};

export function baseDeClave(key: string): string {
  if (esBloque(key)) return bloque(idDeBloque(key))?.sello ?? "begin_group";
  if (key.startsWith("oculto:")) return "hidden";
  return BASE_DE_CLAVE[key] ?? key;
}

const FAMILIA_DE_TIPO: Record<FamiliaTipo, FamiliaAlta> = {
  texto: "texto",
  numero: "texto",
  opciones: "opciones",
  fecha: "fecha",
  ubicacion: "fecha",
  evidencia: "multimedia",
  seccion: "estructura",
  repeticion: "estructura",
  calculo: "calculo",
  nota: "calculo",
  metadato: "automatico",
  otro: "estructura",
};

export function familiaDeAlta(key: string): FamiliaAlta {
  if (esBloque(key)) return "bloques";
  if (key === "hidden" || key.startsWith("oculto:")) return "oculto";
  return FAMILIA_DE_TIPO[tipoPregunta(baseDeClave(key)).familia];
}

/** Los ítems en el orden de las familias; las familias sin ítems no aparecen. */
export function agruparAlta(items: readonly AddMenuItem[]): { id: FamiliaAlta; nombre: string; items: AddMenuItem[] }[] {
  return FAMILIAS_ALTA
    .map((f) => ({ ...f, items: items.filter((i) => familiaDeAlta(i.key) === f.id) }))
    .filter((g) => g.items.length > 0);
}
