// Analítica › Indicadores (ADR 0153, etapa F2.1): lo que la pestaña calcula
// para mostrar, sin cifras propias. Toda cifra sale del resumen del motor
// (`/api/indicadores/resumen`); aquí solo se ordena el catálogo, se redacta la
// definición con lo que declara el indicador, se dice el valor con su unidad y
// se reparte el peso nominal de cada pregunta de un índice, que sale de la
// estructura y no de los datos.

import { paraBuscar } from "../../../lib/busqueda";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import type {
  CeldaDeIndicador,
  DimensionDeIndicadores,
  Indicador,
  ResumenDeIndicador,
  TipoIndicador,
  UsosDeIndicador,
} from "../../../api/indicadores";
import { formatoDecimalFijo } from "../../../lib/formatoNumero";

export const NOMBRE_DE_TIPO: Readonly<Record<TipoIndicador, string>> = {
  porcentaje: "Porcentaje",
  neto: "Neto",
  promedio: "Promedio o mediana",
  puntaje: "Puntaje de escala",
  suma: "Suma o conteo",
  razon: "Razón",
  clasificacion: "Clasificación",
  compuesto: "Índice compuesto",
  formula: "Fórmula",
};

export type VistaDeIndicadores = "catalogo" | "matriz" | "analisis";
export type FiltroDeCatalogo = "todos" | "avisos" | "sinuso";

/** Etiquetas de la base: la de cada variable y las de sus opciones. */
export type EtiquetasDeBase = Readonly<Record<string, { etiqueta: string; opciones: Readonly<Record<string, string>> }>>;

// ---------------------------------------------------------------------------
// Números
// ---------------------------------------------------------------------------

/** Decimal con punto y miles con coma (es-PE), con exactamente `decimales` decimales. */
export function formatoNumero(valor: number, decimales: number): string {
  return formatoDecimalFijo(valor, decimales, "-");
}

/** Decimales de un indicador: los que declara o uno. */
export function decimalesDe(ind: Indicador, resumen?: ResumenDeIndicador | null): number {
  const d = ind.decimales ?? resumen?.decimales ?? null;
  return d === null ? 1 : Math.max(0, Math.min(6, Math.round(d)));
}

/** La unidad que se muestra: la del indicador o la que fija el resumen. */
export function unidadDe(ind: Indicador, resumen?: ResumenDeIndicador | null): string {
  if (ind.unidad) return ind.unidad;
  if (resumen?.unidad) return resumen.unidad;
  return ind.tipo === "porcentaje" ? "%" : ind.tipo === "neto" ? "puntos" : "";
}

/** Una cifra con su signo (el neto lo lleva siempre) y sus decimales, sin unidad. */
export function cifra(ind: Indicador, valor: number, resumen?: ResumenDeIndicador | null): string {
  const texto = formatoNumero(valor, decimalesDe(ind, resumen));
  return ind.tipo === "neto" && valor > 0 ? `+${texto}` : texto;
}

/** La cifra con su unidad en una sola cadena: "88.2 %", "+34 puntos", "0.89". */
export function cifraConUnidad(ind: Indicador, valor: number, resumen?: ResumenDeIndicador | null): string {
  const u = unidadDe(ind, resumen);
  return u ? `${cifra(ind, valor, resumen)} ${u}` : cifra(ind, valor, resumen);
}

/** Un número de referencia (meta, línea de base, extremo de una escala) con su unidad: sin decimales si es entero. */
export function referenciaConUnidad(ind: Indicador, valor: number, resumen?: ResumenDeIndicador | null): string {
  const d = Number.isInteger(valor) ? 0 : decimalesDe(ind, resumen);
  const texto = formatoNumero(valor, d);
  const conSigno = ind.tipo === "neto" && valor > 0 ? `+${texto}` : texto;
  const u = unidadDe(ind, resumen);
  return u ? `${conSigno} ${u}` : conSigno;
}

/** Lo que dice una celda que no publica su cifra. */
export function textoSinCifra(celda: CeldaDeIndicador): string {
  return celda.estado === "insuf" ? "Base insuficiente" : "-";
}

export function conteo(n: number, uno: string, varios: string): string {
  return `${formatoNumero(n, 0)} ${n === 1 ? uno : varios}`;
}

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

