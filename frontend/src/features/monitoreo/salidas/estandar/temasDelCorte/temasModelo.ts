import {
  normalizeTerritorialCuotasCabecera,
  type MonitoreoAulasDashboard,
  type MonitoreoGoal,
  type MonitoreoState,
} from "../../../../../api/client";
import type { ClaveDeTema } from "../../../../../api/monitoreoTemasRevisados";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { diasDesdeElCorte, estadoDelModo, respuestasCambiadas } from "../../../core/barraComun";
import { normalizeInternalQueries } from "../../../internalQueries";
import { tieneMeta } from "../../../profiles/acreditacion/avance/avanceModelo";
import { avanceDeReports } from "../../../profiles/acreditacion/navegacion/resumenDelCorte";
import { casosDelCorte } from "../../../profiles/acreditacion/control/casos/tiposDeCaso";
import { filasDeBloque } from "../../../profiles/telefonico/navegacion/bloques";
import { discrepanciasDelCorte } from "../../../profiles/telefonico/navegacion/barraTelefonica";
import { esEnvioCorto } from "../../../profiles/telefonico/control/respuestasModel";
import { casosEnObservacion } from "../../../profiles/territorial/control/bandejaModel";

/**
 * Lo que un corte deja abierto antes de entregarlo (05-F4). "Corte listo" solo miraba que el corte existiera y tuviera
 * respuestas válidas, mientras otras vistas del mismo módulo pedían revisar 14 discrepancias. Cada tema sale de la
 * misma función que la vista a la que lleva, para que la cifra de aquí y la de allá sean la misma.
 */
export type TemaDelCorte = {
  clave: ClaveDeTema;
  rotulo: string;
  /** El conteo con su unidad o su base: "14 casos", "0 de 4 públicos". */
  cifra: string;
  /** La vista donde se revisa; sin ella el tema se resuelve con Actualizar. */
  destino?: { seccion: string; pestana: string };
};

export type LecturaDeTemas = {
  /** El corte de Control o de la hoja telefónica. */
  consultas: MonitoreoState | null;
  /** El corte de Avance, si el modo lo necesita aparte. */
  avance?: MonitoreoState | null;
};

const conteo = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

/** Los de cualquier modo: la antigüedad del corte y lo que cambió en la plataforma desde el anterior. */
export function temasComunes(state: MonitoreoState | null, ahora: Date = new Date()): TemaDelCorte[] {
  if (!state) return [];
  const temas: TemaDelCorte[] = [];
  const estado = estadoDelModo({
    actualizando: false, cargando: false, hayEstado: true, generationStatus: state.generation_status ?? "complete",
    pendienteDeRecalcular: false, error: "", corte: { ...state, cambios_del_corte: null }, ahora,
  });
  const dias = diasDesdeElCorte(state.synced_at, ahora);
  if (estado.clave === "antiguo" && dias != null) temas.push({ clave: "antiguedad", rotulo: "Antigüedad del corte", cifra: conteo(dias, "día", "días") });
  const cambiadas = respuestasCambiadas(state);
  if (cambiadas > 0) temas.push({ clave: "cambios", rotulo: "Cambios en respuestas ya leídas", cifra: conteo(cambiadas, "respuesta", "respuestas") });
  return temas;
}

const sinEspacios = (valor: unknown) => String(valor ?? "").trim().toLowerCase();

function temasTelefonicos({ consultas }: LecturaDeTemas): TemaDelCorte[] {
  const reports = consultas?.dashboard?.acreditacion_reports ?? null;
  const temas: TemaDelCorte[] = [];
  const discrepancias = discrepanciasDelCorte(reports);
  if (discrepancias) {
    temas.push({ clave: "discrepancias", rotulo: "Diferencias entre la plataforma y la hoja", cifra: conteo(discrepancias, "caso", "casos"), destino: { seccion: "control", pestana: "discrepancias" } });
  }
  // Entrar a una ronda no es estar supervisada: cuenta la que ya tiene un resultado o un control registrado.
  const yaSupervisados = new Set(filasDeBloque(reports, ["supervision_casos"])
    .filter((caso) => sinEspacios(caso.Resultado) || sinEspacios(caso["Status supervisión"]) || Number(caso.Controles) > 0)
    .map((caso) => sinEspacios(caso.CodPulso)));
  const cortas = filasDeBloque(reports, ["control_tiempo_kobo", "tiempos_kobo", "validacion_tiempos"])
    .filter((fila) => esEnvioCorto(fila) && !yaSupervisados.has(sinEspacios(fila.CodPulso))).length;
  if (cortas) {
    temas.push({ clave: "cortas", rotulo: "Entrevistas cortas sin supervisar", cifra: conteo(cortas, "entrevista", "entrevistas"), destino: { seccion: "control", pestana: "supervision" } });
  }
  return temas;
}

