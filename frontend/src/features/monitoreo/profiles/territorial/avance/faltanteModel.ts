import { formatoDecimal } from "../../../../../lib/formatoNumero";
import type {
  MonitoreoTerritorialDashboard,
  MonitoreoTerritorialOperationalAdjustmentDeficit,
  MonitoreoTerritorialOperationalAdjustmentSuggestion,
  TerritorialQuotaProgressBlock,
  TerritorialManzanaEnUsoDeUmp,
  TerritorialQuotaProgressItem,
} from "../../../../../api/client";
import { manzanaEnUsoDelCorte, textoDeEncuestador, usoDeUmp } from "./manzanaEnUsoModelo";
import { celdaEnFrase, rotuloDeAplicador, diaYMes, fmt, nombreDeDistrito, numeroDeUmp, rotuloDeCelda } from "../rotulos";

/**
 * Avance › Faltante por UMP (§3.17), la pantalla de llegada del modo.
 *
 * Todo sale de `route_quota_progress` (la cuota de cada manzana con lo logrado
 * y el signo de lo subsanado) y de `operational_adjustments` (las celdas con
 * déficit y la sugerencia del motor). La manzana EN USO de cada UMP es la que
 * `ump_groups` marca como seleccionada: las celdas con déficit en manzanas que
 * la UMP ya no usa se cuentan aparte (§5, «UMP 51, 66, 115, R 144»).
 */

export type EstadoDeUmp = "pendiente" | "subsanada" | "completa";

export type CeldaDeCuota = {
  clave: string;
  rotulo: string;
  logrado: number;
  meta: number;
  /** Lo recibido (+) o cedido (−) por subsanación en esa celda. */
  delta: number;
  falta: number;
};

export type QuienCubre =
  | { tipo: "sugerencia"; ump: string; km: number | null; manzana: string }
  | { tipo: "sin-excedente" }
  | null;

export type FilaDeUmp = {
  ump: string;
  distrito: string;
  manzana: string;
  idManzana: string;
  reemplazo: boolean;
  aplicador: string;
  aplicadorCompleto: string;
  celdas: CeldaDeCuota[];
  /** Las mismas celdas agrupadas por variable de cuota, una sub-tarjeta cada una. */
  variables: VariableDeCuota[];
  /** Zona censal de la manzana en uso («00100»), vacía si la ruta no la trae. */
  zona: string;
  logrado: number;
  /**
   * ADR 0149 §4: casos de la otra manzana de la UMP (titular o reemplazo fuera de uso) que suman a la UMP
   * mientras coordinación no decide (`cuenta_fuera` del grupo). Ya están dentro de `logrado`.
   */
  sumanDeLaOtra: number;
  meta: number;
  /** Lo que falta en la manzana en uso, celda por celda (la cifra del motor). */
  falta: number;
  /**
   * Lo que falta a la UMP, la cifra que se lee en las listas: la del motor, salvo que la UMP sume casos de su otra
   * manzana (ADR 0149 §4); entonces es meta menos lo que cuenta, la misma cuenta que "Cuentan 7 de 8" de la ficha.
   * La falta de la manzana en uso queda como detalle rotulado ("Falta en el reemplazo: 4").
   */
  faltaDeLaUmp: number;
  ganancia: number;
  perdida: number;
  estado: EstadoDeUmp;
  /** Pendiente sin ninguna encuesta todavía (el motor la marca `missing`): por abrir, no por cerrar. */
  sinIniciar: boolean;
  cubre: QuienCubre;
  ultimoCaso: string;
  /** Las celdas que faltan, en frase: «30 a 44 años». */
  faltantes: Array<{ texto: string; falta: number }>;
  /**
   * Lo que falta en la manzana en uso por celda de cuota, sexo y edad por separado ("Falta 1: hombre", "Falta 3:
   * mujer", "Falta 1: 18 a 24 años"): el formato de las tarjetas de Faltante, el mismo de la tabla y de la ficha.
   * Las celdas cruzadas del motor (`faltantes`, "mujer de 18 a 24 años") suman distinto y no van en la tarjeta.
   */
  faltaPorCelda: Array<{ texto: string; falta: number }>;
  bloque: TerritorialQuotaProgressBlock;
  /** Id de la titular (ADR 0149); vacío en cortes viejos. */
  umpId: string;
  /** La manzana en uso con su origen, encuestador asignado y consulta; `null` en cortes viejos o por cuotas. */
  uso: TerritorialManzanaEnUsoDeUmp | null;
  /** Las otras manzanas de la UMP (titular o reemplazo que ya no se usa). */
  otras: TerritorialQuotaProgressBlock[];
};

