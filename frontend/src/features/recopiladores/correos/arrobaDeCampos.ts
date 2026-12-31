// arrobaDeCampos.ts: el "@" que abre la lista de campos de cada persona en un
// texto del panel derecho (ítem 14 del recorrido del 2026-11-26).
//
// Lógica sin React: cuándo un "@" abre la lista, qué campos casan con lo
// escrito después y cómo se recorre la lista con las flechas.

import { paraBuscar } from "../../../lib/busqueda";
import type { MailTemplate } from "../../../api/materialMail";
import { CAMPO_NOMBRE } from "./modeloCorreo";

export type CampoDeArroba = { key: string; label: string };

/** Nombre y los campos que la campaña declara, con el rótulo que ve el equipo. */
export function camposDeCadaPersona(template: Pick<MailTemplate, "fields"> | null): CampoDeArroba[] {
  if (!template) return [];
  return [{ key: CAMPO_NOMBRE, label: "Nombre" }, ...template.fields.map((f) => ({ key: f.key, label: f.label }))];
}

// Al inicio o tras un espacio o un signo de apertura: el "@" de un correo
// (ana@pucp.edu.pe) no abre la lista.
const ARROBA = /(?:^|[\s(¿¡"'])@([\p{L}\p{N}_]*)$/u;

export type ArrobaAbierta = {
  /** Dónde está el "@" en el texto que hay antes del cursor. */
  desde: number;
  /** Lo escrito después del "@". */
  filtro: string;
};

/** El "@" que se está escribiendo, visto desde el texto que hay antes del cursor. */
export function arrobaAntesDelCursor(antes: string): ArrobaAbierta | null {
  const m = ARROBA.exec(antes);
  if (!m) return null;
  const filtro = m[1] ?? "";
  return { desde: antes.length - filtro.length - 1, filtro };
}

function sinTildes(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Los campos cuyo rótulo o llave contiene lo escrito; sin filtro, todos. */
export function camposQueCasan(campos: readonly CampoDeArroba[], filtro: string): CampoDeArroba[] {
  const q = sinTildes(filtro.trim());
  if (!q) return [...campos];
  return campos.filter((c) => sinTildes(c.label).includes(q) || paraBuscar(c.key).includes(q));
}

/** El índice siguiente o anterior, dando la vuelta. */
export function moverActivo(activo: number, total: number, paso: 1 | -1): number {
  return total ? (activo + paso + total) % total : 0;
}