function temasDeAcreditacion({ consultas, avance }: LecturaDeTemas): TemaDelCorte[] {
  const temas: TemaDelCorte[] = [];
  const internas = consultas?.dashboard?.acreditacion_reports?.internal_queries;
  const esperan = internas ? casosDelCorte(normalizeInternalQueries(internas).issues).esperan : 0;
  if (esperan > 0) temas.push({ clave: "por-resolver", rotulo: "Casos por resolver", cifra: conteo(esperan, "caso", "casos"), destino: { seccion: "control", pestana: "resolver" } });
  const metas = (avance?.config?.goals ?? []) as MonitoreoGoal[];
  const conMeta = (avanceDeReports(avance?.dashboard?.acreditacion_reports ?? null, metas)?.tarjetas ?? []).filter(tieneMeta);
  const bajo = conMeta.filter((tarjeta) => tarjeta.effective < (tarjeta.meta ?? 0)).length;
  if (bajo > 0) temas.push({ clave: "metas", rotulo: "Públicos bajo su mínimo", cifra: `${formatoConteo(bajo)} de ${formatoConteo(conMeta.length)}`, destino: { seccion: "avance", pestana: "resumen" } });
  return temas;
}

function temasTerritoriales({ consultas, avance }: LecturaDeTemas): TemaDelCorte[] {
  const temas: TemaDelCorte[] = [];
  const observacion = casosEnObservacion(consultas?.dashboard?.territorial_reports) ?? 0;
  if (observacion > 0) temas.push({ clave: "observacion", rotulo: "Casos en observación", cifra: conteo(observacion, "caso", "casos"), destino: { seccion: "control", pestana: "bandeja" } });
  const sinCelda = normalizeTerritorialCuotasCabecera(avance?.dashboard?.territorial_reports?.advance?.cuotas_cabecera)?.sinCelda ?? 0;
  if (sinCelda > 0) temas.push({ clave: "sin-celda", rotulo: "Encuestas sin celda asignada", cifra: conteo(sinCelda, "encuesta", "encuestas"), destino: { seccion: "insumos", pestana: "mapeo" } });
  return temas;
}

function temasDeAulas({ avance }: LecturaDeTemas): TemaDelCorte[] {
  const tablero = avance?.dashboard?.aulas_universitarias_reports as MonitoreoAulasDashboard | null | undefined;
  const diseno = (tablero?.refuerzos as { diseno?: { sin_resolver?: unknown } } | null | undefined)?.diseno;
  const titulares = Number(diseno?.sin_resolver ?? 0);
  return titulares > 0
    ? [{ clave: "titulares", rotulo: "Titulares por resolver", cifra: conteo(titulares, "aula", "aulas"), destino: { seccion: "control", pestana: "brechas" } }]
    : [];
}

export type FamiliaConTemas = "telefonico" | "acreditacion" | "territorial" | "aulas";

export function temasDelCorte(familia: FamiliaConTemas, lectura: LecturaDeTemas, ahora: Date = new Date()): TemaDelCorte[] {
  const propios = familia === "telefonico" ? temasTelefonicos(lectura)
    : familia === "territorial" ? temasTerritoriales(lectura)
      : familia === "aulas" ? temasDeAulas(lectura)
        : temasDeAcreditacion(lectura);
  return [...propios, ...temasComunes(lectura.consultas ?? lectura.avance ?? null, ahora)];
}

/** "3 temas por revisar", o vacío sin temas. */
export function rotuloDeTemas(n: number): string {
  return n > 0 ? conteo(n, "tema por revisar", "temas por revisar") : "";
}