/** Plural del nombre del nivel: "Dimensión" da "dimensiones", "Conductor" da "conductores". */
export function pluralDeNivel(nivel: string): string {
  const base = nivel.trim().toLocaleLowerCase("es-PE");
  if (!base) return "dimensiones";
  if (base.endsWith("ón")) return `${base.slice(0, -2)}ones`;
  if (/[aeiouáéó]$/.test(base)) return `${base}s`;
  if (base.endsWith("z")) return `${base.slice(0, -1)}ces`;
  return `${base}es`;
}

export function nivelDe(dim: DimensionDeIndicadores | null | undefined): string {
  return dim?.nivel || "Dimensión";
}

/** El nombre del nivel del estudio: el de la primera dimensión que lo declara, o "Dimensión". */
export function nivelDelEstudio(dims: readonly DimensionDeIndicadores[]): string {
  return dims.find((d) => d.nivel)?.nivel ?? "Dimensión";
}

export type FilaDelCatalogo = { indicador: Indicador; profundidad: number };
export type GrupoDelCatalogo = {
  clave: string;
  dimension: DimensionDeIndicadores | null;
  filas: FilaDelCatalogo[];
  /** Indicadores de la dimensión antes de buscar y filtrar. */
  total: number;
};

/**
 * Orden de una dimensión: cada índice compuesto va antes de sus componentes de
 * la misma dimensión, sangrados un nivel más; lo demás conserva el orden del
 * documento. Un componente ya puesto no se repite.
 */
export function ordenarDimension(inds: readonly Indicador[]): FilaDelCatalogo[] {
  const porId = new Map(inds.map((i) => [i.id, i]));
  const componentes = new Set(inds.flatMap((i) => (i.tipo === "compuesto" ? i.componentes.map((c) => c.indicador) : [])));
  const puestos = new Set<string>();
  const filas: FilaDelCatalogo[] = [];
  const poner = (ind: Indicador, profundidad: number) => {
    if (puestos.has(ind.id)) return;
    puestos.add(ind.id);
    filas.push({ indicador: ind, profundidad });
    if (ind.tipo !== "compuesto") return;
    for (const c of ind.componentes) {
      const hijo = porId.get(c.indicador);
      if (hijo) poner(hijo, profundidad + 1);
    }
  };
  for (const ind of inds) if (!componentes.has(ind.id)) poner(ind, 0);
  // Un ciclo de componentes deja indicadores sin poner: van al final, sin sangría.
  for (const ind of inds) poner(ind, 0);
  return filas;
}

/** Los grupos del catálogo, en el orden de las dimensiones; los que no tienen dimensión van al final. */
export function gruposDelCatalogo(
  dims: readonly DimensionDeIndicadores[],
  inds: readonly Indicador[],
): GrupoDelCatalogo[] {
  const ids = new Set(dims.map((d) => d.id));
  const grupos: GrupoDelCatalogo[] = dims.map((d) => {
    const filas = ordenarDimension(inds.filter((i) => i.dimension === d.id));
    return { clave: d.id, dimension: d, filas, total: filas.length };
  });
  const sueltos = ordenarDimension(inds.filter((i) => !i.dimension || !ids.has(i.dimension)));
  if (sueltos.length) grupos.push({ clave: "__sin_dimension__", dimension: null, filas: sueltos, total: sueltos.length });
  return grupos;
}

/** Usos de un indicador, sin contar dos veces la calculada que es de otro indicador. */
/** Un uso del indicador ya redactado y, si vive en otro lugar de la app, la dirección donde se ve. */
export type UsoQueCuenta = { texto: string; destino: string | null };

const A_LAMINAS = serializarDireccion({ modulo: "procesamiento", seccion: "graficos", pestana: "laminas" });
const A_TABLERO = serializarDireccion({ modulo: "dashboard" });

