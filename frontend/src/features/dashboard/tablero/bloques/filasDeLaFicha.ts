/**
 * Filas de la Ficha técnica, sin React (contrato E3, 17.2). Las comparten el bloque, la lámina de cierre, la de
 * metodología, la portada y el tablero publicado.
 *
 * - Lo que el motor manda `null` no es fila: la ficha no inventa un dato.
 * - Los dos márgenes llevan nombre propio y nunca se rotulan igual: "Margen de diseño" (el `e` de cada
 *   componente de Cálculo de muestra) y "Margen con la muestra lograda".
 * - `deducido` dice si la pieza viaja sin declarar en la Ficha del estudio (`ficha.deducidos`). Solo el editor
 *   la marca; la vista publicada no.
 * - Con varias bases (`ficha.bases`), las piezas de la base van en una columna por base y las del estudio, una
 *   sola vez.
 */

import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { FichaDelEstudio } from "../modelo/tipos";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-03-02" a "2 de marzo de 2026"; un texto que no es fecha se devuelve igual. */
export function fechaLarga(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const mes = MESES[Number(m[2]) - 1];
  return mes ? `${Number(m[3])} de ${mes} de ${m[1]}` : iso;
}

/** Día, mes (1 a 12) y año de una fecha AAAA-MM-DD válida; `null` si no lo es. */
function partesDeFecha(iso: string | null | undefined): { dia: number; mes: number; anio: number } | null {
  const m = typeof iso === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim()) : null;
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  return d.getUTCFullYear() === anio && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia ? { dia, mes, anio } : null;
}

/**
 * Rango de dos fechas AAAA-MM-DD sin repetir lo que comparten: "3 al 21 de noviembre de 2026",
 * "28 de octubre al 21 de noviembre de 2026", "28 de diciembre de 2026 al 5 de enero de 2027". Con una sola fecha
 * válida, "desde el" o "hasta el"; sin ninguna, `null`.
 */
export function rangoDeFechas(inicio: string | null | undefined, fin: string | null | undefined): string | null {
  const a = partesDeFecha(inicio);
  const b = partesDeFecha(fin);
  const larga = (p: { dia: number; mes: number; anio: number }) => `${p.dia} de ${MESES[p.mes - 1]} de ${p.anio}`;
  if (a && b) {
    if (a.anio === b.anio && a.mes === b.mes && a.dia === b.dia) return larga(a);
    if (a.anio === b.anio && a.mes === b.mes) return `${a.dia} al ${larga(b)}`;
    if (a.anio === b.anio) return `${a.dia} de ${MESES[a.mes - 1]} al ${larga(b)}`;
    return `${larga(a)} al ${larga(b)}`;
  }
  if (a) return `desde el ${larga(a)}`;
  if (b) return `hasta el ${larga(b)}`;
  return null;
}

const TIPOS: Record<string, string> = {
  territorial: "Territorial",
  aulas: "En aulas",
  telefonico: "Telefónico",
  acreditacion: "Multiactor",
};

/** Piezas de la ficha, en el orden en que se leen. */
export const PIEZAS_DE_FICHA = [
  "casos",
  "tipo",
  "campo",
  "universo",
  "n_programado",
  "confianza",
  "margen_diseno",
  "margen_logrado",
  "ponderacion",
  "deff",
  "n_efectivo",
] as const;
export type PiezaDeFicha = (typeof PIEZAS_DE_FICHA)[number];

const ROTULOS: Record<PiezaDeFicha, string> = {
  casos: "Casos",
  tipo: "Tipo de estudio",
  campo: "Trabajo de campo",
  universo: "Universo",
  n_programado: "Encuestas programadas",
  confianza: "Nivel de confianza",
  margen_diseno: "Margen de diseño",
  margen_logrado: "Margen con la muestra lograda",
  ponderacion: "Ponderación",
  deff: "Efecto de diseño de los pesos",
  n_efectivo: "Muestra efectiva",
};

/** Piezas que dependen de la base (casos, fechas y pesos de cada una); las demás son del estudio. */
export const PIEZAS_POR_BASE: ReadonlySet<PiezaDeFicha> = new Set<PiezaDeFicha>(["casos", "campo", "margen_logrado", "ponderacion", "deff", "n_efectivo"]);

