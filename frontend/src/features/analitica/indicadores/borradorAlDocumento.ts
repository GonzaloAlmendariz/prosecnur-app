// Del borrador al contenido que guarda `PUT /api/indicadores` (ADR 0153 §1 y
// §3), y las operaciones sobre las dimensiones del catálogo (decisión 18 del
// checklist: una sola dimensión vacía a la vez, nombres únicos, quitar solo
// una dimensión sin indicadores).
//
// El PUT reemplaza la base entera. Cada indicador que no se edita vuelve tal
// como llegó y sin su `caso`: su calculada sigue en el motor sin volver a
// validarse. El editado lleva su `caso` solo si el constructor arma su valor
// por caso; una regla de Carga (`fijo`) se conserva sin tocar.

import type {
  ContenidoDeIndicadores,
  DimensionDeIndicadores,
  DocumentoDeIndicadores,
  Indicador,
} from "../../../api/indicadores";
import {
  REGLA_DEL_TIPO,
  RESUMENES_DEL_TIPO,
  conCobertura,
  idLibre,
  numeroEscrito,
  type Borrador,
  type CondicionDelBorrador,
} from "./borrador";
import type { PreguntaDeLaBase } from "./preguntasDeLaBase";

/** Los extremos abiertos de una clasificación por tramos: el motor pide números finitos. */
export const TRAMO_SIN_FONDO = -1e12;
export const TRAMO_SIN_TECHO = 1e12;

/** Campos de presentación y resumen: los reescribe todo guardado. */
const CAMPOS_DE_PRESENTACION = ["nombre", "dimension", "resumen", "unidad", "decimales", "nombre_corto", "lectura", "cobertura"] as const;
/** Campos de la definición: los reescribe el guardado de un valor por caso que arma el constructor. */
const CAMPOS_DE_DEFINICION = ["columna", "codigos", "positivos", "negativos", "niveles", "razon", "numerador", "denominador", "componentes", "base_condicion"] as const;

/**
 * ¿El porcentaje se guarda sobre la pregunta, sin calculada propia? Solo con
 * una condición por códigos sobre una pregunta de opción única y si el
 * indicador nunca tuvo calculada. Así se puede elegir si el "No sabe" entra a
 * la base; con varias condiciones el "No sabe" deja al caso sin dato.
 */
export function esPorcentajeDirecto(b: Borrador, preguntas: readonly PreguntaDeLaBase[]): boolean {
  if (b.tipo !== "porcentaje" || b.conCaso || b.fijo || b.condiciones.length !== 1 || b.modo === "ninguna") return false;
  const c = b.condiciones[0];
  return c.codigos.length > 0 && preguntas.some((p) => p.variable === c.variable && p.clase === "opcion");
}

function condicionAlDocumento(c: CondicionDelBorrador): Record<string, unknown> {
  if (c.codigos.length) return { variable: c.variable, codigos: c.codigos };
  const out: Record<string, unknown> = { variable: c.variable };
  const lo = numeroEscrito(c.min);
  const hi = numeroEscrito(c.max);
  if (lo !== null) out.min = lo;
  if (hi !== null) out.max = hi;
  return out;
}

function lecturaAlDocumento(b: Borrador): Record<string, unknown> | null {
  const r = b.referencia;
  if (r.tipo === "ninguna" || b.tipo === "clasificacion") return null;
  if (r.tipo === "meta") return { tipo: "meta", meta: numeroEscrito(r.meta), linea_base: numeroEscrito(r.lineaBase), sentido: b.sentido };
  if (r.modo === "degradado") return { tipo: "semaforo", modo: "degradado", min: numeroEscrito(r.bajo), max: numeroEscrito(r.alto), sentido: b.sentido };
  return { tipo: "semaforo", modo: "bandas", cortes: [numeroEscrito(r.bajo), numeroEscrito(r.alto)], sentido: b.sentido };
}

