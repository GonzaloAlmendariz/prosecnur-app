import type { MonitoreoTerritorialDashboard, TerritorialResponseAuditRow } from "../../../../../api/client";
import { pctConEspacio } from "../../../core/formatoComun";
import { territorialDurationOperationalStatusFromSeconds } from "../../../territorialDuration";
import { CORTES_POR_DEFECTO, type CortesDeDuracion } from "./senalesModel";
import { diaYMes, fmt, nombreDeDistrito, numeroDeUmp, rotuloDeAplicador } from "../rotulos";
import { envioEnLima } from "./horaDeEnvio";

/**
 * Control › Señales › Duración (territorial.md §3.7). Sale de `response_audit` del corte de Validación, con la
 * misma base que la subvista GPS (`senalesModel.ts`): cuenta la fila efectiva y válida del motor
 * (`advance_valid & source_effective`; nulo cuenta). Dentro de esa base, "con duración" es la fila con segundos
 * mayores que cero, y cada una cae en un solo estado por los cortes del motor (`territorialDuration.ts`): muy
 * corta bajo 2 min, corta de 2 a 5 min y normal desde 5 min. Los casos cortos, el ritmo por día y la tabla por
 * encuestador se cuentan sobre esas mismas filas, así que sus totales cuadran con las tres tarjetas.
 */

export type EstadoDeDuracion = "normal" | "corta" | "muy-corta";

export type CategoriaDeDuracion = {
  clave: EstadoDeDuracion;
  rotulo: string;
  regla: string;
  casos: number;
  /** Proporción sobre las que tienen duración, 0 a 1. */
  proporcion: number;
  /** "52.6 %"; "—" sin base. */
  porcentaje: string;
  /** "421 (52.6 %)" */
  texto: string;
};

export type DiaDeDuracion = { fecha: string; rotulo: string; total: number; normal: number; corta: number; muyCorta: number; detalle: string };

export type CasoCorto = {
  clave: string;
  etiqueta: string;
  dia: string;
  hora: string;
  distrito: string;
  ump: string;
  aplicador: string;
  segundos: number;
  duracion: string;
  estado: Exclude<EstadoDeDuracion, "normal">;
  rotuloDeEstado: string;
  gps: string;
};

export type FilaDeEncuestador = {
  clave: string;
  aplicador: string;
  conDuracion: number;
  normal: number;
  corta: number;
  muyCorta: number;
  /** Mediana en minutos sobre sus formularios con duración. */
  mediana: number | null;
  ultimo: string;
  /** La misma fecha como la trae el motor, para su forma completa. */
  ultimoIso?: string;
};

export type ModeloDuracion = {
  disponible: boolean;
  /** Filas que cuentan (la base de Señales). */
  base: number;
  conDuracion: number;
  /** Cuentan pero no traen duración. */
  sinDuracion: number;
  /** Más del máximo del estudio (formulario abierto): fuera de estados, casos y medianas. */
  apartadas: number;
  /** Los cortes del estudio con que se clasificó. */
  cortes: CortesDeDuracion;
  /** Filas del corte que no cuentan: fuera de la base. */
  fuera: number;
  /** Mediana en minutos. */
  mediana: number | null;
  categorias: CategoriaDeDuracion[];
  dias: DiaDeDuracion[];
  /** Con duración pero sin fecha de envío legible: fuera del ritmo por día. */
  sinFecha: number;
  /** Primer y último día con envíos y cuántos días los tuvieron. */
  ventana: { desde: string; hasta: string; dias: number } | null;
  casos: CasoCorto[];
  encuestadores: FilaDeEncuestador[];
  /** De dónde sale la duración según el motor: su columna, inicio y fin, o ninguna. */
  fuente: FuenteDeDuracion;
};

export type FuenteDeDuracion = { tipo: "columna" | "inicio-fin" | "ninguna" | "desconocida"; columnas: string[] };

/**
 * La fuente que el motor declara en cada fila (`duration_source_type` y `duration_source`, la misma para todo el
 * corte): `duration_field` con el nombre de la columna, `start_end` con "inicio -> fin", `missing` sin ninguna.
 */
export function fuenteDeDuracion(filas: ReadonlyArray<Pick<TerritorialResponseAuditRow, "duration_source" | "duration_source_type">>): FuenteDeDuracion {
  const fila = filas.find((item) => String(item.duration_source_type ?? "").trim());
  const tipo = String(fila?.duration_source_type ?? "").trim();
  const columnas = String(fila?.duration_source ?? "").split("->").map((parte) => parte.trim()).filter(Boolean);
  if (tipo === "duration_field") return { tipo: "columna", columnas };
  if (tipo === "start_end") return { tipo: "inicio-fin", columnas };
  if (tipo === "missing") return { tipo: "ninguna", columnas: [] };
  return { tipo: "desconocida", columnas: [] };
}