export type VariableDeCuota = {
  nombre: "Sexo" | "Edad";
  celdas: CeldaDeCuota[];
  logrado: number;
  meta: number;
  falta: number;
};

function variableDeCuota(nombre: VariableDeCuota["nombre"], celdas: CeldaDeCuota[]): VariableDeCuota {
  return {
    nombre,
    celdas,
    logrado: celdas.reduce((suma, celda) => suma + celda.logrado, 0),
    meta: celdas.reduce((suma, celda) => suma + celda.meta, 0),
    falta: celdas.reduce((suma, celda) => suma + celda.falta, 0),
  };
}

export type CeldaDeDistrito = { clave: string; rotulo: string; logrado: number; meta: number };

export type FilaDeDistrito = {
  distrito: string;
  celdas: CeldaDeDistrito[];
};

export type ModeloFaltante = {
  configurado: boolean;
  filas: FilaDeUmp[];
  pendientes: FilaDeUmp[];
  subsanadas: number;
  totalUmp: number;
  /** Celdas con déficit en manzanas que la UMP ya no usa. */
  celdasFueraDeUso: number;
  columnas: Array<{ clave: string; rotulo: string }>;
  distritos: FilaDeDistrito[];
  /** Columnas del mapa de calor, con la misma regla de unión que `columnas`. */
  columnasDeDistritos: Array<{ clave: string; rotulo: string }>;
  /** Base del mapa de calor: casos con sexo y edad del motor de cuotas. */
  casosConSexoYEdad: number;
};

