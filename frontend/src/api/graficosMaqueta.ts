// graficosMaqueta.ts: las cifras de la maqueta conceptual de una lámina.
//
// Contrato: `api/R/router_graficos_maqueta.R` y las formas de `api/R/graficos_maqueta_cifras.R`.
//   POST /api/graficos/maqueta-cifras  {slide, config?, scope?} -> {ok, graficos: {<slot>: {forma, ...}}}
//   con composicion: true -> {ok, laminas, base}: en cuántas láminas sale una lámina con varios gráficos
// Cada gráfico es lo que afirma la lámina final, leído de la especificación del motor. El normalizador es defensivo: una
// forma desconocida o mal armada queda en `sin_dibujo` y la maqueta muestra la ficha del tipo.

import { apiFetch, handle, headers } from "./core";
import type { Slide } from "./graficos";

export type CategoriaEscala = { rotulo: string; color: string; leyenda: boolean };
/** `id` y `grupoId` ubican la barra en la tabla de variables del editor: la pregunta, o el tema y su público. */
export type FilaEscala = { id?: string; grupoId?: string | null; n?: number | null; rotulo: string; tema: string | null; total: boolean; u: number[]; cifras: string[]; caja: string | null; caja2: string | null; suma?: string };
export type DibujoEscala = { forma: "escala"; categorias: CategoriaEscala[]; filas: FilaEscala[]; caja: string | null; caja2: string | null; /** La columna de cifras no es un Top Two Box. */ cajaNeutra?: boolean; /** La barra no llega al 100 % y la caja es su total. */ parcial?: boolean; /** Título de la segunda columna de cifras. */ suma?: string };
export type DibujoDivergente = {
  forma: "divergente"; categorias: { rotulo: string; color: string; lado: string }[]; ordenNeg: number[]; ordenPos: number[];
  filas: { rotulo: string; u: number[]; neg: string; pos: string }[];
};
/** `dentro`: la cifra va dentro de su barra si cabe. `aviso`: por qué la lámina no sigue la disposición elegida. */
type EnBarras = { dentro?: boolean; aviso?: string };
export type FilaBarra = { rotulo: string; v: number; cifra: string; color: string | null; destacada: boolean };
export type DibujoBarras = { forma: "barras"; orientacion: "barras" | "columnas"; tope: number; encabezado: string | null; /** Línea con un punto al final, en lugar de barra. */ punto?: boolean; /** Columnas elegidas por el analista. */ pedida?: boolean; filas: FilaBarra[] } & EnBarras;
export type DibujoTorta = { forma: "torta"; hueco: boolean; centro?: { cifra: string; rotulo: string }; partes: { rotulo: string; v: number; cifra: string; color: string }[] };
/** Los colores de una tabla: por clave (un rótulo por color) o en una escala con sus cortes (uno más que colores). */
export type LeyendaCalor = { titulo: string; escala: boolean; colores: string[]; rotulos: string[] };
export type DibujoCalor = { forma: "calor"; columnas: string[]; caja: string | null; /** Título de la columna de casos. */ casos?: string; /** "N = 640" bajo cada columna. */ casosColumnas?: string[]; /** La columna del final es una diferencia, no una nota mejor. */ neutra?: boolean; leyenda?: LeyendaCalor; filas: { rotulo: string; n?: string; cifras: string[]; colores: string[]; textos: string[]; caja: string | null }[] };
export type DibujoCuadrantes = {
  forma: "cuadrantes"; puntos: { rotulo: string; x: number; y: number; cuadrante: string }[]; cx: number; cy: number;
  limX: [number, number]; limY: [number, number]; ejeX: string; ejeY: string; corteX: string; corteY: string; linea: string;
  nombres: Record<string, string>; destacado: string;
};
export type GrupoColor = { rotulo: string; color: string };
export type DibujoBrecha = { forma: "brecha"; grupos: GrupoColor[]; eje: [number, number]; encabezado: string; /** La diferencia entre dos en barras desde el cero. */ barras?: boolean; /** Las cifras de los dos junto a sus barras. */ conCifras?: boolean; lados?: string[]; /** "N = 384" de cada grupo. */ casos?: string[]; /** Solo el más alto y el más bajo, con su nombre. */ extremos?: boolean; filas: { rotulo: string; v: (number | null)[]; cifras: string[]; diferencia: string | null; /** Con las diferencias grandes marcadas: si esta lo es. */ marca?: "grande" | "menor" }[] };
export type DibujoSerie = { forma: "serie"; periodos: string[]; eje: [number, number]; /** El eje de la lámina tal cual, sin ceñirlo a los datos. */ ejeFijo?: boolean; series: (GrupoColor & { v: (number | null)[]; cifras: string[]; diferencia: string | null })[] };
export type DibujoRadar = { forma: "radar"; tabla: boolean; ejes: string[]; lo: number; hi: number; grupos: (GrupoColor & { v: (number | null)[]; cifras: string[] })[] };
export type DibujoGrupos = { forma: "grupos"; series: GrupoColor[]; tope: number; filas: { rotulo: string; v: number[]; cifras: string[]; tenue?: boolean }[] } & EnBarras;
export type DibujoHistograma = { forma: "histograma"; rotulos: string[]; grupos: GrupoColor[]; nota: string; filas: { v: number[]; cifra: string }[] };
export type DibujoTabla = { forma: "tabla"; encabezado: string; columnas: string[]; filas: { rotulo: string; cifras: string[] }[] };
export type DibujoNube = { forma: "nube"; palabras: { rotulo: string; n: number; color: string | null }[]; ranking: { rotulo: string; n: number }[] };
export type DibujoMapa = {
  forma: "mapa"; caja: [number, number]; areas: { d: string; color: string }[]; titulo: string;
  filas: { rotulo: string; v: number; cifra: string; color: string }[]; cifra: { valor: string; rotulo: string; detalle: string } | null;
};
export type DibujoRango = { forma: "rango"; eje: [number, number]; filas: { rotulo: string; lo: number | null; hi: number | null; q1: number | null; q3: number | null; centro: number | null; cifra: string }[] };
type FilaCifras = { rotulo: string; v: (number | null)[]; cifras: string[]; /** Cede su color a las filas con diferencia. */ tenue?: boolean };
/** Las mismas filas en una columna de barras por público. */
export type DibujoPaneles = { forma: "paneles"; columnas: string[]; casos?: string[]; colores?: string[]; /** Una columna por respuesta en cada panel, con el color de la respuesta. */ vertical?: boolean; /** Bajo cada panel: "Top Two Box 40%". */ resumen?: string[]; colorResumen?: string; /** Qué significan la primera y la última respuesta. */ extremos?: string; filasDe?: "preguntas"; filas: (FilaCifras & { color?: string })[] } & EnBarras;
/** Una línea por pregunta entre dos mediciones. */
export type DibujoPendiente = { forma: "pendiente"; mediciones: string[]; color: string; filas: FilaCifras[] };
/** Una columna por medición en un panel por público; la actual lleva su propio color. */
export type DibujoAnios = {
  forma: "anios"; mediciones: string[]; color: string; colorAnterior: string;
  paneles: { rotulo: string; casos: string; v: (number | null)[]; cifras: string[]; actual: boolean[]; gris: string[]; casosMedicion: string[] }[];
};
/** Un punto por pregunta en la fila de cada público, con su mediana. */
export type DibujoPuntos = {
  forma: "puntos"; eje: [number, number]; referencia: number | null; encabezado: string; encabezadoDetalle: string;
  filas: { rotulo: string; color: string; v: number[]; centro: number | null; cifra: string; detalle: string }[];
};
export type DibujoCifra = { forma: "cifra"; valor: string; rotulo: string; detalle: string };
export type DibujoPartes = { forma: "partes"; apiladas: boolean; partes: { titulo: string; dibujo: DibujoMaqueta }[] };
/** `sin_dibujo`: su tipo no tiene dibujo conceptual; `sin_datos`: el motor lo dejaría en blanco; `error`: falló su cálculo. */
export type DibujoAusente = { forma: "sin_dibujo" | "sin_datos" | "error" };
/** Lo que la lámina hace con un gráfico que va solo: en cuántas láminas sale, su pie, su subtítulo propio y si escribe la pregunta. */
/** `inicio`: dónde empieza el gráfico, como parte del ancho útil (0 a 1). `inicioCorto`: dónde, si todos sus rótulos entran en una línea. */
export type EnLaLamina = { inicio?: number; inicioCorto?: number; laminas?: number; base?: string; subtitulo?: string; conPregunta?: boolean };
export type DibujoMaqueta = EnLaLamina & (
  | DibujoEscala | DibujoDivergente | DibujoBarras | DibujoTorta | DibujoCalor | DibujoCuadrantes | DibujoBrecha | DibujoSerie | DibujoRadar
  | DibujoGrupos | DibujoHistograma | DibujoTabla | DibujoNube | DibujoMapa | DibujoRango | DibujoPaneles | DibujoPendiente | DibujoAnios | DibujoPuntos | DibujoCifra | DibujoPartes | DibujoAusente);

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === null || v === undefined ? [] : [v]);
const uno = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const texto = (v: unknown): string => { const x = uno(v); return typeof x === "string" ? x.trim() : typeof x === "number" && Number.isFinite(x) ? String(x) : ""; };
const textoONulo = (v: unknown): string | null => texto(v) || null;
const numero = (v: unknown): number | null => { const x = uno(v); return typeof x === "number" && Number.isFinite(x) ? x : null; };
const textos = (v: unknown): string[] => lista(v).map(texto);
const numeros = (v: unknown): number[] => lista(v).map((x) => Math.max(0, numero(x) ?? 0));
const conHuecos = (v: unknown): (number | null)[] => lista(v).map(numero);
const eje = (v: unknown): [number, number] => { const [a, b] = conHuecos(v); return a !== null && a !== undefined && b !== null && b !== undefined && b > a ? [a, b] : [0, 100]; };
const grupo = (v: unknown): GrupoColor => { const o = obj(v); return { rotulo: texto(o.rotulo), color: texto(o.color) }; };
const conCasos = (r: Obj): { casos?: string[] } => { const casos = textos(r.casos); return casos.some(Boolean) ? { casos } : {}; };
const filaCifras = (f: Obj): FilaCifras => ({ rotulo: texto(f.rotulo), v: conHuecos(f.v), cifras: textos(f.cifras), ...(f.tenue === true ? { tenue: true } : {}) });
const enBarras = (r: Obj): EnBarras => ({ ...(uno(r.dentro) === true ? { dentro: true } : {}), ...(texto(r.aviso) ? { aviso: texto(r.aviso) } : {}) });
const leyendaCalor = (v: unknown): { leyenda?: LeyendaCalor } => {
  const o = obj(v), colores = textos(o.colores);
  return colores.length ? { leyenda: { titulo: texto(o.titulo), escala: uno(o.escala) === true, colores, rotulos: textos(o.rotulos) } } : {};
};
const AUSENTE: DibujoAusente = { forma: "sin_dibujo" };