/** El `caso` que arma el constructor, o `null` si el indicador se guarda sobre una columna. */
function casoAlDocumento(
  b: Borrador,
  inds: readonly Indicador[],
  preguntas: readonly PreguntaDeLaBase[],
): Record<string, unknown> | null {
  const regla = REGLA_DEL_TIPO[b.tipo];
  if (!regla) return null;
  switch (b.tipo) {
    case "porcentaje":
      if (esPorcentajeDirecto(b, preguntas)) return null;
      return { regla, modo: b.modo, condiciones: b.condiciones.map(condicionAlDocumento) };
    case "puntaje":
      return {
        regla,
        preguntas: b.preguntas.map((p) => {
          const opciones = preguntas.find((x) => x.variable === p.variable)?.opciones.map((o) => o.codigo) ?? [];
          return { ...(p.crudo ?? { opciones }), variable: p.variable, invertir: p.invertir };
        }),
        rango: b.rango,
      };
    case "suma":
      return b.sumaModo === "conteo"
        ? { regla, modo: "conteo", condiciones: b.condiciones.map(condicionAlDocumento) }
        : { regla, modo: "suma", fuentes: b.sumandos.map((s) => ({ variable: s.variable, peso: numeroEscrito(s.peso) ?? 1 })) };
    case "razon":
      return b.razon === "por_caso" || b.conCaso ? { regla, numerador: b.numerador, denominador: b.denominador } : null;
    case "clasificacion":
      return {
        regla,
        fuente: b.fuente,
        tramos: b.tramos.map((t, k, todos) => ({
          codigo: t.codigo,
          etiqueta: t.etiqueta.trim(),
          desde: k === 0 ? TRAMO_SIN_FONDO : numeroEscrito(todos[k - 1].hasta),
          hasta: k === todos.length - 1 ? TRAMO_SIN_TECHO : numeroEscrito(t.hasta),
        })),
      };
    case "compuesto": {
      const columnaDe = new Map(inds.map((i) => [i.id, i.columna]));
      return {
        regla,
        componentes: b.componentes.map((c) => ({ variable: columnaDe.get(c.indicador) ?? c.indicador, peso: numeroEscrito(c.peso) ?? 1 })),
      };
    }
    case "formula":
      return { regla, expresion: b.expresion.trim() };
    default:
      return null;
  }
}

/** El indicador del borrador como lo guarda el documento, sobre lo que traía. */
export function indicadorAlDocumento(
  b: Borrador,
  original: Indicador | null,
  inds: readonly Indicador[],
  preguntas: readonly PreguntaDeLaBase[],
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(original?.crudo ?? {}) };
  for (const k of CAMPOS_DE_PRESENTACION) delete out[k];
  out.id = b.id;
  out.tipo = b.tipo;
  out.nombre = b.nombre.trim();
  if (b.dimension) out.dimension = b.dimension;
  if (RESUMENES_DEL_TIPO[b.tipo].length > 1) out.resumen = b.resumen;
  if (b.unidad.trim()) out.unidad = b.unidad.trim();
  if (b.decimales !== null) out.decimales = b.decimales;
  if (b.nombreCorto.trim()) out.nombre_corto = b.nombreCorto.trim();
  if (conCobertura(b)) out.cobertura = b.cobertura;
  // Cambiar la cobertura cambia la definición: el motor quita la cifra anterior al guardar y la vista
  // previa no la muestra.
  if (conCobertura(b) && original && original.cobertura !== b.cobertura) delete out.cifra_anterior;
  else if (original?.cobertura != null) out.cobertura = original.cobertura;
  const lectura = lecturaAlDocumento(b);
  if (lectura) out.lectura = lectura;
  if (b.fijo) return out;

  for (const k of CAMPOS_DE_DEFINICION) if (k !== "columna") delete out[k];
  const caso = casoAlDocumento(b, inds, preguntas);
  if (caso) {
    out.caso = caso;
    // Una calculada nueva toma la columna que le da el motor; la que ya existe conserva la suya.
    if (b.conCaso && original) out.columna = original.columna;
    else delete out.columna;
  }
  // `especiales` lo lee el motor en porcentajes, netos y clasificaciones (indicadores_resumen.R): se
  // escribe donde el constructor lo muestra y, en lo demás, se conserva lo que traía.
  switch (b.tipo) {
    case "porcentaje":
      if (!caso) {
        out.columna = b.condiciones[0].variable;
        out.codigos = b.condiciones[0].codigos;
        out.especiales = b.especiales;
      } else {
        delete out.especiales;
      }
      if (b.baseCondicion.activa) {
        const idDeColumna = new Map(inds.filter((i) => i.caso).map((i) => [i.columna, i.id]));
        out.base_condicion = {
          modo: b.baseCondicion.modo,
          condiciones: b.baseCondicion.condiciones.map((c) => {
            const d = condicionAlDocumento(c);
            const id = idDeColumna.get(c.variable);
            if (!id || id === b.id) return d;
            const { variable: _v, ...resto } = d;
            return { indicador: id, ...resto };
          }),
        };
      }
      break;
    case "neto":
      out.columna = b.pregunta;
      out.positivos = b.positivos;
      out.negativos = b.negativos;
      out.especiales = b.especiales;
      break;
    case "promedio":
      out.columna = b.fuente;
      break;
    case "razon":
      out.razon = b.razon;
      out.numerador = b.numerador;
      out.denominador = b.denominador;
      break;
    case "clasificacion":
      out.niveles = b.tramos.map((t) => ({ codigo: t.codigo, etiqueta: t.etiqueta.trim() }));
      break;
    case "compuesto":
      out.componentes = b.componentes.map((c) => ({ indicador: c.indicador, peso: numeroEscrito(c.peso) ?? 1 }));
      break;
    default:
      break;
  }
  return out;
}

