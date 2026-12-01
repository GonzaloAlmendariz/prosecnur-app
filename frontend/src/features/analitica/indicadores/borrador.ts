// El borrador del constructor de indicadores (ADR 0153 §1 y §2; prototipo,
// `partes` y `presentacion`): lo que el analista edita de un indicador, en la
// forma de los controles (los números como texto mientras se escriben). Se
// arma desde el documento, se valida aquí y se escribe con
// `borradorAlDocumento.ts`. El analista arma la estructura: un borrador nuevo
// nace vacío, sin preguntas ni condiciones sugeridas.

import type { Indicador, SentidoLectura, TipoIndicador } from "../../../api/indicadores";
import { esCodigoEspecial, firmaDeEscala, type PreguntaDeLaBase } from "./preguntasDeLaBase";

/** La escala con que se muestra el puntaje: la elegida o, sin elegir, la que comparten todas sus preguntas. */
export function escalaEfectiva(b: Pick<Borrador, "escala" | "preguntas">, preguntas: readonly PreguntaDeLaBase[]): string {
  if (b.escala !== null) return b.escala;
  const firmas = new Set(b.preguntas.map((p) => {
    const q = preguntas.find((x) => x.variable === p.variable);
    return q ? firmaDeEscala(q) : "";
  }));
  const [unica] = [...firmas];
  return firmas.size === 1 && unica ? unica : "";
}

export type ModoDeCondiciones = "alguna" | "todas" | "ninguna";

export type CondicionDelBorrador = { variable: string; codigos: string[]; min: string; max: string };
export type SumandoDelBorrador = { variable: string; peso: string };
export type ComponenteDelBorrador = { indicador: string; peso: string };
/** Un tramo: su nombre y el número antes del que termina; el último va "en adelante". */
export type TramoDelBorrador = { codigo: string; etiqueta: string; hasta: string };
export type PreguntaDelPuntaje = { variable: string; invertir: boolean; crudo: Record<string, unknown> | null };

export type ReferenciaDelBorrador =
  | { tipo: "ninguna" }
  | { tipo: "semaforo"; modo: "bandas" | "degradado"; bajo: string; alto: string }
  | { tipo: "meta"; meta: string; lineaBase: string };

export type AtajoDelBorrador = "favorable" | "neta";

/** "Entran al cálculo" de un porcentaje: todos los casos o solo los que cumplen sus condiciones. */
export type BaseDelBorrador = { activa: boolean; modo: ModoDeCondiciones; condiciones: CondicionDelBorrador[] };

export type Borrador = {
  id: string;
  /** Todavía no se guardó. */
  nuevo: boolean;
  tipo: TipoIndicador;
  nombre: string;
  dimension: string | null;
  /** El indicador ya tiene su valor por caso en el motor (una calculada propia). */
  conCaso: boolean;
  /**
   * La definición del valor por caso no la arma este constructor (una regla de
   * Carga, una clasificación por las opciones de una pregunta): se conserva tal
   * cual y solo se edita el resumen y la presentación.
   */
  fijo: boolean;
  atajo: AtajoDelBorrador | null;
  modo: ModoDeCondiciones;
  condiciones: CondicionDelBorrador[];
  baseCondicion: BaseDelBorrador;
  especiales: "fuera" | "en_base";
  pregunta: string;
  positivos: string[];
  negativos: string[];
  /** Columna de un promedio o de una clasificación. */
  fuente: string;
  /**
   * Firma de la escala que filtra las preguntas del puntaje; vacía, cada
   * pregunta con su escala; `null` mientras no se elige: vale la que comparten
   * las preguntas elegidas, si comparten una (`escalaEfectiva`).
   */
  escala: string | null;
  preguntas: PreguntaDelPuntaje[];
  rango: [number, number];
  sumaModo: "suma" | "conteo";
  sumandos: SumandoDelBorrador[];
  numerador: string;
  denominador: string;
  razon: "total" | "por_caso";
  tramos: TramoDelBorrador[];
  componentes: ComponenteDelBorrador[];
  expresion: string;
  resumen: string;
  /** Fracción de preguntas o componentes que debe responder un caso para tener valor. */
  cobertura: number;
  unidad: string;
  decimales: number | null;
  nombreCorto: string;
  sentido: SentidoLectura;
  referencia: ReferenciaDelBorrador;
};

export const COBERTURA_DEFECTO = 0.5;