/** Los usos con su destino: las citas en láminas llevan a Gráficos y los bloques del tablero al Dashboard. */
export function usosConDestino(usos: UsosDeIndicador, inds: readonly Indicador[]): UsoQueCuenta[] {
  const nombre = new Map(inds.map((i) => [i.id, i.nombre]));
  const columnasDeIndicadores = new Set(inds.map((i) => i.columna));
  const sin = (texto: string): UsoQueCuenta => ({ texto, destino: null });
  return [
    ...usos.indicadores.map((id) => sin(`Indicador ${nombre.get(id) ?? id}`)),
    ...usos.dimensiones.map(() => sin("Síntesis de su dimensión")),
    ...usos.calculadas.filter((c) => !columnasDeIndicadores.has(c)).map((c) => sin(`Variable calculada ${c}`)),
    ...(usos.graficos ? [{ texto: usos.graficos === 1 ? "1 lámina" : `${formatoNumero(usos.graficos, 0)} citas en láminas`, destino: A_LAMINAS }] : []),
    ...(usos.tablero ? [{ texto: usos.tablero === 1 ? "1 bloque del tablero" : `${formatoNumero(usos.tablero, 0)} bloques del tablero`, destino: A_TABLERO }] : []),
    ...(usos.analisis ? [sin(usos.analisis === 1 ? "1 análisis" : `${formatoNumero(usos.analisis, 0)} análisis`)] : []),
  ];
}

export function usosQueCuentan(usos: UsosDeIndicador, inds: readonly Indicador[]): string[] {
  return usosConDestino(usos, inds).map((u) => u.texto);
}

/**
 * Avisos de un indicador, con su causa. Solo los que salen de lo que el
 * documento y el resumen ya dicen; un resumen que no se pudo pedir es un aviso.
 */
export function avisosDe(ind: Indicador, resumen: ResumenDeIndicador | null, error: string | null): string[] {
  const avisos: string[] = [];
  if (error) avisos.push(`No se pudo calcular la cifra: ${error}`);
  if (ind.tipo === "compuesto" && !ind.componentes.length && !(ind.caso?.componentes.length)) {
    avisos.push("El índice no tiene componentes.");
  }
  if (ind.tipo === "puntaje" && ind.caso && !ind.caso.preguntas.length) avisos.push("El puntaje no tiene preguntas.");
  if (!resumen) return avisos;
  const t = resumen.total;
  if (t.estado === "insuf" && t.n !== null) {
    avisos.push(`La base es de ${conteo(t.n, "caso", "casos")} con valor: no alcanza para publicar la cifra (hacen falta 30).`);
  } else if (t.estado === "sin") {
    avisos.push("Menos de 5 casos tienen valor: la cifra no se publica.");
  } else if (t.n !== null) {
    const fuera = t.excluidos.sinDato + t.excluidos.cobertura;
    if (fuera > t.n) avisos.push(`Más de la mitad de los casos queda sin dato (${formatoNumero(fuera, 0)} de ${formatoNumero(fuera + t.n, 0)}).`);
  }
  return avisos;
}

export type EstadoParaFiltro = { avisos: number; usos: number | null };

/** ¿La fila pasa la búsqueda y el filtro? Mientras los usos no llegan, "Sin uso" no la muestra. */
export function pasaFiltro(
  ind: Indicador,
  busqueda: string,
  filtro: FiltroDeCatalogo,
  estado: EstadoParaFiltro,
  dimension: DimensionDeIndicadores | null,
): boolean {
  const q = paraBuscar(busqueda);
  if (q) {
    const lectura = ind.lectura?.tipo === "meta" ? "meta" : ind.lectura?.tipo === "semaforo" ? "semáforo" : "";
    const pajar = paraBuscar([ind.nombre, NOMBRE_DE_TIPO[ind.tipo], dimension?.nombre ?? "", lectura].join(" "));
    if (!pajar.includes(q)) return false;
  }
  if (filtro === "avisos") return estado.avisos > 0;
  if (filtro === "sinuso") return estado.usos === 0;
  return true;
}

/** Los grupos después de buscar y filtrar. Con búsqueda o filtro, un grupo sin filas no se muestra. */
export function filtrarGrupos(
  grupos: readonly GrupoDelCatalogo[],
  busqueda: string,
  filtro: FiltroDeCatalogo,
  estado: (id: string) => EstadoParaFiltro,
): GrupoDelCatalogo[] {
  const activo = busqueda.trim() !== "" || filtro !== "todos";
  return grupos
    .map((g) => ({ ...g, filas: g.filas.filter((f) => pasaFiltro(f.indicador, busqueda, filtro, estado(f.indicador.id), g.dimension)) }))
    .filter((g) => !activo || g.filas.length > 0);
}

// ---------------------------------------------------------------------------
// Ficha
// ---------------------------------------------------------------------------

