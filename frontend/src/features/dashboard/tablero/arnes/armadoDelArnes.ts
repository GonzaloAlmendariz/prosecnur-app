/**
 * Datos del arnés de la vista de armado (solo desarrollo): el tablero y el recorrido sintéticos del arnés de
 * escenas (`escenasDelArnes.ts`) con una segunda página, las preguntas de la fuente que el panel ofrece y las
 * cifras de cada bloque sin backend. Solo lo importan `arnesArmado.tsx` y sus pruebas.
 */

import type { GrupoDeCarga } from "../escenas/entradas";
import { CARGANDO, type CargasDeGrupos, type FuenteDeEscenas } from "../escenas/fuente";
import { REVISION_VACIA } from "../modelo/revisionDeRecorridos";
import type { ContextoDeRecorridos } from "../recorridos/contextoDeRecorridos";
import type { Bloque, Pagina, Recorrido, Tablero, VariableDeFuente } from "../modelo/tipos";
import { fuenteDelArnes, RECORRIDO_DEL_ARNES, TABLERO_DEL_ARNES, useCargasDelArnes, VARIABLE_DEL_ARNES } from "./escenasDelArnes";

/** Prefijo de los bloques de la segunda página: copian a los de la primera y usan sus cifras. */
const PREFIJO = "t_";

const SEGUNDA: Pagina = {
  id: "p_territorio",
  nombre: "Territorio",
  icono: "",
  base_datos: null,
  filtro: null,
  bloques: (TABLERO_DEL_ARNES.paginas[0]?.bloques ?? [])
    .filter((b) => ["b_mapa", "b_barras", "b_dona"].includes(b.id))
    .map((b, i): Bloque => ({ ...b, id: `${PREFIJO}${b.id}`, posicion: { col: (i % 2) * 6, fila: Math.floor(i / 2) * 5, ancho: 6, alto: 5 } })),
};

export const TABLERO_DEL_ARMADO: Tablero = { ...TABLERO_DEL_ARNES, revision: 1, paginas: [...TABLERO_DEL_ARNES.paginas, SEGUNDA] };
export const RECORRIDO_DEL_ARMADO: Recorrido = RECORRIDO_DEL_ARNES;

/** Las cifras del arnés; los bloques de la segunda página toman las de su original. */
export function useCargasDelArmado(grupos: readonly GrupoDeCarga[]): CargasDeGrupos {
  const originales = grupos.map((g) => ({ ...g, pagina: { ...g.pagina, bloques: g.pagina.bloques.map((b) => ({ ...b, id: b.id.startsWith(PREFIJO) ? b.id.slice(PREFIJO.length) : b.id })) } }));
  const r = useCargasDelArnes(originales);
  const porGrupo: CargasDeGrupos["porGrupo"] = Object.fromEntries(
    grupos.map((g, i) => [g.clave, Object.fromEntries(g.pagina.bloques.map((b, k) => [b.id, r.porGrupo[g.clave]?.[originales[i].pagina.bloques[k].id] ?? { estado: "cargando" as const }]))]),
  );
  return { porGrupo, calculando: false };
}

/** Las preguntas de la fuente: la del filtro y una por cada pregunta de los bloques, con opciones sintéticas. */
export function variablesDelArmado(t: Tablero): Map<string, VariableDeFuente> {
  const out = new Map<string, VariableDeFuente>();
  const nueva = (variable: string, etiqueta: string, opciones: { codigo: string; etiqueta: string }[], corte: boolean): VariableDeFuente => ({
    variable,
    etiqueta,
    tipo: "unica",
    opciones,
    sirve_como_corte: corte,
    categorias: opciones.map((o) => ({ codigo: o.codigo, etiqueta: o.etiqueta, n: 600, menos_del_minimo: false })),
    seccion: null,
    seccion_raiz: null,
    lista: null,
    ordinal: null,
    contexto: null,
    bateria: 1,
  });
  out.set(VARIABLE_DEL_ARNES, nueva(VARIABLE_DEL_ARNES, "Sexo de la persona entrevistada", [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }], true));
  const opciones = ["Mucho", "Algo", "Poco", "Nada", "No sabe"].map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));
  for (const p of t.paginas) {
    for (const b of p.bloques) {
      for (const v of b.consulta?.variables ?? []) if (!out.has(v)) out.set(v, nueva(v, `Pregunta ${out.size}: ${v}`, opciones, false));
    }
  }
  return out;
}

/** La fuente de escenas del armado sobre el documento que se edita. */
export function fuenteDelArmado(tablero: Tablero, recorrido: Recorrido, estilo: Recorrido["estilo"] = "editorial"): FuenteDeEscenas {
  return { ...fuenteDelArnes(estilo), tablero, recorrido, useCargas: useCargasDelArmado };
}

/** Lo que la sección Recorridos le da a la vista de armado, con los datos del arnés. */
export function contextoDelArmado(documento: Tablero, fuente: FuenteDeEscenas, variables: ReadonlyMap<string, VariableDeFuente>): ContextoDeRecorridos {
  return {
    tablero: documento,
    guardado: documento,
    estudio: fuente.estudio,
    ficha: fuente.ficha ?? CARGANDO,
    categorias: fuente.categorias,
    imagenes: fuente.imagenes ?? {},
    geo: fuente.geo,
    errorDeGeo: undefined,
    listas: undefined,
    movimientoReducido: false,
    rotulo: (v) => (v === VARIABLE_DEL_ARNES ? "Sexo" : v),
    datos: { categorias: (v) => (variables.get(v)?.categorias ?? []).map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta ?? c.codigo })), seccion: () => null },
    enunciados: Object.fromEntries([...variables.values()].map((v) => [v.variable, v.etiqueta])),
    revision: REVISION_VACIA,
    variables,
    rotulos: { [VARIABLE_DEL_ARNES]: "Sexo" },
    activa: null,
  };
}