/** Los dibujos cuyas filas son lo que se dibuja: sin ellas no hay nada que mostrar. */
const conFilas = <T extends DibujoMaqueta>(d: T, n: number): DibujoMaqueta => (n > 0 ? d : { forma: "sin_datos" });

export function normalizarDibujo(raw: unknown): DibujoMaqueta {
  const r = obj(raw), laminas = numero(r.laminas), base = texto(r.base), subtitulo = texto(r.subtitulo), inicio = numero(r.inicio), corto = numero(r.inicio_corto);
  return {
    ...normalizarForma(r), ...(inicio !== null && inicio > 0.1 && inicio < 0.7 ? { inicio, ...(corto !== null && corto > 0.1 && corto < inicio ? { inicioCorto: corto } : {}) } : {}), ...(laminas !== null && laminas > 1 ? { laminas } : {}), ...(base ? { base } : {}), ...(subtitulo ? { subtitulo } : {}),
    ...(uno(r.con_pregunta) === true ? { conPregunta: true } : {}),
  };
}

function normalizarForma(r: Obj): DibujoMaqueta {
  const filas = lista(r.filas).map(obj);
  switch (texto(r.forma)) {
    case "escala":
      return conFilas({
        forma: "escala", caja: textoONulo(r.caja), caja2: textoONulo(r.caja2), ...(uno(r.caja_neutra) === true ? { cajaNeutra: true } : {}), ...(r.parcial === true ? { parcial: true } : {}), ...(texto(r.suma) ? { suma: texto(r.suma) } : {}),
        categorias: lista(r.categorias).map(obj).map((c) => ({ rotulo: texto(c.rotulo), color: texto(c.color), leyenda: c.leyenda !== false })),
        filas: filas.map((f) => ({ id: texto(f.id), grupoId: textoONulo(f.grupo_id), n: numero(f.n), rotulo: texto(f.rotulo), tema: textoONulo(f.tema), total: f.total === true, u: numeros(f.u), cifras: textos(f.cifras), caja: textoONulo(f.caja), caja2: textoONulo(f.caja2), ...(texto(f.suma) ? { suma: texto(f.suma) } : {}) })),
      }, filas.length);
    case "divergente":
      return conFilas({
        forma: "divergente", ordenNeg: numeros(r.orden_neg).map((k) => k - 1), ordenPos: numeros(r.orden_pos).map((k) => k - 1),
        categorias: lista(r.categorias).map(obj).map((c) => ({ rotulo: texto(c.rotulo), color: texto(c.color), lado: texto(c.lado) })),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), u: numeros(f.u), neg: texto(f.neg), pos: texto(f.pos) })),
      }, filas.length);
    case "barras":
      return conFilas({
        forma: "barras", orientacion: texto(r.orientacion) === "columnas" ? "columnas" : "barras", tope: numero(r.tope) || 1, encabezado: textoONulo(r.encabezado), ...(uno(r.punto) === true ? { punto: true } : {}), ...(uno(r.pedida) === true ? { pedida: true } : {}), ...enBarras(r),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), v: Math.max(0, numero(f.v) ?? 0), cifra: texto(f.cifra), color: textoONulo(f.color), destacada: f.destacada === true })),
      }, filas.length);
    case "torta": {
      const partes = lista(r.partes).map(obj).map((p) => ({ rotulo: texto(p.rotulo), v: Math.max(0, numero(p.v) ?? 0), cifra: texto(p.cifra), color: texto(p.color) }));
      const centro = obj(r.centro), cifra = texto(centro.cifra);
      return conFilas({ forma: "torta", hueco: r.hueco === true, ...(cifra ? { centro: { cifra, rotulo: texto(centro.rotulo) } } : {}), partes }, partes.filter((p) => p.v > 0).length);
    }
    case "calor":
      return conFilas({
        forma: "calor", columnas: textos(r.columnas), ...(textos(r.casos_columnas).some(Boolean) ? { casosColumnas: textos(r.casos_columnas) } : {}), ...(uno(r.neutra) === true ? { neutra: true } : {}), caja: textoONulo(r.caja), ...(texto(r.casos) ? { casos: texto(r.casos) } : {}), ...leyendaCalor(r.leyenda),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), ...(texto(f.n) ? { n: texto(f.n) } : {}), cifras: textos(f.cifras), colores: textos(f.colores), textos: textos(f.textos), caja: textoONulo(f.caja) })),
      }, filas.length);
    case "cuadrantes": {
      const puntos = lista(r.puntos).map(obj).flatMap((p) => {
        const x = numero(p.x), y = numero(p.y);
        return x === null || y === null ? [] : [{ rotulo: texto(p.rotulo), x, y, cuadrante: texto(p.cuadrante) }];
      });
      return conFilas({
        forma: "cuadrantes", puntos, cx: numero(r.cx) ?? 0, cy: numero(r.cy) ?? 0, limX: eje(r.lim_x), limY: eje(r.lim_y), ejeX: texto(r.eje_x), ejeY: texto(r.eje_y),
        corteX: texto(r.corte_x), corteY: texto(r.corte_y), linea: texto(r.linea), destacado: texto(r.destacado),
        nombres: Object.fromEntries(Object.entries(obj(r.nombres)).map(([k, v]) => [k, texto(v)])),
      }, puntos.length);
    }
    case "brecha":
      return conFilas({
        forma: "brecha", grupos: lista(r.grupos).map(grupo), eje: eje(r.eje), encabezado: texto(r.encabezado), ...conCasos(r), ...(uno(r.barras) === true ? { barras: true, conCifras: uno(r.con_cifras) === true, lados: textos(r.lados) } : {}), ...(uno(r.extremos) === true ? { extremos: true } : {}),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), v: conHuecos(f.v), cifras: textos(f.cifras), diferencia: textoONulo(f.diferencia), ...(["grande", "menor"].includes(texto(f.marca)) ? { marca: texto(f.marca) as "grande" | "menor" } : {}) })),
      }, filas.length);
    case "serie": {
      const series = lista(r.series).map(obj).map((s) => ({ ...grupo(s), v: conHuecos(s.v), cifras: textos(s.cifras), diferencia: textoONulo(s.diferencia) }));
      return conFilas({ forma: "serie", periodos: textos(r.periodos), eje: eje(r.eje), ...(uno(r.eje_fijo) === true ? { ejeFijo: true } : {}), series }, series.length);
    }
    case "radar": {
      const grupos = lista(r.grupos).map(obj).map((s) => ({ ...grupo(s), v: conHuecos(s.v), cifras: textos(s.cifras) }));
      const ejes = textos(r.ejes);
      return conFilas({ forma: "radar", tabla: r.tabla !== false, ejes, lo: numero(r.lo) ?? 0, hi: numero(r.hi) ?? 1, grupos }, ejes.length >= 3 ? grupos.length : 0);
    }
    case "grupos":
      return conFilas({
        forma: "grupos", series: lista(r.series).map(grupo), tope: numero(r.tope) || 1, ...enBarras(r),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), v: numeros(f.v), cifras: textos(f.cifras), ...(f.tenue === true ? { tenue: true } : {}) })),
      }, filas.length);
    case "histograma":
      return conFilas({
        forma: "histograma", rotulos: textos(r.rotulos), grupos: lista(r.grupos).map(grupo), nota: texto(r.nota),
        filas: filas.map((f) => ({ v: numeros(f.v), cifra: texto(f.cifra) })),
      }, filas.length);
    case "tabla":
      return conFilas({ forma: "tabla", encabezado: texto(r.encabezado), columnas: textos(r.columnas), filas: filas.map((f) => ({ rotulo: texto(f.rotulo), cifras: textos(f.cifras) })) }, filas.length);
    case "nube": {
      const pares = (v: unknown) => lista(v).map(obj).map((p) => ({ rotulo: texto(p.rotulo), n: Math.max(0, numero(p.n) ?? 0), color: textoONulo(p.color) })).filter((p) => p.rotulo && p.n > 0);
      const palabras = pares(r.palabras);
      return conFilas({ forma: "nube", palabras, ranking: pares(r.ranking) }, palabras.length);
    }
    case "mapa": {
      const areas = lista(r.areas).map(obj).map((a) => ({ d: texto(a.d), color: texto(a.color) })).filter((a) => a.d);
      const [w, h] = numeros(r.caja);
      const c = obj(r.cifra);
      return conFilas({
        forma: "mapa", caja: [w || 1000, h || 1000], areas, titulo: texto(r.titulo),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), v: Math.max(0, numero(f.v) ?? 0), cifra: texto(f.cifra), color: texto(f.color) })),
        cifra: texto(c.valor) ? { valor: texto(c.valor), rotulo: texto(c.rotulo), detalle: texto(c.detalle) } : null,
      }, areas.length);
    }
    case "rango":
      return conFilas({
        forma: "rango", eje: eje(r.eje),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), lo: numero(f.lo), hi: numero(f.hi), q1: numero(f.q1), q3: numero(f.q3), centro: numero(f.centro), cifra: texto(f.cifra) })),
      }, filas.length);
    case "paneles":
      return conFilas({ forma: "paneles", columnas: textos(r.columnas), ...conCasos(r), ...(lista(r.colores).length ? { colores: textos(r.colores) } : {}), ...(uno(r.vertical) === true ? { vertical: true } : {}), ...(textos(r.resumen).some(Boolean) ? { resumen: textos(r.resumen), colorResumen: texto(r.color_resumen) } : {}), ...(textoONulo(r.extremos) ? { extremos: texto(r.extremos) } : {}), ...(texto(r.filas_de) === "preguntas" ? { filasDe: "preguntas" as const } : {}), ...enBarras(r), filas: filas.map((f) => ({ ...filaCifras(f), ...(textoONulo(f.color) ? { color: texto(f.color) } : {}) })) }, filas.length);
    case "pendiente":
      return conFilas({ forma: "pendiente", mediciones: textos(r.mediciones), color: texto(r.color), filas: filas.map(filaCifras) }, filas.length);
    case "anios": {
      const paneles = lista(r.paneles).map(obj).map((p) => ({
        rotulo: texto(p.rotulo), casos: texto(p.casos), v: conHuecos(p.v), cifras: textos(p.cifras), actual: lista(p.actual).map((a) => a === true), gris: textos(p.gris), casosMedicion: textos(p.casos_medicion),
      }));
      return conFilas({ forma: "anios", mediciones: textos(r.mediciones), color: texto(r.color), colorAnterior: texto(r.color_anterior), paneles }, paneles.length);
    }
    case "puntos":
      return conFilas({
        forma: "puntos", eje: eje(r.eje), referencia: numero(r.referencia), encabezado: texto(r.encabezado), encabezadoDetalle: texto(r.encabezado_detalle),
        filas: filas.map((f) => ({ rotulo: texto(f.rotulo), color: texto(f.color), v: conHuecos(f.v).filter((v): v is number => v !== null), centro: numero(f.centro), cifra: texto(f.cifra), detalle: texto(f.detalle) })),
      }, filas.length);
    case "cifra":
      return conFilas({ forma: "cifra", valor: texto(r.valor), rotulo: texto(r.rotulo), detalle: texto(r.detalle) }, texto(r.valor) ? 1 : 0);
    case "partes": {
      const partes = lista(r.partes).map(obj).map((p) => ({ titulo: texto(p.titulo), dibujo: normalizarDibujo(p.dibujo) }));
      if (partes.some((p) => p.dibujo.forma === "sin_dibujo" || p.dibujo.forma === "partes")) return AUSENTE;
      return conFilas({ forma: "partes", apiladas: r.apiladas === true, partes }, partes.length);
    }
    case "sin_datos": return { forma: "sin_datos" };
    case "error": return { forma: "error" };
    default: return AUSENTE;
  }
}