/** De dónde sale un dato deducido, para quien arma el tablero. */
const ORIGEN_DEDUCIDO: Partial<Record<PiezaDeFicha, string>> = {
  tipo: "Deducido de los módulos del proyecto (Monitoreo, Material de campo o Cálculo de muestra).",
  campo: "Deducido de la primera y la última fecha de la base.",
  universo: "Deducido del marco muestral de Cálculo de muestra.",
  n_programado: "Deducido de Hojas de ruta o de Cálculo de muestra.",
  confianza: "Deducido de Cálculo de muestra o de Hojas de ruta.",
  margen_diseno: "Deducido de Cálculo de muestra.",
};

/** Texto de la marca "deducido": de dónde sale el dato y dónde se confirma. */
export function origenDeducido(pieza: PiezaDeFicha): string {
  return `${ORIGEN_DEDUCIDO[pieza] ?? "Deducido de otros módulos del proyecto."} Confírmalo en la Ficha del estudio.`;
}

/** Porcentaje de la casa sin un ".0" de relleno: 0.05 da "5 %", 0.025 da "2.5 %", 0.0274 da "2.7 %". */
export function porcentajeDeFicha(proporcion: number): string {
  return formatoPorcentaje(proporcion, 1).replace(/\.0(?=\s)/, "");
}

/** Un margen, siempre con un decimal: 0.0274 da "±2.7 puntos porcentuales"; el de una media, "±2.7 % de la media". */
export function margenDeFicha(proporcion: number, media = false): string {
  const cifra = formatoPorcentaje(proporcion, 1);
  return media ? `±${cifra} de la media` : `±${cifra.replace(/\s%$/, "")} puntos porcentuales`;
}

function textoDeCampo(c: NonNullable<FichaDelEstudio["campo"]>): string | null {
  if (c.inicio && c.fin) return `Del ${fechaLarga(c.inicio)} al ${fechaLarga(c.fin)}`;
  if (c.inicio) return `Desde el ${fechaLarga(c.inicio)}`;
  if (c.fin) return `Hasta el ${fechaLarga(c.fin)}`;
  return null;
}

const pondAplicada = (f: FichaDelEstudio) => f.ponderado && f.ponderacion.estado === "aplicada";

/** Una línea del valor: la cifra o el texto y, si hace falta, a qué se refiere (el componente del diseño). */
export type LineaDeFicha = { valor: string; detalle: string | null };

const linea = (valor: string, detalle: string | null = null): LineaDeFicha => ({ valor, detalle });

/** La línea en una sola cadena: "2.5 % (Muestra con representatividad a nivel universidad)". */
export function textoDeLinea(l: LineaDeFicha): string {
  return l.detalle ? `${l.valor} (${l.detalle})` : l.valor;
}

/** Líneas del valor de una pieza; ninguna si el motor no la publica. */
export function valorDePieza(f: FichaDelEstudio, pieza: PiezaDeFicha): LineaDeFicha[] {
  return textosDePieza(f, pieza).map((x) => (typeof x === "string" ? linea(x) : x));
}