function base(doc: DocumentoDeIndicadores): ContenidoDeIndicadores {
  return {
    dimensiones: doc.dimensiones.map((d) => ({ ...d.crudo })),
    indicadores: doc.indicadores.map((i) => ({ ...i.crudo })),
    alias: { ...doc.alias },
    analisis: doc.analisis.map((a) => ({ ...a })),
  };
}

/** El contenido de la base con el borrador puesto: reemplaza al indicador o se agrega al final. */
export function contenidoConBorrador(
  doc: DocumentoDeIndicadores,
  b: Borrador,
  preguntas: readonly PreguntaDeLaBase[],
): ContenidoDeIndicadores {
  const c = base(doc);
  const original = doc.indicadores.find((i) => i.id === b.id) ?? null;
  const nuevo = indicadorAlDocumento(b, original, doc.indicadores, preguntas);
  const k = doc.indicadores.findIndex((i) => i.id === b.id);
  if (k >= 0) c.indicadores[k] = nuevo;
  else c.indicadores.push(nuevo);
  return c;
}

/** El contenido sin el indicador; los alias que apuntaban a él se van con él. */
export function contenidoSinIndicador(doc: DocumentoDeIndicadores, id: string): ContenidoDeIndicadores {
  const c = base(doc);
  c.indicadores = c.indicadores.filter((i) => i.id !== id);
  c.alias = Object.fromEntries(Object.entries(c.alias).filter(([, v]) => v !== id));
  return c;
}

// ---------------------------------------------------------------------------
// Dimensiones
// ---------------------------------------------------------------------------

export function nombreDeDimension(d: Pick<DimensionDeIndicadores, "nombre"> | null | undefined): string {
  return d?.nombre.trim() || "Sin nombre";
}

/** La dimensión sin nombre y sin indicadores ni dimensiones dentro, si la hay. */
export function dimensionVacia(doc: DocumentoDeIndicadores): DimensionDeIndicadores | null {
  return doc.dimensiones.find((d) => !d.nombre.trim()
    && !doc.indicadores.some((i) => i.dimension === d.id)
    && !doc.dimensiones.some((x) => x.padre === d.id)) ?? null;
}

export type DimensionAgregada =
  | { ya: true; id: string }
  | { ya: false; id: string; contenido: ContenidoDeIndicadores };