/** La regla de valor por caso que arma el constructor para cada tipo. */
export const REGLA_DEL_TIPO: Readonly<Partial<Record<TipoIndicador, string>>> = {
  porcentaje: "condiciones",
  puntaje: "puntaje",
  suma: "suma",
  razon: "razon",
  clasificacion: "nivel",
  compuesto: "indice",
  formula: "formula",
};

/** Resúmenes que admite cada tipo (`.INDICADORES_RESUMEN_POR_TIPO`); el primero es el de defecto. */
export const RESUMENES_DEL_TIPO: Readonly<Record<TipoIndicador, readonly string[]>> = {
  porcentaje: ["porcentaje"],
  neto: ["neto"],
  clasificacion: ["distribucion"],
  razon: ["razon"],
  promedio: ["promedio", "mediana"],
  puntaje: ["promedio", "mediana"],
  compuesto: ["promedio", "mediana"],
  formula: ["promedio", "mediana"],
  suma: ["promedio", "mediana", "total"],
};

/** ¿El tipo tiene cobertura mínima por caso? */
export function conCobertura(b: Pick<Borrador, "tipo">): boolean {
  return b.tipo === "puntaje" || b.tipo === "suma" || b.tipo === "compuesto";
}

const NOMBRE_NUEVO: Readonly<Record<TipoIndicador, string>> = {
  porcentaje: "Porcentaje nuevo",
  neto: "Neto nuevo",
  promedio: "Promedio nuevo",
  puntaje: "Puntaje nuevo",
  suma: "Suma nueva",
  razon: "Razón nueva",
  clasificacion: "Clasificación nueva",
  compuesto: "Índice nuevo",
  formula: "Fórmula nueva",
};

/** Un identificador libre: `<prefijo>_<n>` con el menor n que no está usado. */
export function idLibre(prefijo: string, usados: Iterable<string>): string {
  const ocupados = new Set(usados);
  let n = 1;
  while (ocupados.has(`${prefijo}_${n}`)) n += 1;
  return `${prefijo}_${n}`;
}

/** Un nombre que no repite otro: "Suma nueva", "Suma nueva 2". */
export function nombreLibre(nombre: string, usados: Iterable<string>): string {
  const ocupados = new Set([...usados].map((u) => u.trim().toLocaleLowerCase("es-PE")));
  if (!ocupados.has(nombre.toLocaleLowerCase("es-PE"))) return nombre;
  let n = 2;
  while (ocupados.has(`${nombre} ${n}`.toLocaleLowerCase("es-PE"))) n += 1;
  return `${nombre} ${n}`;
}

function vacio(id: string, tipo: TipoIndicador, nombre: string, dimension: string | null): Borrador {
  return {
    id,
    nuevo: true,
    tipo,
    nombre,
    dimension,
    conCaso: false,
    fijo: false,
    atajo: null,
    modo: "alguna",
    condiciones: tipo === "porcentaje" ? [{ variable: "", codigos: [], min: "", max: "" }] : [],
    baseCondicion: { activa: false, modo: "todas", condiciones: [] },
    especiales: "fuera",
    pregunta: "",
    positivos: [],
    negativos: [],
    fuente: "",
    escala: null,
    preguntas: [],
    rango: [0, 100],
    sumaModo: "suma",
    sumandos: tipo === "suma" ? [{ variable: "", peso: "1" }] : [],
    numerador: "",
    denominador: "",
    razon: "total",
    tramos: tipo === "clasificacion"
      ? [
          { codigo: "1", etiqueta: "Bajo", hasta: "" },
          { codigo: "2", etiqueta: "Medio", hasta: "" },
          { codigo: "3", etiqueta: "Alto", hasta: "" },
        ]
      : [],
    componentes: [],
    expresion: "",
    resumen: RESUMENES_DEL_TIPO[tipo][0],
    cobertura: COBERTURA_DEFECTO,
    unidad: tipo === "porcentaje" || tipo === "clasificacion" ? "%" : tipo === "neto" || tipo === "puntaje" || tipo === "compuesto" ? "puntos" : "",
    decimales: tipo === "clasificacion" ? 0 : 1,
    nombreCorto: "",
    sentido: "mayor_mejor",
    referencia: { tipo: "ninguna" },
  };
}

/** Un indicador nuevo del tipo, sin preguntas ni condiciones elegidas. */
export function borradorNuevo(
  tipo: TipoIndicador,
  dimension: string | null,
  existentes: readonly Indicador[],
  atajo: AtajoDelBorrador | null = null,
): Borrador {
  const nombreBase = atajo === "favorable" ? "Favorable" : atajo === "neta" ? "Recomendación neta" : NOMBRE_NUEVO[tipo];
  const b = vacio(
    idLibre(tipo, existentes.map((i) => i.id)),
    tipo,
    nombreLibre(nombreBase, existentes.map((i) => i.nombre)),
    dimension,
  );
  return { ...b, atajo };
}