function n(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

function esReemplazo(bloque: TerritorialQuotaProgressBlock): boolean {
  return String(bloque.tipo_manzana ?? "").trim().toLowerCase() === "reemplazo";
}

function numeroDeOrden(ump: string): number {
  const match = ump.match(/\d+/);
  return match ? Number(match[0]) : Number.POSITIVE_INFINITY;
}

function celdaDe(item: TerritorialQuotaProgressItem): CeldaDeCuota {
  const meta = Math.max(0, n(item.target));
  const logrado = Math.max(0, n(item.achieved));
  return {
    clave: String(item.label),
    rotulo: rotuloDeCelda(item.label),
    logrado,
    meta,
    delta: Math.round(n(item.operational_adjustment_delta)),
    falta: Math.max(0, Math.round(item.missing != null ? n(item.missing) : meta - logrado)),
  };
}

export function estadoDeGrupo(status: string | undefined, falta: number): EstadoDeUmp {
  if (falta > 0) return "pendiente";
  const valor = String(status ?? "").toLowerCase();
  if (valor.startsWith("subsan")) return "subsanada";
  if (valor === "complete" || valor === "exceeded") return "completa";
  return "pendiente";
}

function textoDeDeficit(deficit: MonitoreoTerritorialOperationalAdjustmentDeficit): string {
  const sexo = String(deficit.sex ?? "").trim();
  const edad = String(deficit.age_group ?? "").trim();
  if (sexo && edad) return `${celdaEnFrase(sexo)} de ${celdaEnFrase(edad)}`;
  return celdaEnFrase(sexo || edad);
}

type Columna = { clave: string; rotulo: string };

function inicioDeTramo(clave: string): number | null {
  const match = clave.trim().match(/^(\d+)/);
  return match ? Number(match[1]) : null;
}

/**
 * El juego de columnas de una tabla de cuotas: la unión de las celdas de todas
 * las filas (una manzana sin meta en un tramo no lo publica), con las celdas
 * que no son tramo (sexo) primero y en el orden en que aparecen, y los tramos
 * de edad ordenados por su edad inicial.
 */
export function columnasDeCuota(listas: ReadonlyArray<ReadonlyArray<Columna>>): Columna[] {
  const vistas = new Map<string, Columna>();
  for (const lista of listas) {
    for (const celda of lista) {
      if (!vistas.has(celda.clave)) vistas.set(celda.clave, { clave: celda.clave, rotulo: celda.rotulo });
    }
  }
  const todas = [...vistas.values()];
  const otras = todas.filter((columna) => inicioDeTramo(columna.clave) == null);
  const tramos = todas
    .filter((columna) => inicioDeTramo(columna.clave) != null)
    .sort((a, b) => (inicioDeTramo(a.clave) ?? 0) - (inicioDeTramo(b.clave) ?? 0));
  return [...otras, ...tramos];
}

/**
 * Los dos grupos del encabezado de una tabla de cuotas marginales (N37): las celdas que no son tramo (sexo) y los
 * tramos de edad, con su nombre arriba y una línea entre ambos. Con un solo tipo de celda no hay grupos.
 */
export function gruposDeColumnas(columnas: ReadonlyArray<Columna>): Array<{ rotulo: string; n: number; desde: string }> {
  const otras = columnas.filter((c) => inicioDeTramo(c.clave) == null);
  const tramos = columnas.filter((c) => inicioDeTramo(c.clave) != null);
  if (!otras.length || !tramos.length) return [];
  return [
    { rotulo: "Sexo", n: otras.length, desde: otras[0].clave },
    { rotulo: "Edad", n: tramos.length, desde: tramos[0].clave },
  ];
}

const ORDEN: Record<EstadoDeUmp, number> = { pendiente: 0, subsanada: 1, completa: 2 };

/**
 * El orden de las UMP en Faltante y en las listas de Recorrido: primero las pendientes, y entre ellas la que más falta;
 * a igual falta, la que todavía no empieza antes que la que ya está en curso. Luego por número de UMP.
 */
export function porUrgencia(a: Pick<FilaDeUmp, "estado" | "faltaDeLaUmp" | "sinIniciar" | "ump">, b: Pick<FilaDeUmp, "estado" | "faltaDeLaUmp" | "sinIniciar" | "ump">): number {
  return ORDEN[a.estado] - ORDEN[b.estado]
    || b.faltaDeLaUmp - a.faltaDeLaUmp
    || Number(b.sinIniciar) - Number(a.sinIniciar)
    || numeroDeOrden(a.ump) - numeroDeOrden(b.ump);
}

export function construirFaltante(reports: MonitoreoTerritorialDashboard | null | undefined): ModeloFaltante {
  const cuota = reports?.route_quota_progress;
  const ajustes = reports?.operational_adjustments;
  const bloques = cuota?.blocks ?? [];
  const deficits = ajustes?.deficits ?? [];
  const sugerencias = ajustes?.suggestions ?? [];
  // Un corte que no calcula subsanaciones (p. ej. `validation_summary`) publica
  // el payload vacío con `reason`: ahí no se sabe quién cubre, y decir «sin
  // excedente» sería afirmar lo que el motor no midió.
  const subsanacionesCalculadas = Boolean(ajustes) && !/scope/i.test(String(ajustes?.reason ?? ""));
  const porId = new Map(bloques.map((bloque) => [bloque.id_manzana, bloque]));
  const grupos = cuota?.ump_groups?.length
    ? cuota.ump_groups
    : bloques
      .filter((bloque) => bloque.operational_group_selected === true)
      .map((bloque) => ({ ump: String(bloque.ump ?? ""), status: bloque.operational_group_status ?? bloque.status, selected_id_manzana: bloque.id_manzana }));
  const enUso = new Set(grupos.map((grupo) => grupo.selected_id_manzana).filter(Boolean));
  // ADR 0149 §5: la UMP es del encuestador asignado; quien llenó cada caso va aparte ("Llegaron").
  const manzanaEnUso = manzanaEnUsoDelCorte(reports);

  const filas: FilaDeUmp[] = [];
  for (const grupo of grupos) {
    const bloque = porId.get(String(grupo.selected_id_manzana ?? ""));
    if (!bloque) continue;
    const celdasDeSexo = (bloque.sex ?? []).map(celdaDe);
    const celdasDeEdad = (bloque.age ?? []).map(celdaDe);
    const celdas = [...celdasDeSexo, ...celdasDeEdad];
    const variables = [
      ...(celdasDeSexo.length ? [variableDeCuota("Sexo", celdasDeSexo)] : []),
      ...(celdasDeEdad.length ? [variableDeCuota("Edad", celdasDeEdad)] : []),
    ];
    const deficitsEnUso = deficits.filter((item) => item.target_block_id === bloque.id_manzana && n(item.missing) > 0);
    // Sin subsanaciones calculadas no hay déficits: la falta sale de las
    // celdas (la variable que más debe; sexo y edad reparten la misma cuota),
    // nunca de un 0 que el corte no midió.
    const faltaDeCeldas = subsanacionesCalculadas ? 0 : Math.max(0, ...variables.map((variable) => variable.falta));
    const falta = Math.max(
      0,
      Math.round(n(bloque.missing_total)),
      deficitsEnUso.reduce((suma, item) => suma + n(item.missing), 0),
      faltaDeCeldas,
    );
    const sugerencia: MonitoreoTerritorialOperationalAdjustmentSuggestion | undefined = sugerencias
      .find((item) => item.target_block_id === bloque.id_manzana);
    let cubre: QuienCubre = null;
    if (sugerencia) {
      cubre = {
        tipo: "sugerencia",
        ump: numeroDeUmp(sugerencia.source_ump),
        km: sugerencia.distance_km != null && Number.isFinite(Number(sugerencia.distance_km)) ? Number(sugerencia.distance_km) : null,
        manzana: String(sugerencia.source_manzana ?? ""),
      };
    } else if (subsanacionesCalculadas && (deficitsEnUso.some((item) => item.match_status === "blocked") || falta > 0)) {
      cubre = { tipo: "sin-excedente" };
    }
    // La cifra de la UMP es la del grupo (`validas` = la regla del ADR 0149): con casos en las dos manzanas y sin
    // decisión, suman los de la otra. La falta y las celdas del motor siguen siendo las de la manzana en uso.
    const reglaDelGrupo = grupo as { validas?: unknown; cuenta_fuera?: unknown };
    const enUsoValidas = Math.round(n(bloque.validas));
    const validasDelGrupo = reglaDelGrupo.validas != null && Number.isFinite(Number(reglaDelGrupo.validas)) ? Math.round(Number(reglaDelGrupo.validas)) : null;
    const logrado = reglaDelGrupo.cuenta_fuera === true && validasDelGrupo != null ? Math.max(enUsoValidas, validasDelGrupo) : enUsoValidas;
    const ump = numeroDeUmp(grupo.ump || bloque.ump);
    const umpId = String(("ump_id" in grupo ? grupo.ump_id ?? "" : "") || bloque.ump_id || "");
    const uso = usoDeUmp(manzanaEnUso, umpId, bloque.id_manzana);
    filas.push({
      ump,
      distrito: nombreDeDistrito(bloque.distrito),
      manzana: String(bloque.manzana ?? ""),
      idManzana: bloque.id_manzana,
      reemplazo: esReemplazo(bloque),
      aplicador: uso ? textoDeEncuestador(uso) : rotuloDeAplicador(bloque.responsable || bloque.responsible),
      aplicadorCompleto: String(bloque.responsable || bloque.responsible || ""),
      celdas,
      variables,
      zona: String(bloque.zona ?? "").trim(),
      logrado,
      sumanDeLaOtra: logrado - enUsoValidas,
      meta: Math.round(n(bloque.target)),
      falta,
      faltaDeLaUmp: logrado > enUsoValidas && falta > 0 ? Math.max(0, Math.round(n(bloque.target)) - logrado) : falta,
      ganancia: Math.round(n(bloque.operational_adjustment_gain)),
      perdida: Math.round(n(bloque.operational_adjustment_loss)),
      estado: estadoDeGrupo(grupo.status, falta),
      sinIniciar: String(grupo.status ?? "").trim().toLowerCase() === "missing",
      cubre,
      ultimoCaso: diaYMes(bloque.last_response_date_iso || bloque.last_response_date_label),
      faltantes: deficitsEnUso.length
        ? deficitsEnUso.map((item) => ({ texto: textoDeDeficit(item), falta: Math.round(n(item.missing)) }))
        : celdas.filter((celda) => celda.falta > 0).map((celda) => ({ texto: celdaEnFrase(celda.clave), falta: celda.falta })),
      faltaPorCelda: celdas.filter((celda) => celda.falta > 0).map((celda) => ({ texto: celdaEnFrase(celda.clave), falta: celda.falta })),
      bloque,
      umpId: uso?.umpId ?? umpId,
      uso,
      otras: bloques.filter((otro) => otro.id_manzana !== bloque.id_manzana && numeroDeUmp(otro.ump).split(/\s*·\s*/)[0] === ump),
    });
  }
  filas.sort(porUrgencia);

  const columnas = columnasDeCuota(filas.map((fila) => fila.celdas));
  const distritos: FilaDeDistrito[] = (cuota?.districts ?? []).map((distrito) => ({
    distrito: nombreDeDistrito(distrito.distrito),
    celdas: [...(distrito.sex ?? []), ...(distrito.age ?? [])].map((item) => ({
      clave: String(item.label),
      rotulo: rotuloDeCelda(item.label),
      logrado: Math.max(0, n(item.achieved)),
      meta: Math.max(0, n(item.target)),
    })),
  }));
  const casosConSexoYEdad = (cuota?.districts ?? [])
    .reduce((suma, distrito) => suma + (distrito.sex ?? []).reduce((parcial, item) => parcial + n(item.achieved), 0), 0);

  return {
    configurado: Boolean(cuota?.configured && filas.length),
    filas,
    pendientes: filas.filter((fila) => fila.estado === "pendiente"),
    subsanadas: filas.filter((fila) => fila.estado === "subsanada").length,
    totalUmp: filas.length,
    celdasFueraDeUso: deficits.filter((item) => !enUso.has(item.target_block_id) && n(item.missing) > 0).length,
    columnas,
    distritos,
    columnasDeDistritos: columnasDeCuota(distritos.map((fila) => fila.celdas)),
    casosConSexoYEdad,
  };
}

export type FiltroDeFaltante = "pendientes" | "subsanadas" | "todas";

export function filtrarFilas(filas: readonly FilaDeUmp[], filtro: FiltroDeFaltante, conReemplazos: boolean): FilaDeUmp[] {
  return filas.filter((fila) => {
    if (!conReemplazos && fila.reemplazo) return false;
    if (filtro === "pendientes") return fila.estado === "pendiente";
    if (filtro === "subsanadas") return fila.estado === "subsanada";
    return true;
  });
}

/** «+1», «+1 −1», «−2» o «—». */
export function saldoDeSubsanaciones(fila: Pick<FilaDeUmp, "ganancia" | "perdida">): string {
  const partes = [
    fila.ganancia > 0 ? `+${fmt(fila.ganancia)}` : "",
    fila.perdida > 0 ? `−${fmt(fila.perdida)}` : "",
  ].filter(Boolean);
  return partes.length ? partes.join(" ") : "—";
}

/** "el reemplazo" o "la titular": la manzana en uso de la UMP, para rotular su falta. */
export function manzanaEnUsoEnFrase(fila: Pick<FilaDeUmp, "reemplazo">): string {
  return fila.reemplazo ? "el reemplazo" : "la titular";
}

/**
 * La falta de la UMP cuando suma casos de su otra manzana (ADR 0149 §4) y no coincide con la de la manzana en uso:
 * "Falta 1 a la UMP" o, si con esos casos ya llega a la meta, "Manzana por decidir". `null` si las dos coinciden y
 * basta con la falta de la manzana. Es la cifra de Recorrido ("Falta 1") y de la ficha ("Cuentan 7 de 8").
 */
export function faltaDeLaUmpAparte(fila: Pick<FilaDeUmp, "falta" | "faltaDeLaUmp" | "sumanDeLaOtra">): string | null {
  if (fila.sumanDeLaOtra <= 0 || fila.falta <= 0 || fila.faltaDeLaUmp === fila.falta) return null;
  return fila.faltaDeLaUmp > 0 ? `Falta ${fmt(fila.faltaDeLaUmp)} a la UMP` : "Manzana por decidir";
}

/**
 * Si la columna "Cubre" dice lo mismo en todas las filas con falta (ninguna trae sugerencia), `{ conFalta }`: la
 * columna se quita y la frase va una vez al pie. `null` si las filas dicen cosas distintas y la columna se queda.
 */
export function cubreComun(filas: readonly Pick<FilaDeUmp, "cubre" | "falta">[]): { conFalta: number } | null {
  if (filas.some((fila) => fila.cubre?.tipo === "sugerencia")) return null;
  const conFalta = filas.filter((fila) => fila.falta > 0);
  const tipos = new Set(conFalta.map((fila) => fila.cubre?.tipo ?? "ninguno"));
  return tipos.size > 1 ? null : { conFalta: conFalta.length };
}

/** «UMP 142, a 0.45 km», «Sin excedente compatible cerca» o «—». */
export function textoDeQuienCubre(cubre: QuienCubre): string {
  if (!cubre) return "—";
  if (cubre.tipo === "sin-excedente") return "Sin excedente compatible cerca";
  const distancia = cubre.km != null
    ? `, a ${formatoDecimal(cubre.km, 2)} km`
    : "";
  return `UMP ${cubre.ump}${distancia}`;
}

/** "Ninguna de las 52 UMP con celda pendiente tiene excedente compatible cerca." o "12 de las 52 UMP con celda pendiente no tienen excedente compatible cerca." */
export function textoSinExcedente(sinExcedente: number, pendientes: number): string {
  if (sinExcedente >= pendientes) {
    return pendientes === 1
      ? "La UMP con celda pendiente no tiene excedente compatible cerca."
      : `Ninguna de las ${fmt(pendientes)} UMP con celda pendiente tiene excedente compatible cerca.`;
  }
  return `${fmt(sinExcedente)} de las ${fmt(pendientes)} UMP con celda pendiente ${sinExcedente === 1 ? "no tiene" : "no tienen"} excedente compatible cerca.`;
}