/** "Agregar dimensión": lleva a la vacía si existe; si no, agrega una sin nombre al final. */
export function agregarDimension(doc: DocumentoDeIndicadores): DimensionAgregada {
  const vacia = dimensionVacia(doc);
  if (vacia) return { ya: true, id: vacia.id };
  const id = idLibre("dim", doc.dimensiones.map((d) => d.id));
  const c = base(doc);
  c.dimensiones.push({ id, nombre: "" });
  return { ya: false, id, contenido: c };
}

export type Renombre =
  | { ok: true; contenido: ContenidoDeIndicadores }
  | { ok: false; motivo: "igual" | "vacio" | "repetido"; nombre: string };

/** Cambia el nombre de una dimensión; dos dimensiones no pueden llamarse igual (sin mirar mayúsculas). */
export function renombrarDimension(doc: DocumentoDeIndicadores, id: string, nombre: string): Renombre {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  const d = doc.dimensiones.find((x) => x.id === id);
  if (!d || limpio === d.nombre.trim()) return { ok: false, motivo: "igual", nombre: limpio };
  if (!limpio) return { ok: false, motivo: "vacio", nombre: limpio };
  const clave = limpio.toLocaleLowerCase("es-PE");
  if (doc.dimensiones.some((x) => x.id !== id && x.nombre.trim().toLocaleLowerCase("es-PE") === clave)) {
    return { ok: false, motivo: "repetido", nombre: limpio };
  }
  const c = base(doc);
  c.dimensiones = c.dimensiones.map((x) => (x.id === id ? { ...x, nombre: limpio } : x));
  return { ok: true, contenido: c };
}

/** ¿La dimensión se puede quitar? Sin indicadores y sin dimensiones dentro. */
export function sePuedeQuitar(doc: DocumentoDeIndicadores, id: string): boolean {
  return !doc.indicadores.some((i) => i.dimension === id) && !doc.dimensiones.some((d) => d.padre === id);
}

export function contenidoSinDimension(doc: DocumentoDeIndicadores, id: string): ContenidoDeIndicadores | null {
  if (!sePuedeQuitar(doc, id)) return null;
  const c = base(doc);
  c.dimensiones = c.dimensiones.filter((d) => d.id !== id);
  return c;
}

// ---------------------------------------------------------------------------
// Borrar
// ---------------------------------------------------------------------------

/**
 * Lo que impide borrar un indicador, redactado: otro indicador que lo usa (por
 * sus componentes o porque lee su columna), la dimensión que lo tiene de
 * síntesis o una variable calculada que parte de su columna. Vacío si se puede.
 */
export function bloqueosParaBorrar(
  ind: Indicador,
  doc: DocumentoDeIndicadores,
  usos: { indicadores: readonly string[]; dimensiones: readonly string[]; calculadas: readonly string[] } | null,
  dependientes: ReadonlySet<string>,
): string[] {
  const nombre = new Map(doc.indicadores.map((i) => [i.id, i.nombre]));
  const columnas = new Set(doc.indicadores.map((i) => i.columna));
  const quienes = new Set([...(usos?.indicadores ?? []), ...[...dependientes].filter((id) => id !== ind.id)]);
  const sintesis = doc.dimensiones.filter((d) => d.sintesis === ind.id || usos?.dimensiones.includes(d.id));
  return [
    ...[...quienes].map((id) => `lo usa el indicador "${nombre.get(id) ?? id}"`),
    ...sintesis.map((d) => `es la síntesis de "${nombreDeDimension(d)}"`),
    ...(usos?.calculadas ?? []).filter((c) => !columnas.has(c)).map((c) => `lo usa la variable calculada "${c}"`),
  ];
}

/** El contenido de la base con otra lista de análisis; el resto viaja tal como se leyó. */
export function contenidoConAnalisis(doc: DocumentoDeIndicadores, analisis: readonly Record<string, unknown>[]): ContenidoDeIndicadores {
  return { ...base(doc), analisis: analisis.map((a) => ({ ...a })) };
}
