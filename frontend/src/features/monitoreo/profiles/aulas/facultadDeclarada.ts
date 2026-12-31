/**
 * Las decisiones de la pantalla que declara la facultad, fuera del componente.
 *
 * El estudio DECLARA qué pregunta del cuestionario dice la facultad y qué
 * significa cada uno de sus códigos —la plataforma manda «7», no «Ciencias y
 * Artes de la Comunicación»—. Sin eso no hay cruce, y adivinarlo sería inventar
 * justo el dato que el control existe para vigilar.
 *
 * Lo que sí se puede hacer es PROPONER: cuando el código es el propio nombre de
 * la facultad, el par se ve en los dos lados y se ofrece. Un código numérico no
 * dice qué facultad es, y emparejarlo por su posición en la lista cruzaba
 * nombres idénticos cuando las dos listas se ordenan distinto: esos quedan sin
 * declarar. Al guardar, el motor devuelve cuánto coincide.
 */

import { formatoConteo } from "../../../../lib/formatoNumero";
import { pctPerfil } from "./kpisDeAulas";

export type MapaFacultades = Record<string, string>;

/** Los códigos de la variable, en orden numérico cuando lo son. */
export function codigosOrdenados(valores: ReadonlyArray<string>): string[] {
  const v = Array.from(new Set((valores ?? []).map((x) => String(x ?? "").trim())))
    .filter((x) => x !== "");
  const numericos = v.every((x) => /^\d+$/.test(x));
  return numericos ? v.sort((a, b) => Number(a) - Number(b)) : v.sort();
}

/** El nombre sin tildes, mayúsculas, signos ni espacios de más: así se comparan los dos lados. */
function nombreComparable(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * La propuesta: cada código que se llama igual que una facultad del plan.
 * Un nombre que en cualquiera de las dos listas se repite no se propone, porque
 * no se sabe cuál de los dos es.
 */
export function propuestaPorNombre(
  codigos: ReadonlyArray<string>, facultades: ReadonlyArray<string>,
): MapaFacultades {
  const porNombre = new Map<string, string[]>();
  for (const f of new Set((facultades ?? []).map((x) => String(x ?? "").trim()))) {
    const clave = nombreComparable(f);
    if (clave) porNombre.set(clave, [...(porNombre.get(clave) ?? []), f]);
  }
  const lista = codigosOrdenados(codigos);
  const veces = new Map<string, number>();
  lista.forEach((k) => veces.set(nombreComparable(k), (veces.get(nombreComparable(k)) ?? 0) + 1));
  const out: MapaFacultades = {};
  for (const k of lista) {
    const clave = nombreComparable(k);
    const iguales = porNombre.get(clave) ?? [];
    if (iguales.length === 1 && veces.get(clave) === 1) out[k] = iguales[0];
  }
  return out;
}

/** ¿El par declarado es el de los nombres iguales? Es lo que dice la fila al lado de su facultad. */
export function esMismoNombre(codigo: string, facultad: string): boolean {
  const clave = nombreComparable(codigo);
  return clave !== "" && clave === nombreComparable(facultad);
}

/** Sólo los pares con código y nombre: un código sin nombre no traduce nada. */
export function etiquetasGuardables(mapa: MapaFacultades): MapaFacultades {
  const out: MapaFacultades = {};
  for (const [k, v] of Object.entries(mapa ?? {})) {
    const codigo = String(k ?? "").trim();
    const nombre = String(v ?? "").trim();
    if (codigo !== "" && nombre !== "") out[codigo] = nombre;
  }
  return out;
}

/** Los códigos de la base que todavía no tienen facultad asignada. */
export function codigosSinMapear(
  codigos: ReadonlyArray<string>, mapa: MapaFacultades,
): string[] {
  const listo = etiquetasGuardables(mapa);
  return codigosOrdenados(codigos).filter((k) => !(k in listo));
}

/**
 * Cómo se lee el resultado del cruce, para que la pantalla no tenga que
 * interpretar porcentajes a mano.
 *
 * El umbral no es una opinión: con el catálogo correcto el operativo coincide
 * en 95,2 % y con uno corrido una posición, en 1,1 %. Cualquier cosa por
 * debajo de la mitad es un mapeo equivocado, no un hallazgo de campo — un
 * estudio donde la mayoría de la gente estuviera en el aula de otra facultad
 * no tendría cuotas por facultad que valga la pena medir.
 */
export function veredictoDelCruce(
  control: { ok?: boolean; motivo?: string; comparables?: number; coinciden?: number } | null | undefined,
): { tono: "ok" | "atencion" | "neutro"; texto: string } {
  if (!control) return { tono: "neutro", texto: "" };
  const comparables = Number(control.comparables ?? 0);
  if (!control.ok || !comparables) {
    return { tono: "neutro", texto: control.motivo ? String(control.motivo) : "" };
  }
  const pct = (Number(control.coinciden ?? 0) / comparables) * 100;
  const cifra = `${formatoConteo(comparables)} respuestas comparables, ${pctPerfil(pct)} coinciden con la facultad de su curso-horario`;
  if (pct < 50) {
    return {
      tono: "atencion",
      texto: `${cifra}. Con tan pocas coincidencias el catálogo está mal emparejado, no es un hallazgo de campo: revisa qué código es cada facultad.`,
    };
  }
  return { tono: "ok", texto: cifra };
}
