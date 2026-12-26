import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { fmt, numeroDeUmp, pctEntero } from "../rotulos";
import { construirFaltante, porUrgencia, type EstadoDeUmp, type FilaDeUmp } from "./faltanteModel";
import {
  ROTULO_DE_DISCREPANCIA,
  accionesDeUmp,
  avisoDeOtroEncuestador,
  avisosGenerales,
  manzanaEnUsoDelCorte,
  resumenDeManzanaEnUso,
  rotuloDeOrigen,
  textoDeConsulta,
  textoDeDecision,
  textoDeLlegaron,
  tonoDeOrigen,
  type AccionDeManzana,
  type TonoDeOrigen,
} from "./manzanaEnUsoModelo";

/**
 * Avance › UMP (territorial.md §3.16) y el lateral de Avance › Mapa (§3.15).
 *
 * Las filas salen de las mismas que Faltante por UMP (`construirFaltante`), así
 * que «cuentan», la cuota y el estado de una UMP son idénticos en las tres
 * pestañas. Se agregan las observaciones del avance por manzana y, si el
 * proyecto declara el parte de ocurrencias, lo efectivo frente a lo intentado.
 */

export type ParteDeUmp = { efectivas: number; intentos: number; tasa: string };

export type FilaDeUmpAvance = {
  ump: string;
  distrito: string;
  manzana: string;
  tipo: "Titular" | "Reemplazo";
  aplicador: string;
  cuentan: number;
  meta: number;
  observacion: number;
  cuota: string;
  estado: EstadoDeUmp;
  /** Pendiente sin ninguna encuesta todavía (`missing`). */
  sinIniciar: boolean;
  /** `null` si el proyecto no declara ocurrencias o la UMP no tiene parte. */
  parte: ParteDeUmp | null;
  sinParte: boolean;
  idManzana: string;
  base: FilaDeUmp;
  /** ADR 0149: por qué esa manzana representa a la UMP y lo que coordinación puede hacer; `null` en cortes viejos. */
  manzanaEnUso: ManzanaEnUsoDeFila | null;
};

export type ManzanaEnUsoDeFila = {
  umpId: string;
  origen: string;
  tonoDeOrigen: TonoDeOrigen;
  discrepancia: string;
  llegaron: string;
  otroEncuestador: string;
  consulta: string;
  decision: string;
  acciones: AccionDeManzana[];
  porDecidir: boolean;
  /** Los avisos del motor sobre esta UMP, para el `title` y el diálogo. */
  avisos: string[];
};

export type FiltroDeUmps = "todas" | "pendientes" | "subsanadas" | "completas" | "sin-parte" | "por-decidir";

export type ModeloUmps = {
  filas: FilaDeUmpAvance[];
  /** El proyecto declara el parte de ocurrencias (E4 lo apaga). */
  conOcurrencias: boolean;
  conteos: Record<FiltroDeUmps, number>;
  /** Las pendientes partidas como en el Resumen: con encuestas (por cerrar) y sin ninguna (por abrir). */
  pendientesPorAvance: { enCurso: number; sinIniciar: number };
  /** Resumen de sustituciones y consultas, y avisos generales del motor; `null` sin manzana en uso en el corte. */
  manzanaEnUso: { lineas: string[]; avisos: string[] } | null;
};