function textoDe(n: number | null | undefined): string {
  return n === null || n === undefined || !Number.isFinite(n) ? "" : String(n);
}

/** ¿El valor por caso del indicador lo arma este constructor? */
function casoEditable(ind: Indicador): boolean {
  const regla = REGLA_DEL_TIPO[ind.tipo];
  // Una clasificación sin calculada propia es la de las opciones de una pregunta: no tiene tramos que editar.
  if (!ind.caso) return ind.tipo !== "clasificacion";
  return regla !== undefined && ind.caso.regla === regla;
}

/**
 * El borrador de un indicador del documento. `inds` resuelve las condiciones de
 * base que citan otro indicador a su columna, que es lo que muestran los selectores.
 */
export function borradorDesdeIndicador(ind: Indicador, inds: readonly Indicador[] = []): Borrador {
  const b = vacio(ind.id, ind.tipo, ind.nombre, ind.dimension);
  const caso = ind.caso;
  const l = ind.lectura;
  const referencia: ReferenciaDelBorrador = !l
    ? { tipo: "ninguna" }
    : l.tipo === "meta"
      ? { tipo: "meta", meta: textoDe(l.meta), lineaBase: textoDe(l.linea_base) }
      : l.modo === "degradado"
        ? { tipo: "semaforo", modo: "degradado", bajo: textoDe(l.min), alto: textoDe(l.max) }
        : { tipo: "semaforo", modo: "bandas", bajo: textoDe(l.cortes[0]), alto: textoDe(l.cortes[1]) };
  const out: Borrador = {
    ...b,
    nuevo: false,
    conCaso: caso !== null,
    fijo: !casoEditable(ind),
    especiales: ind.especiales ?? "fuera",
    resumen: ind.resumen && RESUMENES_DEL_TIPO[ind.tipo].includes(ind.resumen) ? ind.resumen : RESUMENES_DEL_TIPO[ind.tipo][0],
    cobertura: ind.cobertura ?? COBERTURA_DEFECTO,
    unidad: ind.unidad,
    decimales: ind.decimales,
    nombreCorto: ind.nombreCorto,
    sentido: l?.sentido ?? "mayor_mejor",
    referencia,
    condiciones: [],
    sumandos: [],
    tramos: [],
  };
  switch (ind.tipo) {
    case "porcentaje":
      if (ind.baseCondicion) {
        const columnaDe = new Map(inds.map((i) => [i.id, i.columna]));
        out.baseCondicion = {
          activa: true,
          modo: ind.baseCondicion.modo,
          condiciones: ind.baseCondicion.condiciones.map((c, k) => ({
            variable: ind.baseCondicionCitaIndicador[k] ? columnaDe.get(c.variable) ?? c.variable : c.variable,
            codigos: c.codigos,
            min: textoDe(c.min),
            max: textoDe(c.max),
          })),
        };
      }
      if (caso) {
        out.modo = caso.modo === "todas" || caso.modo === "ninguna" ? caso.modo : "alguna";
        out.condiciones = caso.condiciones.map((c) => ({ variable: c.variable, codigos: c.codigos, min: textoDe(c.min), max: textoDe(c.max) }));
      } else {
        out.condiciones = [{ variable: ind.columna, codigos: ind.codigos.length ? ind.codigos : ["1"], min: "", max: "" }];
      }
      break;
    case "neto":
      out.pregunta = ind.columna;
      out.positivos = ind.positivos;
      out.negativos = ind.negativos;
      break;
    case "promedio":
      out.fuente = ind.columna;
      break;
    case "puntaje":
      out.preguntas = (caso?.preguntas ?? []).map((p, k) => ({
        variable: p.variable,
        invertir: p.invertir,
        crudo: (Array.isArray(caso?.crudo.preguntas) ? (caso?.crudo.preguntas[k] as Record<string, unknown> | undefined) : undefined) ?? null,
      }));
      out.rango = caso?.rango ?? [0, 100];
      break;
    case "suma":
      out.sumaModo = caso?.modo === "conteo" ? "conteo" : "suma";
      out.sumandos = (caso?.fuentes ?? []).map((f) => ({ variable: f.variable, peso: textoDe(f.peso) }));
      out.condiciones = caso?.modo === "conteo"
        ? caso.condiciones.map((c) => ({ variable: c.variable, codigos: c.codigos, min: textoDe(c.min), max: textoDe(c.max) }))
        : [];
      break;
    case "razon":
      out.numerador = caso?.numerador || ind.numerador;
      out.denominador = caso?.denominador || ind.denominador;
      out.razon = ind.razon ?? "total";
      break;
    case "clasificacion":
      out.fuente = caso?.fuente ?? ind.columna;
      out.tramos = (caso?.tramos ?? []).map((t, k, todos) => ({
        codigo: t.codigo,
        etiqueta: t.etiqueta,
        hasta: k === todos.length - 1 ? "" : textoDe(t.hasta),
      }));
      break;
    case "compuesto":
      out.componentes = ind.componentes.map((c) => ({ indicador: c.indicador, peso: textoDe(c.peso) }));
      break;
    case "formula":
      out.expresion = caso?.expresion ?? "";
      break;
  }
  return out;
}

