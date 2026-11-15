import type {
  CalcMuestraCriteriosCascada,
  CalcMuestraCriteriosCascadeStep,
} from "../../../../api/calcMuestraCriteriosI18b";
import type { CalcMuestraAulasExploracion, CalcMuestraAulasExploracionFacultad } from "../../../../api/client";
import { claveFacultad } from "../criterios/claveFacultad";
import { facultadesBloque, type FacultadBloque } from "./facultadDecisionModel";
import { construirMatrizCascada } from "./matrizCascadaModel";

/**
 * La única forma de reconocer una facultad en el embudo: por su clave o por su
 * rótulo, con la normalización del motor (sin acentos ni mayúsculas). La usan
 * la cabecera de la facultad, el Panorama y los pasos por facultad; antes cada
 * uno buscaba a su manera y podían no encontrar la misma fila.
 */
export function mismaFacultad(
  facultad: { clave: string; rotulo: string },
  buscada: string,
): boolean {
  const b = claveFacultad(buscada);
  if (!b) return false;
  return claveFacultad(facultad.clave) === b || claveFacultad(facultad.rotulo) === b;
}

/** Lo que se busca: una clave suelta o el bloque de una facultad (clave y rótulo). */
export type FacultadBuscada = string | { excKey: string; facLabel: string };

/** `mismaFacultad` contra una clave suelta o contra la clave y el rótulo de un bloque. */
export function esLaFacultad(facultad: { clave: string; rotulo: string }, buscada: FacultadBuscada): boolean {
  if (typeof buscada === "string") return mismaFacultad(facultad, buscada);
  return mismaFacultad(facultad, buscada.excKey) || mismaFacultad(facultad, buscada.facLabel);
}

/**
 * Lo que pasa antes del primer criterio de curso-horario.
 *
 * La cascada del motor arranca en el universo de cursos-horario y corre, antes
 * del mínimo, los criterios del estudiante (que solo quitan un curso-horario si
 * lo vacían) y pasos operativos sin tarjeta, como "Facultad del curso entre las
 * N facultades declaradas", que en qa_final quita 835 (estudio del embudo,
 * 3.2). La pantalla no los mostraba: las barras por facultad empezaban después
 * de ellos y el mayor recorte inicial no tenía causa visible.
 *
 * Todo sale de los pasos publicados (`total.before_ch`, `after_ch`); no se resta
 * ni se infiere nada en el cliente.
 */
export type PasoPrevio = {
  id: string;
  rotulo: string;
  llegan: number;
  quita: number;
  quedan: number;
};

export type PuntoDePartida = {
  universo: number;
  /** Cursos-horario que llegan al primer criterio de curso-horario. */
  alLlegarAlMinimo: number;
  /** Cursos-horario elegibles al terminar la cascada. */
  elegibles: number;
  pasos: PasoPrevio[];
};

function primerCriterioAula(steps: readonly CalcMuestraCriteriosCascadeStep[]): number {
  const i = steps.findIndex((s) => s.scope === "aula" && s.gate);
  return i >= 0 ? i : steps.length;
}

export function puntoDePartida(
  cascada: CalcMuestraCriteriosCascada | null | undefined,
): PuntoDePartida | null {
  const steps = cascada?.steps ?? [];
  if (!steps.length) return null;
  const corte = primerCriterioAula(steps);
  const previos = steps.slice(0, corte);
  const pasos: PasoPrevio[] = [];
  const alumno = previos.filter((s) => s.scope === "alumno");
  if (alumno.length) {
    const llegan = alumno[0].total.before_ch;
    const quedan = alumno[alumno.length - 1].total.after_ch;
    pasos.push({
      id: "criterios_estudiante",
      rotulo: "Criterios del estudiante",
      llegan,
      quita: llegan - quedan,
      quedan,
    });
  }
  for (const s of previos) {
    if (s.scope === "alumno") continue;
    pasos.push({
      id: s.criterion_id,
      rotulo: s.label,
      llegan: s.total.before_ch,
      quita: s.total.before_ch - s.total.after_ch,
      quedan: s.total.after_ch,
    });
  }
  const ultimo = steps[steps.length - 1];
  return {
    universo: steps[0].total.before_ch,
    alLlegarAlMinimo: corte < steps.length ? steps[corte].total.before_ch : ultimo.total.after_ch,
    elegibles: ultimo.total.after_ch,
    pasos,
  };
}

/**
 * La matriz de cascada lee el último marco construido; las barras, el cierre y
 * la lista de cada facultad leen el recorrido vivo, que ya incluye el
 * borrador. Cuando los dos difieren, la pantalla lo dice junto a la matriz.
 */
export function avisoMatrizMarco({
  previewVivo,
  hayBorrador,
}: {
  previewVivo: boolean;
  hayBorrador: boolean;
}): boolean {
  return previewVivo && hayBorrador;
}

/** Un paso del embudo visto desde una facultad. */
export type PasoFacultad = {
  id: string;
  rotulo: string;
  llegan: number;
  quita: number;
  quedan: number;
  /** El motor lo corrió (no está apagado ni sin columna). */
  aplicado: boolean;
  /** Paso operativo sin gate: exclusiones manuales, facultad del curso. */
  operativo: boolean;
};