const ROTULO: Record<EstadoDeDuracion, string> = { normal: "Normal", corta: "Corta", "muy-corta": "Muy corta" };

function minutos(segundos: number): string {
  return fmt(segundos / 60);
}

/** La regla de cada estado con los cortes del estudio (checklist-calidad-duracion-2026-11-19). */
function reglaDe(cortes: CortesDeDuracion): Record<EstadoDeDuracion, string> {
  return {
    normal: `${minutos(cortes.umbral)} min o más`,
    corta: `${minutos(cortes.muyCorta)} a ${minutos(cortes.umbral)} min`,
    "muy-corta": `Menos de ${minutos(cortes.muyCorta)} min`,
  };
}

export const ROTULO_DE_GPS: Record<string, string> = {
  geo_ok: "En su manzana",
  geo_cerca: "Hasta 150 m",
  geo_revision: "150 a 300 m",
  geo_no_defendible: "Más de 300 m",
  geo_impreciso: "GPS impreciso",
  geo_sin_cruce: "GPS sin cruce",
};

/** La misma base que Señales › GPS: la fila efectiva y válida del motor; un nulo cuenta. */
export function cuentaEnDuracion(fila: Pick<TerritorialResponseAuditRow, "advance_valid" | "source_effective">): boolean {
  return fila.advance_valid !== false && fila.source_effective !== false;
}

export function segundosDe(fila: Pick<TerritorialResponseAuditRow, "duration_seconds">): number | null {
  const valor = Number(fila.duration_seconds);
  // Como el motor (`is.finite`): un 0 o una duración negativa (fin antes del inicio) es un valor y cuenta como muy
  // corta, igual que en Resumen y la Bandeja; solo falta cuando no viene.
  return fila.duration_seconds != null && Number.isFinite(valor) ? valor : null;
}

export function estadoDe(segundos: number, cortes?: CortesDeDuracion): EstadoDeDuracion {
  if (segundos < 0) return "muy-corta";
  if (cortes) return segundos < cortes.muyCorta ? "muy-corta" : segundos < cortes.umbral ? "corta" : "normal";
  const estado = territorialDurationOperationalStatusFromSeconds(segundos);
  return estado === "muy_corto" ? "muy-corta" : estado === "corto" ? "corta" : "normal";
}

/** "2 cortas y 1 muy corta"; vacío si todas son normales. */
export function detalleDeCortas(corta: number, muyCorta: number): string {
  const partes = [
    corta ? `${fmt(corta)} ${corta === 1 ? "corta" : "cortas"}` : "",
    muyCorta ? `${fmt(muyCorta)} ${muyCorta === 1 ? "muy corta" : "muy cortas"}` : "",
  ].filter(Boolean);
  return partes.join(" y ");
}