/** La copia de un indicador: id y nombre nuevos, su propio valor por caso. */
export function borradorDuplicado(ind: Indicador, existentes: readonly Indicador[]): Borrador {
  const b = borradorDesdeIndicador(ind);
  return {
    ...b,
    id: idLibre(ind.tipo, existentes.map((i) => i.id)),
    nombre: nombreLibre(`${ind.nombre}, copia`, existentes.map((i) => i.nombre)),
    nuevo: true,
    conCaso: false,
  };
}

// ---------------------------------------------------------------------------
// Números escritos
// ---------------------------------------------------------------------------

/** Un número escrito con punto o coma decimal; `null` si no es un número. */
export function numeroEscrito(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!t || !/^-?\d*(\.\d+)?$/.test(t) || t === "-" || t === ".") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------------
// Qué le falta para guardarse
// ---------------------------------------------------------------------------

function faltaEnCondiciones(conds: readonly CondicionDelBorrador[], preguntas: readonly PreguntaDeLaBase[], de = ""): string | null {
  if (!conds.length) return `Falta al menos una condición${de}.`;
  for (const c of conds) {
    if (!c.variable) return `Falta la pregunta de una condición${de}.`;
    const p = preguntas.find((x) => x.variable === c.variable);
    const porRango = !p || p.clase === "numero";
    if (porRango) {
      const lo = numeroEscrito(c.min);
      const hi = numeroEscrito(c.max);
      if ((c.min.trim() && lo === null) || (c.max.trim() && hi === null)) return `El rango de una condición${de} lleva números.`;
      if (lo === null && hi === null) return `Falta el rango de una condición${de}.`;
      if (lo !== null && hi !== null && lo > hi) return `En una condición${de}, el inicio del rango pasa al final.`;
    } else if (!c.codigos.length) {
      return `Falta marcar qué respuestas cumplen una condición${de}.`;
    }
  }
  return null;
}

function faltaEnReferencia(r: ReferenciaDelBorrador): string | null {
  if (r.tipo === "ninguna") return null;
  if (r.tipo === "meta") {
    const meta = numeroEscrito(r.meta);
    const base = numeroEscrito(r.lineaBase);
    if (meta === null) return "Falta la meta.";
    if (base === null) return "Falta la línea de base.";
    if (meta === base) return "La meta no puede ser igual a la línea de base.";
    return null;
  }
  const bajo = numeroEscrito(r.bajo);
  const alto = numeroEscrito(r.alto);
  if (bajo === null || alto === null) return r.modo === "bandas" ? "Faltan los cortes del semáforo." : "Faltan los extremos del degradado.";
  if (bajo >= alto) return r.modo === "bandas" ? "El corte de Alto va por encima del de Bajo." : "El extremo inicial del degradado va por debajo del final.";
  return null;
}

/**
 * Lo primero que le falta al borrador para poder guardarse, como se le dice al
 * analista; `null` si está completo. El motor vuelve a validar al guardar.
 */