export type CifrasMaqueta = Readonly<Record<string, DibujoMaqueta>>;

export function normalizarCifrasMaqueta(raw: unknown): CifrasMaqueta {
  return Object.fromEntries(Object.entries(obj(obj(raw).graficos)).map(([slot, d]) => [slot, normalizarDibujo(d)]));
}

type PedidoMaqueta = { slide: Slide; config?: unknown; scope?: "consolidated"; signal?: AbortSignal };

async function pedir(p: PedidoMaqueta, extra: Record<string, unknown> = {}): Promise<unknown> {
  const res = await apiFetch("/api/graficos/maqueta-cifras", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ slide: p.slide, ...(p.config !== undefined ? { config: p.config } : {}), ...(p.scope ? { scope: p.scope } : {}), ...extra }),
    signal: p.signal,
  });
  return handle<unknown>(res);
}

export const apiGraficosMaquetaCifras = async (p: PedidoMaqueta): Promise<CifrasMaqueta> => normalizarCifrasMaqueta(await pedir(p));

/** Cómo sale una lámina con varios gráficos: el motor la reparte si no caben juntos. */
/** `lista`: los dos gráficos de la lámina salen en una sola lista de respuestas. */
export type ComposicionMaqueta = { laminas: number; base: string; lista?: DibujoMaqueta };

export async function apiGraficosMaquetaComposicion(p: PedidoMaqueta): Promise<ComposicionMaqueta> {
  const r = obj(await pedir(p, { composicion: true }));
  const junta = Object.keys(obj(r.lista)).length ? normalizarDibujo(r.lista) : null;
  return { laminas: Math.max(1, numero(r.laminas) ?? 1), base: texto(r.base), ...(junta?.forma === "paneles" ? { lista: junta } : {}) };
}
