// Preguntas adicionales de un segmento en una base (R21, sobre el ADR 0107).
//
// Un territorio cuyas opciones viven en dos preguntas (`distrito_lima` y
// `distrito_otro`) se une en una sola variable: además de la pregunta de
// origen, la base suma otras, cada una con su mapa a la escala del segmento.
// Por caso cuenta el primer valor con destino, recorriendo el origen y luego
// las adicionales en orden; el backend aplica esa regla.
//
// Aquí vive lo que decide sobre las adicionales: altas, bajas, cambio de
// pregunta, qué preguntas quedan para elegir, su validación, su cuerpo del POST
// y sus textos. Sólo importa tipos de `segmentosModel`, que delega aquí.

import type { AdicionalEnBase, PreguntaADeclarar } from "../../../api/segmentos";
import type { VariableDeBase } from "../../../api/equivalencias";
import { enumerar } from "../../../lib/enumerar";
import type { AdicionalBorrador, EntradaBorrador, EstadoBorradorBase, PreguntaBorrador } from "./segmentosModel";

const PREFIJO_CLAVE = "a";

function claveNueva(adicionales: readonly AdicionalBorrador[]): string {
  const max = adicionales.reduce((m, a) => Math.max(m, Number(a.clave.slice(PREFIJO_CLAVE.length)) || 0), 0);
  return `${PREFIJO_CLAVE}${max + 1}`;
}

/** Las adicionales guardadas, como borrador: cada una con su clave estable. */
export function adicionalesDesde(guardadas: readonly AdicionalEnBase[] | undefined): AdicionalBorrador[] {
  return (guardadas ?? [])
    .filter((a) => a.origen)
    .map((a, i) => ({ clave: `${PREFIJO_CLAVE}${i + 1}`, origen: a.origen, mapa: { ...a.mapa }, marcados: [] }));
}

/** Una adicional nueva, sin pregunta elegida, al final de la lista. */
export function agregarAdicional(e: EntradaBorrador): EntradaBorrador {
  const nueva: AdicionalBorrador = { clave: claveNueva(e.adicionales), origen: "", mapa: {}, marcados: [] };
  return { ...e, adicionales: [...e.adicionales, nueva] };
}

export function quitarAdicional(e: EntradaBorrador, clave: string): EntradaBorrador {
  return { ...e, adicionales: e.adicionales.filter((a) => a.clave !== clave) };
}

/** Cambiar la pregunta de una adicional limpia su mapa, igual que el origen. */
export function origenDeAdicional(e: EntradaBorrador, clave: string, variable: string): EntradaBorrador {
  return {
    ...e,
    adicionales: e.adicionales.map((a) =>
      a.clave !== clave || a.origen === variable ? a : { ...a, origen: variable, mapa: {}, marcados: [] }),
  };
}

/**
 * Aplica `cambio` a la pregunta de la entrada: el origen si `adicional` no
 * viene, o la adicional con esa clave. Las demás no se tocan.
 */
export function conPregunta(
  e: EntradaBorrador,
  adicional: string | undefined,
  cambio: (p: PreguntaBorrador) => PreguntaBorrador,
): EntradaBorrador {
  if (!adicional) {
    const { origen, mapa, marcados } = cambio(e);
    return { ...e, origen, mapa, marcados };
  }
  return {
    ...e,
    adicionales: e.adicionales.map((a) => {
      if (a.clave !== adicional) return a;
      const { origen, mapa, marcados } = cambio(a);
      return { ...a, origen, mapa, marcados };
    }),
  };
}

/** Los mapas de la entrada (origen y adicionales) pasados por `f`; cambiar la escala los toca a todos. */
export function conTodosLosMapas(
  e: EntradaBorrador,
  f: (mapa: Readonly<Record<string, string>>) => Record<string, string>,
): EntradaBorrador {
  return { ...e, mapa: f(e.mapa), adicionales: e.adicionales.map((a) => ({ ...a, mapa: f(a.mapa) })) };
}

/** Las preguntas de la entrada que ya se usan, salvo la adicional `excepto`. */
function usadas(e: Pick<EntradaBorrador, "origen" | "adicionales">, excepto?: string): Set<string> {
  const out = new Set<string>();
  if (e.origen) out.add(e.origen);
  for (const a of e.adicionales) if (a.clave !== excepto && a.origen) out.add(a.origen);
  return out;
}

