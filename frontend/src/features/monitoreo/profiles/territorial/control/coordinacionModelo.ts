import type { AsignacionPlanificada } from "../../../../../api/monitoreoAsignacionPlanificada";
import { fmt, pctEntero } from "../rotulos";

/**
 * El control de encuestadores con el registro del coordinador (2h, Gonzalo
 * 2026-10-31: «el control de los encuestadores o aplicadores debe ser de
 * Monitoreo»). Lo declarado por coordinación va AL LADO de Kobo validado, con
 * su diferencia: el avance oficial sigue siendo Kobo y nunca se suman.
 */

export type ControlDeCodigo = {
  declaradas: string;
  /** UMP del código donde coordinación y Kobo no coinciden. */
  noCuadran: number;
  rendimiento: string;
  supervision: string;
  tituloRendimiento: string;
};

export type ControlDeCoordinacion = {
  porCodigo: Map<string, ControlDeCodigo>;
  /** Una línea para la cabecera; `null` si nadie declaró nada. */
  resumen: string | null;
  hayAlerta: boolean;
};

export function controlDeCoordinacion(asig: AsignacionPlanificada | null): ControlDeCoordinacion | null {
  if (!asig || asig.estado !== "comparable" || !asig.resumen.conRegistroCoordinacion) return null;
  const porCodigo = new Map<string, ControlDeCodigo>();
  for (const e of asig.porEncuestador) {
    const sup = e.supervisionAprobadas == null && e.supervisionNoAprobadas == null
      ? "—"
      : `${fmt(e.supervisionAprobadas ?? 0)} / ${fmt(e.supervisionNoAprobadas ?? 0)}`;
    porCodigo.set(e.codigo.toUpperCase(), {
      declaradas: e.efectivasCoordinacion == null ? "—" : fmt(e.efectivasCoordinacion),
      noCuadran: e.umpQueNoCuadran,
      rendimiento: e.intentosDeclarados ? pctEntero(e.efectivasKoboConIntentos, e.intentosDeclarados) : "—",
      supervision: sup,
      tituloRendimiento: e.intentosDeclarados == null
        ? "Sin intentos declarados por coordinación"
        : `${fmt(e.efectivasKoboConIntentos)} efectivas en la plataforma sobre ${fmt(e.intentosDeclarados)} intentos declarados, en las UMP con intentos declarados`,
    });
  }
  const r = asig.resumen;
  const partes = [
    `Coordinación declara ${fmt(r.conRegistroCoordinacion)} UMP`,
    r.coordinacionDistinta ? `${fmt(r.coordinacionDistinta)} no cuadran con la plataforma` : "todas cuadran con la plataforma",
  ];
  if (r.supervisionAprobadas != null || r.supervisionNoAprobadas != null) {
    partes.push(`supervisión ${fmt(r.supervisionAprobadas ?? 0)} aprobadas y ${fmt(r.supervisionNoAprobadas ?? 0)} no aprobadas`);
  }
  return {
    porCodigo,
    resumen: `${partes.join(", ")}. El avance oficial es la plataforma validada; lo declarado no se suma.`,
    hayAlerta: r.coordinacionDistinta > 0,
  };
}

export type FilaDeRegion = {
  region: string;
  ump: string;
  kobo: string;
  declaradas: string;
  noCuadran: number;
  rendimiento: string;
  tituloRendimiento: string;
  supervision: string;
};

/**
 * 2h · El Reporte por región: las mismas cifras del control por encuestador,
 * agrupadas con la llave de las pestañas del registro del coordinador. Con una
 * sola región no se pinta: repetiría la línea de resumen.
 */