function textosDePieza(f: FichaDelEstudio, pieza: PiezaDeFicha): (string | LineaDeFicha)[] {
  switch (pieza) {
    case "casos":
      return f.casos !== null ? [formatoCasos(f.casos)] : [];
    case "tipo":
      return f.tipo ? [TIPOS[f.tipo] ?? f.tipo] : [];
    case "campo": {
      const t = f.campo ? textoDeCampo(f.campo) : null;
      return t ? [t] : [];
    }
    case "universo":
      if (!f.universo?.etiqueta) return [];
      return [f.universo.poblacion !== null ? `${f.universo.etiqueta} (${formatoEntero(f.universo.poblacion)})` : f.universo.etiqueta];
    case "n_programado":
      return f.n_programado !== null && f.n_programado > 0 ? [formatoEntero(f.n_programado)] : [];
    case "confianza":
      return f.confianza !== null ? [porcentajeDeFicha(f.confianza)] : [];
    case "margen_diseno": {
      const ms = f.margen_diseno ?? [];
      // Con un solo componente basta el valor; con varios, cada uno con su nombre.
      if (ms.length === 1) return [margenDeFicha(ms[0].valor, ms[0].media)];
      return ms.map((m) => linea(margenDeFicha(m.valor, m.media), m.componente));
    }
    case "margen_logrado":
      return f.margen_logrado !== null ? [margenDeFicha(f.margen_logrado)] : [];
    case "ponderacion":
      return [pondAplicada(f) ? "Ponderada" : "Sin ponderar"];
    case "deff":
      return pondAplicada(f) && f.ponderacion.deff !== null ? [formatoDecimal(f.ponderacion.deff, 2)] : [];
    case "n_efectivo":
      return pondAplicada(f) && f.ponderacion.n_efectivo !== null ? [formatoEntero(Math.round(f.ponderacion.n_efectivo))] : [];
  }
}

export type FilaDeFicha = {
  /** `base` solo en la ficha de una base cuyo nombre se puede mostrar. */
  pieza: PiezaDeFicha | "base";
  rotulo: string;
  lineas: LineaDeFicha[];
  deducido: boolean;
};

const esDeducido = (f: FichaDelEstudio, pieza: PiezaDeFicha) => f.deducidos.includes(pieza);

/** Filas de una ficha de una sola base, con su marca de deducido. El nombre técnico de la base no se muestra. */
export function filasDetalladas(f: FichaDelEstudio): FilaDeFicha[] {
  const filas: FilaDeFicha[] = [];
  if (/\s/.test(f.base) && !/_/.test(f.base)) filas.push({ pieza: "base", rotulo: "Base", lineas: [linea(f.base)], deducido: false });
  for (const pieza of PIEZAS_DE_FICHA) {
    const lineas = valorDePieza(f, pieza);
    if (lineas.length) filas.push({ pieza, rotulo: ROTULOS[pieza], lineas, deducido: esDeducido(f, pieza) });
  }
  return filas;
}

/** Filas de la ficha como rótulo y valor en una línea (portada y quien no necesita las marcas). */
export function filasDeLaFicha(f: FichaDelEstudio): [string, string][] {
  return filasDetalladas(f).map((r) => [r.rotulo, r.lineas.map(textoDeLinea).join(", ")]);
}

export type CeldaDeFicha = { lineas: LineaDeFicha[]; deducido: boolean };
export type FilaPorBase =
  | { alcance: "estudio"; pieza: PiezaDeFicha; rotulo: string; celda: CeldaDeFicha }
  | { alcance: "base"; pieza: PiezaDeFicha; rotulo: string; celdas: CeldaDeFicha[] };
export type FichaPorBase = { bases: { clave: string; rotulo: string }[]; filas: FilaPorBase[] };

function rotuloDeBase(b: FichaDelEstudio, i: number): string {
  const r = b.rotulo_base?.trim();
  if (r) return r;
  return /\s/.test(b.base) && !/_/.test(b.base) ? b.base : `Base ${i + 1}`;
}

/** Hasta cuántas bases la ficha va en una columna por base; con más, cada dato de base va en líneas (`filasConBasesEnLineas`). */
export const BASES_EN_COLUMNAS = 3;

/** Campo de varias bases como un solo periodo: de la primera fecha de inicio a la última de fin. */
function campoDeLasBases(bases: readonly FichaDelEstudio[]): FichaDelEstudio["campo"] {
  const inicios = bases.map((b) => b.campo?.inicio ?? null).filter((x): x is string => partesDeFecha(x) !== null).sort();
  const fines = bases.map((b) => b.campo?.fin ?? null).filter((x): x is string => partesDeFecha(x) !== null).sort();
  if (!inicios.length && !fines.length) return null;
  return { inicio: inicios[0] ?? null, fin: fines[fines.length - 1] ?? null };
}