/** Lo que se ofrece para una adicional: todo menos el origen y las otras adicionales de la base. */
export function opcionesParaAdicional(
  opciones: readonly VariableDeBase[],
  e: Pick<EntradaBorrador, "origen" | "adicionales">,
  clave: string,
): VariableDeBase[] {
  const fuera = usadas(e, clave);
  return opciones.filter((o) => !fuera.has(o.name));
}

/**
 * Si se ofrece agregar otra: con el origen elegido, sin una adicional que
 * todavía espera su pregunta y con alguna pregunta libre en la base.
 */
export function puedeAgregarAdicional(
  opciones: readonly VariableDeBase[] | null,
  e: Pick<EntradaBorrador, "origen" | "adicionales">,
): boolean {
  if (!e.origen || !opciones || e.adicionales.some((a) => !a.origen)) return false;
  const fuera = usadas(e);
  return opciones.some((o) => !fuera.has(o.name));
}

/**
 * Lo que impide guardar las adicionales de una base, en el orden del editor.
 * `validos` son los códigos de la escala.
 */
export function erroresDeAdicionales(base: string, e: EntradaBorrador, validos: ReadonlySet<string>): string[] {
  if (e.adicionales.length === 0) return [];
  if (!e.origen) return [`En ${base}, elige la pregunta de origen antes de las adicionales.`];
  const errores: string[] = [];
  const vistas = new Set([e.origen]);
  for (const [i, a] of e.adicionales.entries()) {
    const rotulo = rotuloAdicional(i, e.adicionales.length).toLowerCase();
    if (!a.origen) {
      errores.push(`En ${base}, elige la ${rotulo} o quítala.`);
      continue;
    }
    if (vistas.has(a.origen)) {
      errores.push(`En ${base}, ${a.origen} ya se usa en este segmento.`);
      continue;
    }
    vistas.add(a.origen);
    if (!Object.values(a.mapa).some((d) => validos.has(d))) {
      errores.push(`En ${base}, asigna al menos un código de ${a.origen} a la escala.`);
    }
  }
  return errores;
}

/** Las adicionales del POST, en orden, con sólo destinos de la escala o "sin dato". */
export function adicionalesParaGuardar(e: EntradaBorrador, validos: ReadonlySet<string>): PreguntaADeclarar[] {
  return e.adicionales
    .filter((a) => a.origen)
    .map((a) => ({
      origen: a.origen,
      mapa: Object.fromEntries(Object.entries(a.mapa).filter(([, d]) => d === "" || validos.has(d))),
    }));
}

/** "Pregunta adicional" si hay una; numeradas si hay varias. */
export function rotuloAdicional(indice: number, total: number): string {
  return total <= 1 ? "Pregunta adicional" : `Pregunta adicional ${indice + 1}`;
}

/** La consecuencia que no se ve: qué cuenta cuando un caso responde más de una pregunta. */
export function textoReglaAdicionales(nAdicionales: number): string {
  if (nAdicionales <= 0) return "";
  return nAdicionales === 1
    ? "Si un caso responde las dos, cuenta la primera."
    : "Si un caso responde más de una, cuenta la primera.";
}

/** "distrito_lima y distrito_otro": las preguntas de la base, en orden. */
export function preguntasEnLlano(e: { origen: string; adicionales?: readonly { origen: string }[] }): string {
  return enumerar([e.origen, ...(e.adicionales ?? []).map((a) => a.origen)]);
}

/**
 * El estado de la base con sus adicionales: sin origen manda; si no, basta una
 * adicional sin pregunta o sin completar para que la base quede por completar.
 */
export function estadoConAdicionales(
  delOrigen: EstadoBorradorBase,
  deAdicionales: readonly EstadoBorradorBase[],
): EstadoBorradorBase {
  if (delOrigen === "sin_origen") return "sin_origen";
  return deAdicionales.some((s) => s !== "definido") ? "incompleto" : delOrigen;
}

/** La clave con que el editor lee los valores observados de una pregunta de la base. */
export function claveDeLectura(base: string, adicional?: string): string {
  return adicional ? `${base}\u0001${adicional}` : base;
}