export function reportePorRegion(asig: AsignacionPlanificada | null): FilaDeRegion[] {
  if (!asig || asig.estado !== "comparable" || !asig.resumen.conRegistroCoordinacion) return [];
  if (asig.porRegion.length < 2) return [];
  return asig.porRegion.map((r) => ({
    region: r.region,
    ump: fmt(r.ump),
    kobo: fmt(r.efectivasKobo),
    declaradas: r.efectivasCoordinacion == null ? "—" : fmt(r.efectivasCoordinacion),
    noCuadran: r.umpQueNoCuadran,
    rendimiento: r.intentosDeclarados ? pctEntero(r.efectivasKoboConIntentos, r.intentosDeclarados) : "—",
    tituloRendimiento: r.intentosDeclarados == null
      ? "Sin intentos declarados por coordinación"
      : `${fmt(r.efectivasKoboConIntentos)} efectivas en la plataforma sobre ${fmt(r.intentosDeclarados)} intentos declarados, en las UMP con intentos declarados`,
    supervision: r.supervisionAprobadas == null && r.supervisionNoAprobadas == null
      ? "—"
      : `${fmt(r.supervisionAprobadas ?? 0)} / ${fmt(r.supervisionNoAprobadas ?? 0)}`,
  }));
}

/** `cuenta`: suma "Total de intentos". La manzana no elegible (99) se anota aparte (Gonzalo, 2026-12-11). */
export type ColumnaDeResultado = { codigo: string; rotulo: string; esEfectiva: boolean; cuenta: boolean };
export type FilaDeResultados = { clave: string; nombre: string; valores: Array<number | null>; total: number };
export type DesgloseDelRegistro = { columnas: ColumnaDeResultado[]; filas: FilaDeResultados[]; total: FilaDeResultados };

/**
 * Resultados de las visitas según el registro del coordinador: cuántas
 * viviendas declaró campo por código (desocupada, rechazo, nadie en casa…) por
 * encuestador. Son los mismos números que suman "Total de intentos" en el
 * Excel; la manzana no elegible se anota pero no es un intento. Solo las columnas con algún conteo, en el orden del catálogo; `null`
 * si nadie transcribió conteos.
 */
export function desgloseDelRegistro(asig: AsignacionPlanificada | null): DesgloseDelRegistro | null {
  if (!asig || asig.estado !== "comparable") return null;
  const conConteos = asig.porEncuestador.filter((e) => Object.keys(e.conteos).length > 0);
  if (!conConteos.length) return null;
  const usados = new Set(conConteos.flatMap((e) => Object.keys(e.conteos)));
  const delCatalogo = asig.codigos.filter((k) => usados.has(k.codigo));
  const sinRotulo = [...usados].filter((c) => !delCatalogo.some((k) => k.codigo === c)).sort((a, b) => Number(a) - Number(b));
  const todas: ColumnaDeResultado[] = [
    ...delCatalogo.map((k) => ({
      codigo: k.codigo,
      rotulo: k.rotulo || `Código ${k.codigo}`,
      esEfectiva: k.grupo === "efectiva",
      cuenta: k.grupo !== "manzana",
    })),
    ...sinRotulo.map((codigo) => ({ codigo, rotulo: `Código ${codigo}`, esEfectiva: false, cuenta: codigo !== "99" })),
  ];
  // Las que suman intentos primero; lo que se anota aparte va después del total.
  const columnas = [...todas.filter((c) => c.cuenta), ...todas.filter((c) => !c.cuenta)];
  const fila = (clave: string, nombre: string, conteos: Record<string, number> | null): FilaDeResultados => {
    const valores = columnas.map((c) => (conteos ? conteos[c.codigo] ?? null : null));
    return { clave, nombre, valores, total: valores.reduce<number>((s, v, i) => s + (columnas[i].cuenta ? v ?? 0 : 0), 0) };
  };
  const filas = conConteos.map((e) => fila(e.codigo, e.nombre ? `${e.nombre} (${e.codigo})` : e.codigo, e.conteos));
  const sumas = columnas.map((_, i) => filas.reduce<number>((s, f) => s + (f.valores[i] ?? 0), 0));
  return {
    columnas,
    filas,
    total: { clave: "total", nombre: "Total", valores: sumas, total: sumas.reduce((s, v, i) => s + (columnas[i].cuenta ? v : 0), 0) },
  };
}