/** La etiqueta de una pregunta sin el punto final, para citarla dentro de una frase. */
function etiquetaDe(etiquetas: EtiquetasDeBase, variable: string): string {
  return (etiquetas[variable]?.etiqueta || variable).replace(/[\s.]+$/, "");
}

/**
 * La etiqueta de una pregunta entre comillas, para citarla dentro de una frase: sin ellas, "en En general, ¿qué
 * tan satisfecho está?." junta "en En" y "?." al leerse.
 */
function citaDe(etiquetas: EtiquetasDeBase, variable: string): string {
  return `"${etiquetaDe(etiquetas, variable)}"`;
}

/** El nombre de una columna: el del indicador que la tiene de valor por caso o la etiqueta de la pregunta. */
function nombreDeColumna(columna: string, porId: ReadonlyMap<string, Indicador>, etiquetas: EtiquetasDeBase): string {
  for (const i of porId.values()) if (i.caso && i.columna === columna) return i.nombre;
  return etiquetaDe(etiquetas, columna);
}

/** Lo que cumple una condición: sus respuestas o su rango. */
function condicionEnTexto(
  c: { variable: string; codigos: readonly string[]; min: number | null; max: number | null },
  porId: ReadonlyMap<string, Indicador>,
  etiquetas: EtiquetasDeBase,
): string {
  const nombre = nombreDeColumna(c.variable, porId, etiquetas);
  if (c.codigos.length) return `${nombre}: ${codigosConEtiqueta(etiquetas, c.variable, c.codigos)}`;
  const lo = c.min === null ? null : formatoNumero(c.min, Number.isInteger(c.min) ? 0 : 1);
  const hi = c.max === null ? null : formatoNumero(c.max, Number.isInteger(c.max) ? 0 : 1);
  if (lo !== null && hi !== null) return `${nombre}: de ${lo} a ${hi}`;
  if (lo !== null) return `${nombre}: ${lo} o más`;
  return `${nombre}: hasta ${hi ?? ""}`;
}

/** Los tramos de una clasificación con sus límites: "Bajo (menos de 10), Medio (de 10 a menos de 20) y Alto (20 o más)". */
function tramosEnTexto(tramos: readonly { etiqueta: string; desde: number; hasta: number }[]): string {
  const n = (v: number) => formatoNumero(v, Number.isInteger(v) ? 0 : 1);
  return lista(tramos.map((t, k) => {
    const nombre = t.etiqueta || `Tramo ${k + 1}`;
    if (k === 0) return `${nombre} (menos de ${n(t.hasta)})`;
    if (k === tramos.length - 1) return `${nombre} (${n(t.desde)} o más)`;
    return `${nombre} (de ${n(t.desde)} a menos de ${n(t.hasta)})`;
  }));
}

function codigosConEtiqueta(etiquetas: EtiquetasDeBase, variable: string, codigos: readonly string[]): string {
  const ops = etiquetas[variable]?.opciones ?? {};
  return lista(codigos.map((c) => ops[c] || c));
}