/**
 * Los pasos de una facultad desde el primer paso de curso-horario (incluido
 * "Facultad del curso entre las declaradas", que corre antes del mínimo) hasta
 * el cierre, en el orden de la cascada. Es la columna vertebral de la tarjeta
 * de facultad: cada criterio con tarjeta se monta en su turno, y los pasos sin
 * tarjeta (composición, matriculados, exclusiones manuales) se nombran en su
 * sitio para que el recorrido de la facultad cuadre de arriba abajo.
 */
export function pasosDeFacultad(
  cascada: CalcMuestraCriteriosCascada | null | undefined,
  facultad: FacultadBuscada,
): PasoFacultad[] {
  const steps = cascada?.steps ?? [];
  if (!steps.length || !facultad) return [];
  const primerAula = steps.findIndex((s) => s.scope === "aula");
  const corte = primerAula >= 0 ? primerAula : steps.length;
  const out: PasoFacultad[] = [];
  for (const s of steps.slice(corte)) {
    const f = s.faculties.find((x) => esLaFacultad({ clave: x.faculty_key, rotulo: x.label }, facultad));
    if (!f) continue;
    out.push({
      id: s.criterion_id,
      rotulo: s.label,
      llegan: f.before_ch,
      quita: f.before_ch - f.after_ch,
      quedan: f.after_ch,
      aplicado: s.applies === true && s.status === "aplicado",
      operativo: !s.gate,
    });
  }
  return out;
}

/** Lo que llega y lo que queda de una facultad del curso en la cascada. */
export type CifrasFacultad = { universo: number; quedan: number };

/**
 * Universo y cursos-horario que quedan, por facultad del curso, tal como los
 * transpone la matriz de la cascada. Es la única fuente de esas dos cifras
 * para la cabecera de la facultad y para el Panorama (decisión de Gonzalo
 * 2026-11-15: todo el embudo por facultad del curso). Se indexa por clave y
 * por rótulo de la facultad.
 */
export function cifrasPorFacultad(
  cascada: CalcMuestraCriteriosCascada | null | undefined,
): Map<string, CifrasFacultad> {
  const out = new Map<string, CifrasFacultad>();
  const matriz = construirMatrizCascada(cascada);
  for (const fila of matriz?.filas ?? []) {
    const cifras = { universo: fila.universo, quedan: fila.quedan };
    out.set(claveFacultad(fila.facultadKey), cifras);
    if (fila.label) out.set(claveFacultad(fila.label), cifras);
  }
  return out;
}

/** Las cifras de un bloque de facultad: por su clave y, si no, por su rótulo. */
export function cifrasDeFacultad(
  cifras: ReadonlyMap<string, CifrasFacultad>,
  bloque: { excKey: string; facLabel: string },
): CifrasFacultad | null {
  for (const candidata of [bloque.excKey, bloque.facLabel]) {
    const c = claveFacultad(candidata ?? "");
    if (c && cifras.has(c)) return cifras.get(c) ?? null;
  }
  return null;
}

/**
 * Las facultades del embudo, una por facultad del curso (decisión de Gonzalo,
 * 2026-11-15): salen de la cascada, en el orden de sus cursos-horario en la
 * base. La exploración agrupa por la facultad del aula y no trae, por ejemplo,
 * una facultad que solo dicta cursos (CONSORCIO DE UNIVERSIDADES en qa_r3), así
 * que solo aporta su detalle cuando lo tiene. Sin cascada se cae a la
 * exploración, como antes, y el rótulo del selector lo dice.
 */
export function bloquesDelEmbudo(
  cascada: CalcMuestraCriteriosCascada | null | undefined,
  exploracion: CalcMuestraAulasExploracion | null | undefined,
  facRefs: ReadonlyArray<{ key: string; label: string }>,
  facultadesMin: ReadonlyArray<{ key: string; label: string }>,
): { bloques: FacultadBloque[]; orden: "cascada" | "exploracion" } {
  const matriz = construirMatrizCascada(cascada);
  if (!matriz?.filas.length) {
    return { bloques: facultadesBloque(exploracion, facRefs, facultadesMin), orden: "exploracion" };
  }
  const porClave = <T extends { key: string; label: string }>(lista: ReadonlyArray<T>) =>
    new Map(lista.map((f) => [claveFacultad(f.label), f.key]));
  const exc = porClave(facRefs);
  const min = porClave(facultadesMin);
  const exp = new Map((exploracion?.por_facultad ?? []).map((f) => [claveFacultad(f.facultad), f]));
  const bloques = [...matriz.filas]
    .sort((a, b) => b.universo - a.universo || a.label.localeCompare(b.label, "es"))
    .map((fila): FacultadBloque => {
      const c = claveFacultad(fila.label);
      const excKey = exc.get(c) ?? fila.facultadKey;
      return {
        fac: exp.get(c) ?? facultadSinExploracion(fila.label, fila.universo, fila.quedan),
        facLabel: fila.label,
        excKey,
        minKey: min.get(c) ?? excKey,
      };
    });
  return { bloques, orden: "cascada" };
}

/** Detalle vacío para una facultad que la exploración no trae: sin cifras propias. */
function facultadSinExploracion(
  label: string,
  universo: number,
  quedan: number,
): CalcMuestraAulasExploracionFacultad {
  return {
    facultad: label,
    ch_total: universo,
    ch_elegibles: quedan,
    elegibles_total: 0,
    est_aula_mediana: null,
    est_aula_media: null,
    por_tipo_sesion: [],
    por_nivel: [],
    por_condicion: [],
    n_multi_facultad: 0,
    n_local_externo: 0,
    n_sin_condicion: 0,
    top_cursos: [],
  };
}
