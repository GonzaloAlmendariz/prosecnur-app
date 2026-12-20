// Qué ofrece "Repetir" para una lámina: con una pregunta, otras preguntas de la misma escala; con varias premisas en un
// gráfico, otros bloques (secciones) de la misma escala. Une los dos modos para que el diálogo y la barra lean lo mismo.

import type { Slide } from "../../../../api/graficos";
import type { VarWithSource } from "../../useVariables";
import { bloqueDeLamina, bloquesCandidatos, payloadConBloque } from "./repetirBloque";
import { candidatas, laminasPorPregunta, payloadConPregunta, premisaDeLamina, rotuloDePremisa, rotuloLaminas, type Premisa } from "./repetirLamina";
import { formatoConteo } from "../../../../lib/formatoNumero";

/** Una opción de la lista: una pregunta o un bloque. `grupo` agrupa la lista; `detalle` va bajo el nombre. */
export type OpcionRepetir = { id: string; rotulo: string; grupo: string; detalle?: string; meta?: string };

export type LecturaRepetir =
  | { ok: false; motivo: string }
  | {
    ok: true;
    modo: "pregunta" | "bloque";
    /** Lo que la lámina dibuja hoy, para el subtítulo del diálogo. */
    actual: string;
    /** Una pregunta de la lámina con sus públicos, para leer la escala. */
    muestra: Premisa;
    opciones: OpcionRepetir[];
    copiar: (id: string) => Record<string, unknown>;
  };

/** Sin variables cargadas sólo se sabe si la lámina se puede repetir (la barra); el diálogo pasa todo. */
export function lecturaRepetir(slide: Slide, variables: readonly VarWithSource[], slides: readonly Slide[] = []): LecturaRepetir {
  const pre = premisaDeLamina(slide);
  if (pre.ok) {
    const { premisa } = pre;
    const rotulo = rotuloDePremisa(premisa, variables);
    const usadas = laminasPorPregunta(slides, slide.id);
    const lista = candidatas(premisa, variables);
    return {
      ok: true,
      modo: "pregunta",
      actual: rotulo,
      muestra: premisa,
      opciones: lista.map((c) => ({ id: c.nombre, rotulo: c.rotulo, grupo: c.seccion, meta: usadas.has(c.nombre) ? rotuloLaminas(usadas.get(c.nombre) ?? []) : undefined })),
      copiar: (id) => {
        const c = lista.find((x) => x.nombre === id);
        return c ? payloadConPregunta(slide, premisa, c, rotulo) : { ...slide.payload };
      },
    };
  }
  const bl = bloqueDeLamina(slide, variables);
  if (!bl.ok) return { ok: false, motivo: pre.motivo.includes("varias") ? bl.motivo : pre.motivo };
  const { bloque } = bl;
  const lista = bloquesCandidatos(bloque, variables);
  const n = bloque.nombres.length;
  return {
    ok: true,
    modo: "bloque",
    actual: `${n} premisas${bloque.seccion ? ` de "${bloque.seccion}"` : ""}`,
    muestra: { nombre: bloque.nombres[0], bases: bloque.bases },
    opciones: lista.map((b) => ({ id: b.seccion, rotulo: b.seccion, grupo: "Secciones con la misma escala", detalle: b.rotulos.join(", "), meta: `${formatoConteo(b.nombres.length)} premisas` })),
    copiar: (id) => {
      const b = lista.find((x) => x.seccion === id);
      return b ? payloadConBloque(slide, bloque, b) : { ...slide.payload };
    },
  };
}

/** Por qué el botón queda apagado: la lámina no se repite, o no hay a qué repetirla. `null` si se puede. */
export function motivoSinRepetir(lectura: LecturaRepetir, bases: number): string | null {
  if (!lectura.ok) return lectura.motivo;
  if (lectura.opciones.length) return null;
  const donde = bases > 1 ? "en todos los públicos de la lámina" : "en esta base";
  return lectura.modo === "bloque"
    ? `Ninguna otra sección tiene dos o más preguntas con la misma escala ${donde}.`
    : `Ninguna otra pregunta usa la misma escala ${donde}.`;
}