export function faltaEnBorrador(b: Borrador, preguntas: readonly PreguntaDeLaBase[]): string | null {
  if (!b.nombre.trim()) return "Falta el nombre del indicador.";
  if (b.unidad.trim().length > 20) return "La unidad admite hasta 20 caracteres.";
  if (!b.fijo) {
    switch (b.tipo) {
      case "porcentaje": {
        const f = faltaEnCondiciones(b.condiciones, preguntas)
          ?? (b.baseCondicion.activa ? faltaEnCondiciones(b.baseCondicion.condiciones, preguntas, " de la base") : null);
        if (f) return f;
        break;
      }
      case "neto":
        if (!b.pregunta) return "Falta la pregunta.";
        if (!b.positivos.length) return "Falta el grupo que suma.";
        if (!b.negativos.length) return "Falta el grupo que resta.";
        break;
      case "promedio":
        if (!b.fuente) return "Falta la pregunta o el indicador.";
        break;
      case "puntaje":
        if (!b.preguntas.length) return "Falta al menos una pregunta.";
        break;
      case "suma":
        if (b.sumaModo === "conteo") {
          const f = faltaEnCondiciones(b.condiciones, preguntas);
          if (f) return f;
        } else {
          if (!b.sumandos.length) return "Falta al menos un sumando.";
          if (b.sumandos.some((s) => !s.variable)) return "Falta la pregunta de un sumando.";
          if (b.sumandos.some((s) => numeroEscrito(s.peso) === null)) return "El peso de cada sumando es un número.";
        }
        break;
      case "razon":
        if (!b.numerador) return "Falta el numerador.";
        if (!b.denominador) return "Falta el denominador.";
        break;
      case "clasificacion": {
        if (!b.fuente) return "Falta la pregunta o el indicador del que parte.";
        if (b.tramos.length < 2) return "Faltan al menos dos tramos.";
        if (b.tramos.some((t) => !t.etiqueta.trim())) return "Falta el nombre de un tramo.";
        const nombres = b.tramos.map((t) => t.etiqueta.trim().toLocaleLowerCase("es-PE"));
        if (new Set(nombres).size !== nombres.length) return "Dos tramos tienen el mismo nombre.";
        const cortes = b.tramos.slice(0, -1).map((t) => numeroEscrito(t.hasta));
        if (cortes.some((c) => c === null)) return "Falta dónde termina un tramo.";
        for (let i = 1; i < cortes.length; i += 1) {
          if ((cortes[i] ?? 0) <= (cortes[i - 1] ?? 0)) return "Los tramos van de menor a mayor.";
        }
        break;
      }
      case "compuesto":
        if (!b.componentes.length) return "Falta al menos un componente.";
        if (b.componentes.some((c) => (numeroEscrito(c.peso) ?? 0) <= 0)) return "El peso de cada componente es un número mayor que 0.";
        break;
      case "formula":
        if (!b.expresion.trim()) return "Falta la fórmula.";
        break;
    }
  }
  return faltaEnReferencia(b.referencia);
}

// ---------------------------------------------------------------------------
// Atajos y facilidades
// ---------------------------------------------------------------------------

/** Las dos opciones sustantivas más altas de una pregunta: el favorable de una escala. */
export function codigosFavorables(p: PreguntaDeLaBase): string[] {
  const sust = p.opciones.filter((o) => !esCodigoEspecial(o.codigo));
  return sust.slice(-2).map((o) => o.codigo);
}

/** Recomendación neta de una pregunta de 0 a 10: suman 9 y 10, restan de 0 a 6. */
export function gruposDeRecomendacion(p: PreguntaDeLaBase): { positivos: string[]; negativos: string[] } | null {
  const codigos = p.opciones.map((o) => o.codigo);
  const once = Array.from({ length: 11 }, (_, i) => String(i));
  if (!once.every((c) => codigos.includes(c))) return null;
  return { positivos: ["9", "10"], negativos: ["0", "1", "2", "3", "4", "5", "6"] };
}

/**
 * La cobertura mínima como un número de preguntas: cuántas de `total` debe
 * responder un caso (la misma cuenta del motor, con el borde incluido).
 */
export function minimoDeCobertura(cobertura: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(total, Math.max(1, Math.ceil(cobertura * total - 1e-9)));
}

/** La cobertura que guarda elegir "al menos k de total": la mitad se guarda como 0.5 para que siga siendo la mitad si cambian las preguntas. */
export function coberturaDeMinimo(k: number, total: number): number {
  if (total <= 0) return COBERTURA_DEFECTO;
  if (k === minimoDeCobertura(COBERTURA_DEFECTO, total)) return COBERTURA_DEFECTO;
  return Math.min(1, Math.max(1 / total, k / total));
}

/** Cuántas partes cuenta la cobertura del borrador: preguntas, sumandos, condiciones o componentes. */
export function partesDeCobertura(b: Borrador): number {
  if (b.tipo === "puntaje") return b.preguntas.length;
  if (b.tipo === "compuesto") return b.componentes.length;
  if (b.tipo === "suma") return b.sumaModo === "conteo" ? b.condiciones.length : b.sumandos.length;
  return 0;
}