function n(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

/**
 * La cifra de la UMP en las listas y la tabla: lo que le falta (`faltaDeLaUmp`, la misma cuenta que la ficha). Si
 * suma casos de su otra manzana y con ellos ya llega a la meta, lo pendiente es decidir esa manzana.
 */
export function textoDeCuota(fila: Pick<FilaDeUmp, "falta" | "estado"> & Partial<Pick<FilaDeUmp, "faltaDeLaUmp">>): string {
  const falta = fila.faltaDeLaUmp ?? fila.falta;
  if (falta > 0) return `Falta ${fmt(falta)}`;
  if (fila.falta > 0) return "Manzana por decidir";
  return fila.estado === "subsanada" ? "Completa con subsanación" : "Completa";
}

/**
 * `avance` aporta la cuota y las subsanaciones; las ocurrencias pueden venir en
 * cualquiera de los dos cortes, así que se buscan en ambos.
 */
export function construirUmps(
  avance: MonitoreoTerritorialDashboard | null | undefined,
  otro?: MonitoreoTerritorialDashboard | null,
): ModeloUmps {
  const base = construirFaltante(avance);
  const revisionPorManzana = new Map(
    (avance?.advance?.block_progress ?? []).map((bloque) => [bloque.id_manzana, Math.round(n(bloque.revision))]),
  );
  const ocurrencias = avance?.field_occurrences ?? otro?.field_occurrences ?? null;
  const porUmp = new Map((ocurrencias?.by_ump ?? []).map((item) => [numeroDeUmp(item.ump), item]));
  const conOcurrencias = Boolean(ocurrencias?.by_ump?.length);
  const corteDeUso = manzanaEnUsoDelCorte(avance);

  const filas: FilaDeUmpAvance[] = base.filas.map((fila) => {
    const parte = porUmp.get(fila.ump);
    const conParte = Boolean(parte && (parte.has_report ?? n(parte.reportes) > 0));
    return {
      ump: fila.ump,
      distrito: fila.distrito,
      manzana: fila.manzana,
      tipo: fila.reemplazo ? "Reemplazo" : "Titular",
      aplicador: fila.aplicador,
      cuentan: fila.logrado,
      meta: fila.meta,
      observacion: revisionPorManzana.get(fila.idManzana) ?? 0,
      cuota: textoDeCuota(fila),
      estado: fila.estado,
      sinIniciar: fila.estado === "pendiente" && fila.sinIniciar,
      parte: conOcurrencias && parte && conParte
        ? { efectivas: Math.round(n(parte.efectivas)), intentos: Math.round(n(parte.intentos)), tasa: pctEntero(n(parte.efectivas), n(parte.intentos)) }
        : null,
      sinParte: conOcurrencias && !conParte,
      idManzana: fila.idManzana,
      base: fila,
      manzanaEnUso: fila.uso
        ? {
          umpId: fila.uso.umpId,
          origen: rotuloDeOrigen(fila.uso),
          tonoDeOrigen: tonoDeOrigen(fila.uso),
          discrepancia: fila.uso.discrepancia ? ROTULO_DE_DISCREPANCIA : "",
          llegaron: textoDeLlegaron(fila.uso),
          otroEncuestador: avisoDeOtroEncuestador(fila.uso) ? "Reemplazo con otro encuestador" : "",
          consulta: textoDeConsulta(fila.uso),
          decision: textoDeDecision(fila.uso),
          acciones: accionesDeUmp(fila.uso, { umpCompleta: fila.estado !== "pendiente" }),
          porDecidir: fila.uso.consulta?.estado === "pendiente",
          avisos: fila.uso.avisos.map((aviso) => aviso.message),
        }
        : null,
    };
  });
  // El mismo orden que Faltante: por urgencia (la que más falta primero; a igual falta, la que no empieza).
  filas.sort((a, b) => porUrgencia(a.base, b.base));

  return {
    filas,
    conOcurrencias,
    conteos: {
      todas: filas.length,
      pendientes: filas.filter((fila) => fila.estado === "pendiente").length,
      subsanadas: filas.filter((fila) => fila.estado === "subsanada").length,
      completas: filas.filter((fila) => fila.estado === "completa").length,
      "sin-parte": filas.filter((fila) => fila.sinParte).length,
      "por-decidir": filas.filter((fila) => fila.manzanaEnUso?.porDecidir).length,
    },
    pendientesPorAvance: {
      enCurso: filas.filter((fila) => fila.estado === "pendiente" && !fila.sinIniciar).length,
      sinIniciar: filas.filter((fila) => fila.estado === "pendiente" && fila.sinIniciar).length,
    },
    manzanaEnUso: corteDeUso ? { lineas: resumenDeManzanaEnUso(corteDeUso.datos), avisos: avisosGenerales(corteDeUso.datos) } : null,
  };
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function filtrarUmps(filas: readonly FilaDeUmpAvance[], filtro: FiltroDeUmps, busqueda = ""): FilaDeUmpAvance[] {
  const termino = normalizar(busqueda.trim());
  return filas.filter((fila) => {
    if (filtro === "pendientes" && fila.estado !== "pendiente") return false;
    if (filtro === "subsanadas" && fila.estado !== "subsanada") return false;
    if (filtro === "completas" && fila.estado !== "completa") return false;
    if (filtro === "sin-parte" && !fila.sinParte) return false;
    if (filtro === "por-decidir" && !fila.manzanaEnUso?.porDecidir) return false;
    if (!termino) return true;
    return normalizar([`UMP ${fila.ump}`, fila.distrito, fila.manzana, fila.aplicador].join(" ")).includes(termino);
  });
}

function celdaCsv(valor: string | number): string {
  const texto = String(valor);
  return /[",\n;]/.test(texto) ? `"${texto.replace(/"/g, "\"\"")}"` : texto;
}

/** CSV de lo que se ve, con las mismas columnas y rótulos que la tabla. */
export function csvDeUmps(filas: readonly FilaDeUmpAvance[], conOcurrencias: boolean): string {
  const cabecera = ["UMP", "Distrito", "Manzana", "Tipo", "Aplicador", "Efectivas", "Meta", "En observación", "Cuota"];
  if (conOcurrencias) cabecera.push("Efectivas del parte", "Intentos del parte", "Tasa del parte");
  const lineas = filas.map((fila) => {
    const valores: Array<string | number> = [fila.ump, fila.distrito, fila.manzana, fila.tipo, fila.aplicador, fila.cuentan, fila.meta, fila.observacion, fila.cuota];
    if (conOcurrencias) valores.push(fila.parte?.efectivas ?? "", fila.parte?.intentos ?? "", fila.parte?.tasa ?? "Sin parte");
    return valores.map(celdaCsv).join(",");
  });
  return [cabecera.map(celdaCsv).join(","), ...lineas].join("\n");
}