/** "12:05 min" bajo una hora; desde una hora, "1 h 15 min". */
export function textoDeDuracion(segundos: number): string {
  const total = Math.round(segundos);
  if (total >= 3600) {
    const enMinutos = Math.round(total / 60);
    const horas = Math.floor(enMinutos / 60);
    const resto = enMinutos % 60;
    return resto ? `${horas} h ${resto} min` : `${horas} h`;
  }
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} min`;
}

function mediana(valores: number[]): number | null {
  if (!valores.length) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

function codigoDe(fila: TerritorialResponseAuditRow): string {
  return String(fila.pulso_code_normalized || fila.pulso_code || fila.pulso_code_raw || "").trim().toUpperCase();
}

/** "P597, Vargas Quispe" con el rótulo común del modo; sin dato, "Sin código de encuestador". */
function aplicadorDe(fila: TerritorialResponseAuditRow): string {
  const mostrado = String(fila.responsible_display ?? "").trim();
  if (mostrado) return rotuloDeAplicador(mostrado);
  const codigo = codigoDe(fila);
  const nombre = String(fila.enumerator_assigned ?? "").trim();
  if (codigo && nombre) return `${codigo}, ${nombre}`;
  return codigo || nombre || "Sin código de encuestador";
}

type Medida = { fila: TerritorialResponseAuditRow; segundos: number; estado: EstadoDeDuracion; fecha: string; hora: string };

export function construirDuracion(
  reports: MonitoreoTerritorialDashboard | null | undefined,
  cortes: CortesDeDuracion = CORTES_POR_DEFECTO,
): ModeloDuracion {
  const REGLA = reglaDe(cortes);
  const filas = Array.isArray(reports?.response_audit) ? reports.response_audit : [];
  const base = filas.filter(cuentaEnDuracion);
  const todas: Medida[] = base.flatMap((fila) => {
    const segundos = segundosDe(fila);
    if (segundos == null) return [];
    const envio = envioEnLima(fila);
    return [{ fila, segundos, estado: estadoDe(segundos, cortes), fecha: envio.fechaIso, hora: envio.hora }];
  });
  // Las apartadas (formulario abierto, más del máximo del estudio) no se juzgan ni entran en estados ni medianas.
  const medidas = todas.filter((medida) => medida.segundos <= cortes.apartar);
  const apartadas = todas.length - medidas.length;
  const conDuracion = medidas.length;

  const categorias: CategoriaDeDuracion[] = (["normal", "corta", "muy-corta"] as const).map((clave) => {
    const casos = medidas.filter((medida) => medida.estado === clave).length;
    const proporcion = conDuracion ? casos / conDuracion : 0;
    const porcentaje = conDuracion ? pctConEspacio(proporcion * 100) : "—";
    return {
      clave,
      rotulo: ROTULO[clave],
      regla: REGLA[clave],
      casos,
      proporcion,
      porcentaje,
      texto: conDuracion ? `${fmt(casos)} (${porcentaje})` : fmt(casos),
    };
  });

  const porDia = new Map<string, DiaDeDuracion>();
  let sinFecha = 0;
  for (const medida of medidas) {
    if (!medida.fecha) {
      sinFecha += 1;
      continue;
    }
    const dia = porDia.get(medida.fecha) ?? { fecha: medida.fecha, rotulo: diaYMes(medida.fecha), total: 0, normal: 0, corta: 0, muyCorta: 0, detalle: "" };
    dia.total += 1;
    if (medida.estado === "muy-corta") dia.muyCorta += 1;
    else if (medida.estado === "corta") dia.corta += 1;
    else dia.normal += 1;
    porDia.set(medida.fecha, dia);
  }
  const dias = [...porDia.values()]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((dia) => ({ ...dia, detalle: detalleDeCortas(dia.corta, dia.muyCorta) }));

  const casos: CasoCorto[] = medidas
    .filter((medida): medida is Medida & { estado: Exclude<EstadoDeDuracion, "normal"> } => medida.estado !== "normal")
    .sort((a, b) => (a.estado === b.estado ? 0 : a.estado === "muy-corta" ? -1 : 1) || a.segundos - b.segundos)
    .map(({ fila, segundos, estado, fecha, hora }) => {
      const responseId = String(fila.response_id ?? "").trim();
      return {
        clave: responseId || `fila-${fila.row_index}`,
        etiqueta: responseId ? responseId.slice(0, 8) : `Fila ${fmt(fila.row_index)}`,
        dia: diaYMes(fecha),
        hora,
        distrito: nombreDeDistrito(fila.distrito || fila.advance_block_distrito),
        ump: numeroDeUmp(fila.advance_block_ump || fila.declared_ump_normalized),
        aplicador: aplicadorDe(fila),
        segundos,
        duracion: textoDeDuracion(segundos),
        estado,
        rotuloDeEstado: ROTULO[estado],
        gps: ROTULO_DE_GPS[String(fila.geo_estado)] ?? "Sin GPS",
      };
    });

  const porEncuestador = new Map<string, { aplicador: string; medidas: Medida[] }>();
  for (const medida of medidas) {
    const aplicador = aplicadorDe(medida.fila);
    const clave = codigoDe(medida.fila) || aplicador;
    const grupo = porEncuestador.get(clave) ?? { aplicador, medidas: [] };
    grupo.medidas.push(medida);
    porEncuestador.set(clave, grupo);
  }
  const encuestadores: FilaDeEncuestador[] = [...porEncuestador].map(([clave, grupo]) => {
    const corta = grupo.medidas.filter((medida) => medida.estado === "corta").length;
    const muyCorta = grupo.medidas.filter((medida) => medida.estado === "muy-corta").length;
    const ultimaFecha = grupo.medidas.map((medida) => medida.fecha).filter(Boolean).sort().at(-1) ?? "";
    const centro = mediana(grupo.medidas.map((medida) => medida.segundos));
    return {
      clave,
      aplicador: grupo.aplicador,
      conDuracion: grupo.medidas.length,
      normal: grupo.medidas.length - corta - muyCorta,
      corta,
      muyCorta,
      mediana: centro == null ? null : centro / 60,
      ultimo: diaYMes(ultimaFecha),
      ultimoIso: ultimaFecha,
    };
  }).sort((a, b) => (b.corta + b.muyCorta) - (a.corta + a.muyCorta)
    || b.muyCorta - a.muyCorta
    || b.conDuracion - a.conDuracion
    || a.aplicador.localeCompare(b.aplicador, "es"));

  const centro = mediana(medidas.map((medida) => medida.segundos));
  return {
    disponible: filas.length > 0,
    base: base.length,
    conDuracion,
    apartadas,
    cortes,
    sinDuracion: base.length - conDuracion - apartadas,
    fuera: filas.length - base.length,
    mediana: centro == null ? null : centro / 60,
    categorias,
    dias,
    sinFecha,
    ventana: dias.length ? { desde: dias[0].rotulo, hasta: dias[dias.length - 1].rotulo, dias: dias.length } : null,
    casos,
    encuestadores,
    fuente: fuenteDeDuracion(filas),
  };
}
