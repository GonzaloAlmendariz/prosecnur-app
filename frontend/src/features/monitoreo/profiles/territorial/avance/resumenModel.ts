import { normalizeTerritorialCuotasCabecera, type MonitoreoTerritorialDashboard, type TerritorialCuotasCabecera } from "../../../../../api/client";
import { cuentanDelDistrito } from "./cuentanDelDistrito";
import { diaYMes, nombreDeDistrito, pctEntero } from "../rotulos";

/**
 * Avance › Resumen (territorial.md §3.14). Una sola cifra con su base: lo que
 * cuenta para la meta es `advance$validas` frente a `advance$meta` (§2), y el
 * embudo, el ritmo y los distritos leen esa misma base.
 */

export type PasoDelEmbudo = {
  clave: "recibidas" | "anuladas" | "corte" | "no-cuentan" | "sin-cuota" | "sin-celda" | "excedente" | "cuentan" | "observacion" | "sin-observacion";
  rotulo: string;
  valor: number;
  /** Paso que se resta del anterior (anuladas, no cuentan). */
  resta?: boolean;
  /** Desglose de «cuentan» (en observación, sin observación). */
  nivel?: 1;
};

export type MotivoDeObservacion = { clave: string; rotulo: string; casos: number };

export type DiaDelRitmo = { fecha: string; rotulo: string; cuentan: number; observacion: number; acumulado: number };

/**
 * UMP de un distrito por estado. `pendientes` son las que ya tienen encuestas y alguna celda sin cerrar; `sinIniciar`,
 * las que el motor marca `missing` (ninguna encuesta todavía). Son dos tareas distintas: abrir y cerrar.
 */
export type TirasDeUmp = { completas: number; subsanadas: number; pendientes: number; sinIniciar: number };

const SIN_UMP: TirasDeUmp = { completas: 0, subsanadas: 0, pendientes: 0, sinIniciar: 0 };

export type FilaDeDistritoResumen = {
  distrito: string;
  /** Para cruzar con la zona de un envío por cuotas. */
  ubigeo: string;
  cuentan: number;
  meta: number;
  avance: string;
  observacion: number;
  noCuentan: number;
  umps: TirasDeUmp;
};

export type ModeloResumen = {
  configurado: boolean;
  /**
   * Z23: con envío por cuotas, la cabecera del motor. "Cuentan para la meta" es la suma de las unidades con cuota,
   * "Sin cuota" va aparte y "Faltan" es la única cifra de celdas sin compensar. `null` en heredado, por UMP o corte viejo.
   */
  cabecera: TerritorialCuotasCabecera | null;
  /** El motor no pudo armar la cabecera (tablero sin unidades): su mensaje, para no callar el porqué. */
  avisoDeCabecera: string;
  cuentan: number;
  meta: number;
  avance: string;
  /** Proporción para el anillo, acotada a 1. */
  proporcion: number;
  metaAlcanzada: { fecha: string; acumulado: number; excedente: number } | null;
  embudo: PasoDelEmbudo[];
  /** Diferencia entre recibidas − anuladas y lo que queda en el corte. */
  descuadre: number;
  /**
   * `null` cuando el corte no trae las respuestas una a una (`advance_summary`
   * las omite): el desglose no se inventa con los conteos globales de GPS.
   */
  motivos: MotivoDeObservacion[] | null;
  primerRegistro: string;
  ultimoRegistro: string;
  diasConCampo: number;
  ritmo: DiaDelRitmo[];
  distritos: FilaDeDistritoResumen[];
  total: {
    cuentan: number;
    meta: number;
    avance: string;
    observacion: number;
    noCuentan: number;
    /** Las que no cuentan y no caen en ningún distrito de la tabla (total menos la suma de los distritos). */
    sinDistrito: number;
    /**
     * Cómo se nombran esas `sinDistrito`. Con manzanas en la hoja de ruta el distrito sale de la manzana, así que
     * son casos sin manzana de la muestra; sin manzanas, el distrito declarado no está entre los de la meta. El
     * corte no trae la causa de cada caso, así que el rótulo dice lo que falta y no por qué.
     */
    rotuloSinDistrito: string;
    /** Completas más subsanadas. */
    umpsCompletas: number;
    /** Con encuestas y alguna celda pendiente. */
    umpsEnCurso: number;
    /** Sin ninguna encuesta (`missing`). */
    umpsSinIniciar: number;
    umps: number;
  };
};