/**
 * Ficha de muchas bases (más de `BASES_EN_COLUMNAS`) en dos columnas, dato y valor: una tabla de nueve columnas no
 * entra en la caja de la ficha (el cierre de un recorrido multiactor de nueve públicos). Lo del estudio va una vez;
 * cada dato de base va en una línea por base con su nombre ("836 (Docentes)"), o en una sola si todas dicen lo mismo
 * ("Sin ponderar"), salvo los casos, que nunca se juntan. Los casos abren con el total del estudio y el trabajo de campo es un solo periodo, del primer
 * inicio al último fin. `null` si la ficha no trae más de `BASES_EN_COLUMNAS` bases.
 */
export function filasConBasesEnLineas(f: FichaDelEstudio): FilaDeFicha[] | null {
  const bases = f.bases ?? [];
  if (bases.length <= BASES_EN_COLUMNAS) return null;
  const filas: FilaDeFicha[] = [];
  for (const pieza of PIEZAS_DE_FICHA) {
    const rotulo = ROTULOS[pieza];
    if (!PIEZAS_POR_BASE.has(pieza)) {
      const lineas = valorDePieza(f, pieza);
      if (lineas.length) filas.push({ pieza, rotulo, lineas, deducido: esDeducido(f, pieza) });
      continue;
    }
    const deducido = bases.some((b) => esDeducido(b, pieza));
    if (pieza === "campo") {
      const lineas = valorDePieza({ ...f, campo: campoDeLasBases(bases) }, "campo");
      if (lineas.length) filas.push({ pieza, rotulo, lineas, deducido });
      continue;
    }
    const porBase = bases.map((b, i) => ({ rotulo: rotuloDeBase(b, i), lineas: valorDePieza(b, pieza) })).filter((x) => x.lineas.length);
    if (!porBase.length) continue;
    const textos = porBase.map((x) => x.lineas.map(textoDeLinea).join(", "));
    if (pieza !== "casos" && porBase.length === bases.length && textos.every((t) => t === textos[0])) {
      filas.push({ pieza, rotulo, lineas: porBase[0].lineas, deducido });
      continue;
    }
    const lineas: LineaDeFicha[] = [];
    if (pieza === "casos") {
      const cuentas = bases.map((b) => b.casos);
      if (cuentas.every((n): n is number => n !== null)) lineas.push(linea(formatoCasos(cuentas.reduce((a, n) => a + n, 0))));
      for (const [i, b] of bases.entries()) if (b.casos !== null) lineas.push(linea(formatoEntero(b.casos), rotuloDeBase(b, i)));
    } else {
      for (const x of porBase) for (const l of x.lineas) lineas.push(linea(l.valor, l.detalle ? `${x.rotulo}, ${l.detalle}` : x.rotulo));
    }
    filas.push({ pieza, rotulo, lineas, deducido });
  }
  return filas;
}

/**
 * Ficha con una columna por base, cuando el motor manda de dos a `BASES_EN_COLUMNAS` (`ficha.bases`); `null` con una sola o con más. Las
 * piezas del estudio salen de la ficha de arriba, una vez; las de la base, de la ficha de cada base. Una fila
 * sin ningún valor no se dibuja.
 */
export function fichaPorBase(f: FichaDelEstudio): FichaPorBase | null {
  const bases = f.bases ?? [];
  if (bases.length < 2 || bases.length > BASES_EN_COLUMNAS) return null;
  const filas: FilaPorBase[] = [];
  for (const pieza of PIEZAS_DE_FICHA) {
    const rotulo = ROTULOS[pieza];
    if (PIEZAS_POR_BASE.has(pieza)) {
      const celdas = bases.map((b) => ({ lineas: valorDePieza(b, pieza), deducido: esDeducido(b, pieza) }));
      if (celdas.some((c) => c.lineas.length)) filas.push({ alcance: "base", pieza, rotulo, celdas });
    } else {
      const lineas = valorDePieza(f, pieza);
      if (lineas.length) filas.push({ alcance: "estudio", pieza, rotulo, celda: { lineas, deducido: esDeducido(f, pieza) } });
    }
  }
  return { bases: bases.map((b, i) => ({ clave: b.base_datos ?? b.base ?? String(i), rotulo: rotuloDeBase(b, i) })), filas };
}