/** "a", "a y b", "a, b y c". */
export function lista(partes: readonly string[]): string {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

/** La cobertura mínima en breve: "al menos 2 de 3 preguntas", "todas las preguntas", "la pregunta". */
export function coberturaEnBreve(cobertura: number | null, total: number, de: "preguntas" | "componentes"): string {
  if (total <= 0) return "";
  const minimo = Math.max(1, Math.ceil((cobertura ?? 0.5) * total - 1e-9));
  if (minimo >= total) {
    if (total === 1) return de === "preguntas" ? "la pregunta" : "el componente";
    return de === "preguntas" ? "todas las preguntas" : "todos los componentes";
  }
  return `al menos ${formatoNumero(minimo, 0)} de ${formatoNumero(total, 0)} ${de}`;
}

/** "Tiene valor quien respondió al menos 2 de 3 preguntas." */
export function fraseDeCobertura(cobertura: number | null, total: number, de: "preguntas" | "componentes"): string {
  const breve = coberturaEnBreve(cobertura, total, de);
  return breve ? `Tiene valor quien respondió ${breve}.` : "";
}

function rangoTexto(rango: [number, number] | null): string {
  const [lo, hi] = rango ?? [0, 100];
  return `${formatoNumero(lo, 0)} a ${formatoNumero(hi, 0)}`;
}

/**
 * Las preguntas de una batería, separadas por punto y coma. Si todas empiezan con el mismo enunciado
 * cerrado por dos puntos ("La formación desarrolla la competencia: Finanzas"), el enunciado va una vez:
 * "La formación desarrolla la competencia: Finanzas; Auditoría; Costos".
 */
export function nombresDeBateria(items: readonly { etiqueta: string; nota?: string }[]): string {
  const conNota = (texto: string, nota?: string) => (nota ? `${texto}, ${nota}` : texto);
  const corte = (e: string) => e.lastIndexOf(":");
  const primero = items[0]?.etiqueta ?? "";
  const i = corte(primero);
  const enunciado = i > 0 ? primero.slice(0, i + 1) : "";
  const comparten = items.length > 1 && enunciado !== ""
    && items.every((it) => it.etiqueta.startsWith(enunciado) && it.etiqueta.slice(enunciado.length).trim() !== "");
  if (!comparten) return items.map((it) => conNota(it.etiqueta, it.nota)).join("; ");
  const restos = items.map((it) => conNota(it.etiqueta.slice(enunciado.length).trim(), it.nota));
  return `${enunciado} ${restos.join("; ")}`;
}

/** La definición redactada con lo que declara el indicador y las etiquetas de la base. */
export function definicionDe(ind: Indicador, porId: ReadonlyMap<string, Indicador>, etiquetas: EtiquetasDeBase): string {
  const caso = ind.caso;
  const base = ind.especiales === "en_base" ? 'con "No sabe" dentro de la base' : 'sin "No sabe"';
  const resumenNombre = ind.resumen === "mediana" ? "Mediana" : ind.resumen === "total" ? "Total" : "Promedio";
  switch (ind.tipo) {
    case "puntaje": {
      const preguntas = caso?.preguntas ?? [];
      if (!preguntas.length) return `Promedio del puntaje de ${citaDe(etiquetas, ind.columna)}.`;
      const nombres = nombresDeBateria(preguntas.map((p) => ({ etiqueta: etiquetaDe(etiquetas, p.variable), nota: p.invertir ? "invertida" : "" })));
      return `Promedio del puntaje de ${conteo(preguntas.length, "pregunta", "preguntas")} (${nombres}), con las opciones de cada pregunta, según su orden, llevadas a ${rangoTexto(caso?.rango ?? null)}. ${fraseDeCobertura(ind.cobertura, preguntas.length, "preguntas")}`.trim();
    }
    case "compuesto": {
      const comps = ind.componentes.length
        ? ind.componentes.map((c) => ({ nombre: porId.get(c.indicador)?.nombre ?? c.indicador, peso: c.peso }))
        : (caso?.componentes ?? []).map((c) => ({ nombre: etiquetaDe(etiquetas, c.variable), peso: c.peso }));
      if (!comps.length) return "Índice compuesto sin componentes.";
      const partes = comps.map((c) => (c.peso !== 1 ? `${c.nombre} (peso ${formatoNumero(c.peso, c.peso % 1 ? 1 : 0)})` : c.nombre));
      return `Promedio, por caso, de ${lista(partes)}. ${fraseDeCobertura(ind.cobertura, comps.length, "componentes")}`.trim();
    }
    case "porcentaje": {
      // La base del porcentaje: todos los casos o los que cumplen su condición de base.
      const bc = ind.baseCondicion;
      const columnaDe = new Map([...porId.values()].map((i) => [i.id, i.columna]));
      const quienes = bc
        ? bc.condiciones.map((c, k) => condicionEnTexto(ind.baseCondicionCitaIndicador[k] ? { ...c, variable: columnaDe.get(c.variable) ?? c.variable } : c, porId, etiquetas))
        : [];
      const deLaBase = bc
        ? `casos que cumplen ${quienes.length === 1 ? "la condición" : bc.modo === "alguna" ? "al menos una de las condiciones" : bc.modo === "ninguna" ? "ninguna de las condiciones" : "todas las condiciones"} (${quienes.join("; ")})`
        : "todos los casos";
      const conds = caso?.condiciones ?? [];
      if (conds.length) {
        const cuales = conds.length === 1 ? "la condición" : caso?.modo === "todas" ? "todas las condiciones" : caso?.modo === "ninguna" ? "ninguna de las condiciones" : "al menos una de las condiciones";
        const textos = conds.map((c) => condicionEnTexto(c, porId, etiquetas)).join("; ");
        return `Porcentaje de casos que cumple ${cuales} (${textos}). Base: ${deLaBase}, ${base}.`;
      }
      const codigos = ind.codigos.length ? ind.codigos : ["1"];
      return `Porcentaje de casos con ${codigosConEtiqueta(etiquetas, ind.columna, codigos)} en ${citaDe(etiquetas, ind.columna)}. Base: ${deLaBase}, ${base}.`;
    }
    case "neto":
      return `Porcentaje que respondió ${codigosConEtiqueta(etiquetas, ind.columna, ind.positivos)} menos porcentaje que respondió ${codigosConEtiqueta(etiquetas, ind.columna, ind.negativos)} en ${citaDe(etiquetas, ind.columna)}.`;
    case "promedio":
      return `${ind.resumen === "mediana" ? "Mediana" : "Promedio"} de ${citaDe(etiquetas, ind.columna)}, entre los casos con dato.`;
    case "suma": {
      if (caso?.modo === "conteo" && caso.condiciones.length) {
        return `Número de condiciones cumplidas por caso, de ${formatoNumero(caso.condiciones.length, 0)}. Se reporta su ${resumenNombre.toLocaleLowerCase("es-PE")}.`;
      }
      const fuentes = caso?.fuentes ?? [];
      if (!fuentes.length) return `${resumenNombre} de ${citaDe(etiquetas, ind.columna)}.`;
      const suma = fuentes.map((f) => (f.peso !== 1 ? `${formatoNumero(f.peso, f.peso % 1 ? 1 : 0)} × ` : "") + etiquetaDe(etiquetas, f.variable)).join(" + ");
      return `Suma por caso de ${suma}. Se reporta su ${resumenNombre.toLocaleLowerCase("es-PE")}. ${fraseDeCobertura(ind.cobertura, fuentes.length, "preguntas")}`.trim();
    }
    case "razon":
      return ind.razon === "por_caso"
        ? `Promedio, por caso, de ${citaDe(etiquetas, ind.numerador)} sobre ${citaDe(etiquetas, ind.denominador)}.`
        : `Total de ${citaDe(etiquetas, ind.numerador)} sobre total de ${citaDe(etiquetas, ind.denominador)}.`;
    case "clasificacion": {
      if (caso?.tramos.length) {
        return `Nivel de cada caso según "${nombreDeColumna(caso.fuente, porId, etiquetas)}": ${tramosEnTexto(caso.tramos)}. Se reporta el porcentaje en cada nivel.`;
      }
      const niveles = ind.niveles.map((n) => n.etiqueta || n.codigo);
      return `Nivel de cada caso según "${etiquetaDe(etiquetas, ind.columna)}"${niveles.length ? `: ${lista(niveles)}` : ""}. Se reporta el porcentaje en cada nivel.`;
    }
    case "formula":
      return caso?.expresion
        ? `${resumenNombre} de la fórmula ${caso.expresion}, por caso.`
        : `${resumenNombre} de ${citaDe(etiquetas, ind.columna)}.`;
  }
}

export type PesoDePregunta = { clave: string; etiqueta: string; peso: number };

/**
 * Peso nominal de cada pregunta en un puntaje o un índice, con todas las
 * preguntas respondidas: cada componente pesa su peso sobre la suma de los
 * pesos de su nivel, y dentro de un puntaje cada pregunta pesa lo mismo. Un
 * componente que no es puntaje ni índice cuenta como una sola parte, con su
 * nombre. Ordenado de mayor a menor.
 */
export function pesosDePreguntas(
  ind: Indicador,
  porId: ReadonlyMap<string, Indicador>,
  etiquetas: EtiquetasDeBase,
): PesoDePregunta[] {
  const acumulado = new Map<string, PesoDePregunta>();
  const sumar = (clave: string, etiqueta: string, peso: number) => {
    const previo = acumulado.get(clave);
    acumulado.set(clave, { clave, etiqueta, peso: (previo?.peso ?? 0) + peso });
  };
  const visitar = (x: Indicador, peso: number, camino: ReadonlySet<string>) => {
    if (camino.has(x.id)) return;
    const siguiente = new Set(camino).add(x.id);
    if (x.tipo === "puntaje" && x.caso?.preguntas.length) {
      const k = x.caso.preguntas.length;
      for (const p of x.caso.preguntas) sumar(`p:${p.variable}`, etiquetaDe(etiquetas, p.variable), peso / k);
      return;
    }
    if (x.tipo === "compuesto" && x.componentes.length) {
      const total = x.componentes.reduce((s, c) => s + Math.max(0, c.peso), 0);
      if (total <= 0) return;
      for (const c of x.componentes) {
        const hijo = porId.get(c.indicador);
        const parte = (peso * Math.max(0, c.peso)) / total;
        if (hijo) visitar(hijo, parte, siguiente);
        else sumar(`i:${c.indicador}`, c.indicador, parte);
      }
      return;
    }
    sumar(`i:${x.id}`, x.nombre, peso);
  };
  if (ind.tipo === "puntaje" && (ind.caso?.preguntas.length ?? 0) < 2) return [];
  if (ind.tipo !== "puntaje" && ind.tipo !== "compuesto") return [];
  visitar(ind, 1, new Set());
  return [...acumulado.values()].sort((a, b) => b.peso - a.peso || a.etiqueta.localeCompare(b.etiqueta, "es"));
}

/** ¿El total actual difiere del que daba el cálculo anterior, a los decimales que se muestran? */
export function cambioFrenteAlAnterior(ind: Indicador, resumen: ResumenDeIndicador | null): number | null {
  const anterior = ind.cifraAnterior?.valor;
  const actual = resumen?.total.estado === "ok" ? resumen.total.valor : null;
  if (anterior == null || actual == null) return null;
  const d = decimalesDe(ind, resumen);
  return formatoNumero(anterior, d) === formatoNumero(actual, d) ? null : anterior;
}

/** Escala de las barras de la desagregación: 0 a 100 en porcentajes y puntajes, si no, desde el cero hasta el mayor. */
export function escalaDeBarras(ind: Indicador, valores: readonly (number | null)[]): { lo: number; hi: number } {
  const vs = valores.filter((v): v is number => v !== null && Number.isFinite(v));
  const rango = ind.caso?.rango;
  const cienMax = rango ? rango[1] : 100;
  if ((ind.tipo === "porcentaje" || ind.tipo === "puntaje" || ind.tipo === "compuesto") && vs.every((v) => v >= 0 && v <= cienMax)) {
    return { lo: 0, hi: ind.tipo === "porcentaje" ? 100 : cienMax };
  }
  const lo = Math.min(0, ...vs);
  const hi = Math.max(0, ...vs);
  return { lo: lo < 0 ? lo * 1.15 : 0, hi: hi > 0 ? hi * 1.15 : 1 };
}

/** Posición y ancho de una barra (en %) dentro de la escala, desde el cero. */
export function geometriaDeBarra(valor: number, escala: { lo: number; hi: number }): { izquierda: number; ancho: number } {
  const span = escala.hi - escala.lo || 1;
  const cero = ((0 - escala.lo) / span) * 100;
  const ancho = Math.min(100, (Math.abs(valor) / span) * 100);
  return { izquierda: valor < 0 ? Math.max(0, cero - ancho) : cero, ancho };
}

/**
 * La pregunta con que abre la desagregación: el público, si el estudio tiene
 * varios (va primero en `crucesDelEstudio`); si no, la que ya usa en Cruces,
 * si es de opción única; si no, la primera que no forma parte del
 * propio indicador. `null` si la base no tiene ninguna.
 */
export function corteInicial(
  cortes: readonly { variable: string }[],
  crucesDelEstudio: readonly string[],
  propias: readonly string[],
): string | null {
  const disponibles = new Set(cortes.map((c) => c.variable));
  const delEstudio = crucesDelEstudio.find((v) => disponibles.has(v));
  if (delEstudio) return delEstudio;
  const ajena = cortes.find((c) => !propias.includes(c.variable));
  return ajena?.variable ?? cortes[0]?.variable ?? null;
}

/** Las columnas que el indicador lee, para no abrirlo por una de sus propias preguntas. */
export function columnasDelIndicador(ind: Indicador): string[] {
  const caso = ind.caso;
  return [
    ind.columna,
    ...(caso?.preguntas.map((p) => p.variable) ?? []),
    ...(caso?.condiciones.map((c) => c.variable) ?? []),
    ...(caso?.fuentes.map((f) => f.variable) ?? []),
  ];
}