/** Rótulos de `.monitoreo_territorial_observation_reasons` (motor). */
const MOTIVOS: Record<string, string> = {
  gps_lejos: "GPS a más de 300 m",
  gps_revision: "GPS entre 150 y 300 m",
  gps_sin_gps: "Sin GPS",
  gps_sin_cruce: "GPS sin cruce con la ruta",
  // El umbral lo declara el estudio (5 min sin declarar): el rótulo no fija la cifra. La muy corta sí es fija.
  duracion_corta: "Duración corta",
  duracion_muy_corta: "Duración menor a 2 min",
};

function n(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

/**
 * La tabla Distritos del Resumen, con los atrasados primero (menor avance frente a su meta): es la fila que el
 * supervisor busca. Sin meta, al final. Solo la vista: la hoja del cliente conserva el orden del motor.
 */
export function distritosAtrasadosPrimero<T extends Pick<FilaDeDistritoResumen, "cuentan" | "meta" | "distrito">>(distritos: readonly T[]): T[] {
  const fraccion = (fila: T) => (fila.meta > 0 ? fila.cuentan / fila.meta : Number.POSITIVE_INFINITY);
  return [...distritos].sort((a, b) => fraccion(a) - fraccion(b) || a.distrito.localeCompare(b.distrito, "es"));
}

export function rotuloDeMotivo(clave: string): string {
  return MOTIVOS[clave] ?? "Otro motivo";
}

export function estadoDeUmp(status: unknown, falta: number): keyof TirasDeUmp {
  const valor = String(status ?? "").toLowerCase();
  // R3 (16 nov 2026): una UMP sin ninguna encuesta también tiene celdas que faltan, y se contaba como "con celda
  // pendiente". Va primero: es una UMP por abrir, no por cerrar.
  if (valor === "missing") return "sinIniciar";
  if (falta > 0) return "pendientes";
  if (valor.startsWith("subsan")) return "subsanadas";
  if (valor === "complete" || valor === "exceeded") return "completas";
  return "pendientes";
}

/**
 * "No cuentan" de un distrito. El motor revisado publica fuera del filtro (`no_elegibles`) y sin edad aparte de las no
 * defendibles; cuando trae esa clave se suman las tres, porque ninguna cuenta. Sin ella, `no_defendibles` ya las incluye.
 */
function textoDeAviso(valor: unknown): string {
  if (!valor || typeof valor !== "object") return "";
  const mensaje = (valor as { message?: unknown }).message;
  return typeof mensaje === "string" ? mensaje.trim() : "";
}

function noCuentanDeDistrito(fila: { no_defendibles?: unknown; no_elegibles?: unknown; sin_edad?: unknown }): number {
  const base = Math.round(n(fila.no_defendibles));
  if (fila.no_elegibles == null) return base;
  return base + Math.round(n(fila.no_elegibles)) + Math.round(n(fila.sin_edad));
}

/** Las efectivas con cuota que no cierran una celda, en uno o dos pasos según lo que publique el corte. */
function pasosFueraDeCelda(cabecera: TerritorialCuotasCabecera | null): PasoDelEmbudo[] {
  if (!cabecera) return [];
  const fuera = Math.max(0, cabecera.efectivas - cabecera.cuentanParaLaMeta);
  if (!fuera) return [];
  if (cabecera.sinCelda + cabecera.excedente !== fuera) {
    return [{ clave: "sin-celda", rotulo: "Sin celda o sobre la cuota", valor: fuera, resta: true }];
  }
  const pasos: PasoDelEmbudo[] = [
    { clave: "sin-celda", rotulo: "Sin celda asignada", valor: cabecera.sinCelda, resta: true },
    { clave: "excedente", rotulo: "Sobre su cuota", valor: cabecera.excedente, resta: true },
  ];
  return pasos.filter((paso) => paso.valor > 0);
}

export function construirResumen(reports: MonitoreoTerritorialDashboard | null | undefined): ModeloResumen {
  const advance = reports?.advance;
  const cabecera = normalizeTerritorialCuotasCabecera(advance?.cuotas_cabecera);
  const validas = Math.round(n(advance?.validas));
  const cuentan = cabecera ? cabecera.cuentanParaLaMeta : validas;
  const meta = cabecera ? cabecera.meta : Math.round(n(advance?.meta));
  const observacion = Math.round(n(advance?.observacion));
  const noCuentan = Math.round(n(advance?.no_validas));
  const enCorte = Math.round(n(advance?.total_respuestas));
  const recibidas = Math.round(n(reports?.source_validity?.total_responses));
  const anuladas = Math.round(n(reports?.production_annulments?.summary?.annulled_responses));

  const embudo: PasoDelEmbudo[] = [
    // «en la fase»: Monitoreo deja fuera lo enviado antes del inicio de la fase
    // (prueba de formularios); Insumos › Conexiones dice cuántas son.
    { clave: "recibidas", rotulo: "Recibidas en la fase", valor: recibidas },
    { clave: "anuladas", rotulo: "Anuladas", valor: anuladas, resta: true },
    { clave: "corte", rotulo: "En el corte", valor: enCorte },
    { clave: "no-cuentan", rotulo: "No cuentan", valor: noCuentan, resta: true },
    // Z23: las válidas de distritos sin cuota no suman a ninguna celda; se restan a la vista, no se esconden.
    ...(cabecera ? [{ clave: "sin-cuota" as const, rotulo: "Sin cuota", valor: cabecera.sinCuota, resta: true }] : []),
    // Con cuotas, lo que cuenta cierra una celda: lo que espera un valor y lo que sobra en una celda ya cerrada se
    // restan a la vista, y así el embudo termina en la misma cifra que completa la meta con "Faltan".
    ...pasosFueraDeCelda(cabecera),
    { clave: "cuentan", rotulo: "Cuentan para la meta", valor: cuentan },
    { clave: "observacion", rotulo: "En observación", valor: observacion, nivel: 1 },
    // Con cuotas la observación se cuenta sobre todas las efectivas: restarla de las que cierran celdas no daría una cifra.
    ...(cabecera ? [] : [{ clave: "sin-observacion" as const, rotulo: "Sin observación", valor: Math.max(0, cuentan - observacion), nivel: 1 as const }]),
  ];

  const filasDeAuditoria = Array.isArray(reports?.response_audit) ? reports.response_audit : [];
  let motivos: MotivoDeObservacion[] | null = null;
  if (filasDeAuditoria.length) {
    const conteo = new Map<string, number>();
    for (const fila of filasDeAuditoria) {
      if (fila.observation_status !== "en_observacion") continue;
      // Motivo principal, como la bandeja: el primero que publica el motor
      // (GPS antes que duración). Así cada caso cuenta una vez.
      const principal = String(fila.observation_reasons ?? "").split(";").map((item) => item.trim()).find(Boolean);
      if (principal) conteo.set(principal, (conteo.get(principal) ?? 0) + 1);
    }
    motivos = [...conteo.entries()]
      .map(([clave, casos]) => ({ clave, rotulo: rotuloDeMotivo(clave), casos }))
      .sort((a, b) => b.casos - a.casos);
  }

  const dias = [...(advance?.daily ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let acumulado = 0;
  const ritmo: DiaDelRitmo[] = dias.map((dia) => {
    acumulado += Math.round(n(dia.validas));
    return {
      fecha: String(dia.date),
      rotulo: diaYMes(dia.date) || String(dia.date_label ?? dia.date),
      cuentan: Math.round(n(dia.validas)),
      observacion: Math.round(n(dia.revision)),
      acumulado,
    };
  });
  // Con cuotas el acumulado diario incluye lo que no tiene cuota: la meta se da por alcanzada por celdas, no por fecha.
  const cruce = meta > 0 && !cabecera ? ritmo.find((dia) => dia.acumulado >= meta) : undefined;
  const conCampo = dias.filter((dia) => n(dia.total) > 0);

  const bloques = reports?.route_quota_progress?.blocks ?? [];
  const distritoDeManzana = new Map(bloques.map((bloque) => [bloque.id_manzana, nombreDeDistrito(bloque.distrito)]));
  const grupos = reports?.route_quota_progress?.ump_groups ?? [];
  const tirasPorDistrito = new Map<string, TirasDeUmp>();
  for (const grupo of grupos) {
    const distrito = distritoDeManzana.get(String(grupo.selected_id_manzana ?? ""));
    if (!distrito) continue;
    const tiras = tirasPorDistrito.get(distrito) ?? { ...SIN_UMP };
    tiras[estadoDeUmp(grupo.status, n(grupo.missing_total))] += 1;
    tirasPorDistrito.set(distrito, tiras);
  }

  const distritos: FilaDeDistritoResumen[] = (advance?.district_progress ?? []).map((fila) => {
    const nombre = nombreDeDistrito(fila.distrito);
    const metaDistrito = Math.round(n(fila.meta));
    return {
      distrito: nombre,
      ubigeo: String((fila as { ubigeo?: unknown }).ubigeo ?? "").trim(),
      cuentan: cuentanDelDistrito(fila),
      meta: metaDistrito,
      avance: pctEntero(cuentanDelDistrito(fila), metaDistrito),
      observacion: Math.round(n(fila.revision)),
      noCuentan: noCuentanDeDistrito(fila),
      umps: tirasPorDistrito.get(nombre) ?? { ...SIN_UMP },
    };
  });
  const suma = (clave: "cuentan" | "meta" | "observacion" | "noCuentan") => distritos.reduce((total, fila) => total + fila[clave], 0);
  const noCuentanEnDistritos = suma("noCuentan");
  const estados = grupos.map((grupo) => estadoDeUmp(grupo.status, n(grupo.missing_total)));
  const contar = (...claves: (keyof TirasDeUmp)[]) => estados.filter((estado) => claves.includes(estado)).length;
  const conManzanas = bloques.length > 0 || (reports?.route_blocks?.length ?? 0) > 0;

  return {
    configurado: Boolean(advance) && (meta > 0 || enCorte > 0),
    cabecera,
    avisoDeCabecera: cabecera ? "" : textoDeAviso(advance?.cuotas_cabecera_sin_dato),
    cuentan,
    meta,
    avance: pctEntero(cuentan, meta),
    proporcion: meta > 0 ? Math.min(1, cuentan / meta) : 0,
    metaAlcanzada: cruce ? { fecha: cruce.rotulo, acumulado: cruce.acumulado, excedente: cuentan - meta } : null,
    embudo,
    descuadre: recibidas > 0 ? recibidas - anuladas - enCorte : 0,
    motivos,
    primerRegistro: ritmo[0]?.rotulo ?? "",
    ultimoRegistro: ritmo.at(-1)?.rotulo ?? "",
    diasConCampo: conCampo.length,
    ritmo,
    distritos,
    total: {
      cuentan,
      meta,
      avance: pctEntero(cuentan, meta),
      observacion,
      noCuentan,
      sinDistrito: Math.max(0, noCuentan - noCuentanEnDistritos),
      rotuloSinDistrito: conManzanas ? "sin manzana de la muestra" : "fuera de los distritos de la meta",
      umpsCompletas: contar("completas", "subsanadas"),
      umpsEnCurso: contar("pendientes"),
      umpsSinIniciar: contar("sinIniciar"),
      umps: grupos.length,
    },
  };
}
