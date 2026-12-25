import {
  normalizeTerritorialManzanaEnUso,
  type MonitoreoTerritorialDashboard,
  type MonitoreoTerritorialManzanaEnUsoPedido,
  type MonitoreoTerritorialPhase,
  type TerritorialDecisionDeManzana,
  type TerritorialManzanaEnUso,
  type TerritorialManzanaEnUsoDeUmp,
} from "../../../../../api/client";
import { enumerar } from "../../../../../lib/enumerar";
import { fmt } from "../rotulos";

/**
 * La manzana en uso de cada UMP (ADR 0149). El motor decide cuál manzana representa a la UMP (lo declarado manda;
 * sin declaración, la regla) y publica por qué; esta lectura lo dice en llano y arma las acciones de coordinación:
 * sustituir por el reemplazo, deshacer y decidir sobre los casos de la manzana fuera de uso.
 *
 * Sin `advance.manzana_en_uso` (envío por cuotas, corte viejo) todo devuelve `null` o vacío y la pantalla calla.
 */

export type ManzanaEnUsoDelCorte = {
  datos: TerritorialManzanaEnUso;
  porUmp: ReadonlyMap<string, TerritorialManzanaEnUsoDeUmp>;
  /** De cualquier manzana de la UMP (titular o reemplazo) al id de la titular. */
  umpDeManzana: ReadonlyMap<string, string>;
};

export function manzanaEnUsoDelCorte(reports: MonitoreoTerritorialDashboard | null | undefined): ManzanaEnUsoDelCorte | null {
  const datos = normalizeTerritorialManzanaEnUso(reports?.advance?.manzana_en_uso);
  if (!datos || !datos.umps.length) return null;
  const porUmp = new Map(datos.umps.map((ump) => [ump.umpId, ump]));
  const umpDeManzana = new Map<string, string>();
  for (const ump of datos.umps) {
    for (const id of [ump.titularIdManzana, ump.reemplazoIdManzana, ump.manzanaEnUso]) {
      if (id && !umpDeManzana.has(id)) umpDeManzana.set(id, ump.umpId);
    }
  }
  return { datos, porUmp, umpDeManzana };
}

/** La UMP de una fila: por su `ump_id` si el motor lo publica, si no por la manzana. */
export function usoDeUmp(
  corte: ManzanaEnUsoDelCorte | null,
  umpId: string | undefined,
  idManzana: string | undefined,
): TerritorialManzanaEnUsoDeUmp | null {
  if (!corte) return null;
  const directo = umpId ? corte.porUmp.get(umpId) : undefined;
  if (directo) return directo;
  const porManzana = idManzana ? corte.umpDeManzana.get(idManzana) : undefined;
  return porManzana ? corte.porUmp.get(porManzana) ?? null : null;
}

/** Por qué esa manzana representa a la UMP, en llano. Vacío cuando no hubo sustitución que explicar. */
export function rotuloDeOrigen(uso: TerritorialManzanaEnUsoDeUmp): string {
  switch (uso.origen) {
    case "declarado":
      if (uso.declarado === false) return "Titular declarada por coordinación";
      return uso.declaradoFuente === "registro" ? "Declarado en el registro de coordinación" : "Declarado por coordinación";
    case "inferido":
      return "Sin declarar: la titular no tiene casos";
    case "sin_declaracion":
      return "Sin declarar: sigue la titular";
    case "provisional":
      return "Sin declarar: se usa la manzana con más casos";
    case "sin_titular":
      return "Reemplazo sin titular identificada";
    default:
      return "";
  }
}

export type TonoDeOrigen = "info" | "warn" | "success";

export function tonoDeOrigen(uso: TerritorialManzanaEnUsoDeUmp): TonoDeOrigen {
  if (uso.discrepancia || uso.origen === "provisional" || uso.origen === "sin_declaracion" || uso.origen === "sin_titular") return "warn";
  return uso.origen === "declarado" ? "success" : "info";
}

export const ROTULO_DE_DISCREPANCIA = "Lo declarado no coincide con los casos";

/** "P824, Eduardo Loayza Flores". El nombre sale de quienes llegaron cuando el motor solo trae el código. */
export function textoDeEncuestador(uso: TerritorialManzanaEnUsoDeUmp): string {
  const { codigo } = uso.encuestador;
  if (!codigo && !uso.encuestador.nombre) return "Sin asignar";
  const nombre = uso.encuestador.nombre || uso.llegaron.find((persona) => persona.codigo === codigo)?.nombre || "";
  return [codigo, nombre].filter(Boolean).join(", ");
}

/** "Llegaron" solo cuando dice algo más que el encuestador asignado. */
export function textoDeLlegaron(uso: TerritorialManzanaEnUsoDeUmp): string {
  if (!uso.llegaron.length || !uso.llegaronTexto) return "";
  const soloElAsignado = uso.llegaron.length === 1 && uso.llegaron[0].codigo === uso.encuestador.codigo;
  return soloElAsignado ? "" : uso.llegaronTexto;
}

export function avisoDeOtroEncuestador(uso: TerritorialManzanaEnUsoDeUmp): string {
  return uso.avisos.find((aviso) => aviso.code === "W_MONITOREO_REEMPLAZO_OTRO_ENCUESTADOR")?.message ?? "";
}

export type AccionDeManzana =
  | { clave: "sustituir"; rotulo: string }
  | { clave: "mantener"; rotulo: string }
  | { clave: "deshacer-declaracion"; rotulo: string }
  | { clave: "decidir"; rotulo: string }
  | { clave: "deshacer-decision"; rotulo: string };

/**
 * Lo que coordinación puede hacer desde la fila de la UMP, en el orden en que se muestra.
 * Una UMP que ya cumplió su cuota (completa, también con subsanación) no ofrece pasar al
 * reemplazo: no hay nada que levantar ahí (Gonzalo, 2026-11-16).
 */
export function accionesDeUmp(uso: TerritorialManzanaEnUsoDeUmp, { umpCompleta = false }: { umpCompleta?: boolean } = {}): AccionDeManzana[] {
  const acciones: AccionDeManzana[] = [];
  // Un reemplazo sin titular identificada no tiene UMP que declarar: el motor rechazaría el pedido.
  if (uso.origen === "sin_titular" || uso.umpId.startsWith("sin_titular:")) return acciones;
  if (uso.consulta?.estado === "pendiente" && uso.consulta.opciones.length) {
    acciones.push({ clave: "decidir", rotulo: "Decidir los casos de la otra manzana" });
  }
  if (uso.declarado !== null && uso.declaradoFuente !== "registro") {
    acciones.push({ clave: "deshacer-declaracion", rotulo: uso.declarado ? "Deshacer la sustitución" : "Deshacer la declaración" });
  } else if (uso.reemplazoIdManzana && uso.declarado === null && !(umpCompleta && uso.enUsoTipo === "titular")) {
    acciones.push({
      clave: "sustituir",
      rotulo: uso.enUsoTipo === "reemplazo" ? "Declarar la sustitución" : "Sustituir por el reemplazo",
    });
    // Con casos en las dos y sin declaración sigue la titular; el motor pide que coordinación lo declare.
    if (uso.enUsoTipo === "titular" && (uso.origen === "sin_declaracion" || uso.consulta?.declararManzana)) {
      acciones.push({ clave: "mantener", rotulo: "Mantener la titular" });
    }
  }
  if (uso.consulta?.estado === "decidida") acciones.push({ clave: "deshacer-decision", rotulo: "Deshacer la decisión" });
  return acciones;
}

/** La decisión ya tomada sobre los casos de la manzana fuera de uso, con el rótulo del motor. */
export function textoDeDecision(uso: TerritorialManzanaEnUsoDeUmp): string {
  const consulta = uso.consulta;
  if (consulta?.estado !== "decidida" || !consulta.decision) return "";
  const opcion = consulta.opciones.find((item) => item.decision === consulta.decision);
  return opcion ? `Decidido: ${opcion.rotulo.charAt(0).toLowerCase()}${opcion.rotulo.slice(1)}` : "";
}

export function textoDeConsulta(uso: TerritorialManzanaEnUsoDeUmp): string {
  const consulta = uso.consulta;
  if (consulta?.estado !== "pendiente") return "";
  // Si la decisión anterior dejó de aplicarse (cambió la manzana en uso), el motor dice por qué.
  const cambio = uso.avisos.find((aviso) => aviso.code === "W_MONITOREO_DECISION_MANZANA_CAMBIO")?.message;
  return [fraseDeConsulta(uso.enUsoTipo, consulta.casosFueraDeUso), cambio].filter(Boolean).join(" ");
}

/** "Casos en las dos manzanas: se usa la titular y 6 casos quedan en el reemplazo. Suman a la UMP hasta que se decida." */
export function fraseDeConsulta(enUsoTipo: "titular" | "reemplazo", casosFueraDeUso: number): string {
  const enUso = enUsoTipo === "reemplazo" ? "el reemplazo" : "la titular";
  const fuera = enUsoTipo === "reemplazo" ? "la titular" : "el reemplazo";
  const n = casosFueraDeUso;
  return `Casos en las dos manzanas: se usa ${enUso} y ${fmt(n)} ${n === 1 ? "caso queda" : "casos quedan"} en ${fuera}. Suman a la UMP hasta que se decida.`;
}

function plural(n: number, uno: string, varios: string): string {
  return `${fmt(n)} ${n === 1 ? uno : varios}`;
}

/** Las líneas del resumen sobre la tabla; vacío si no hubo sustituciones ni consultas. */
export function resumenDeManzanaEnUso(datos: TerritorialManzanaEnUso): string[] {
  const { resumen } = datos;
  const lineas: string[] = [];
  if (resumen.sustituidas > 0) {
    const masCasos = Math.max(0, resumen.sustituidas - resumen.declaradas - resumen.inferidas);
    const origen = [
      resumen.declaradas ? `${fmt(resumen.declaradas)} por declaración de coordinación` : "",
      resumen.inferidas ? `${fmt(resumen.inferidas)} porque la titular no tiene casos` : "",
      masCasos ? `${fmt(masCasos)} porque el reemplazo tiene más casos` : "",
    ].filter(Boolean);
    lineas.push(`${plural(resumen.sustituidas, "UMP usa su reemplazo", "UMP usan su reemplazo")}${origen.length ? `: ${enumerar(origen)}` : ""}.`);
  }
  if (resumen.consultasPendientes > 0) {
    lineas.push(`${plural(resumen.consultasPendientes, "UMP tiene", "UMP tienen")} casos en la titular y en su reemplazo: suman mientras coordinación decide.`);
  }
  if (resumen.discrepancias > 0) {
    lineas.push(`${plural(resumen.discrepancias, "UMP con lo declarado distinto de lo que dicen los casos", "UMP con lo declarado distinto de lo que dicen los casos")}.`);
  }
  return lineas;
}

/** Avisos del motor que no son de una UMP (reemplazo sin titular, titular desconocida); los informativos no van. */
export function avisosGenerales(datos: TerritorialManzanaEnUso): string[] {
  return datos.avisos
    .filter((aviso) => aviso.level !== "info" && aviso.code !== "W_MONITOREO_CONSULTAS_MANZANA_PENDIENTES")
    .map((aviso) => aviso.message);
}

// ---------------------------------------------------------------------------
// El diálogo de coordinación (`panel=manzana&foco=<acción>:<ump_id>`): enlazable, y el foco dice qué se hace y a
// qué UMP, así un enlace guardado abre la misma pregunta.
// ---------------------------------------------------------------------------

export type ClaveDeAccion = AccionDeManzana["clave"];

const CLAVES_DE_ACCION: readonly ClaveDeAccion[] = ["sustituir", "mantener", "deshacer-declaracion", "decidir", "deshacer-decision"];

export function focoDeAccion(clave: ClaveDeAccion, umpId: string): string {
  return `${clave}:${umpId}`;
}

export function leerFocoDeAccion(foco: string | null | undefined): { clave: ClaveDeAccion; umpId: string } | null {
  const [clave, umpId] = String(foco ?? "").split(":");
  if (!umpId || !(CLAVES_DE_ACCION as readonly string[]).includes(clave)) return null;
  return { clave: clave as ClaveDeAccion, umpId: umpId.trim() };
}

export type EleccionDeManzana = { motivo: string; decision: TerritorialDecisionDeManzana | "" };

/** El cuerpo del POST, o el motivo por el que todavía no se puede enviar. */
export function pedidoDeAccion(
  clave: ClaveDeAccion,
  umpId: string,
  fase: MonitoreoTerritorialPhase | undefined,
  eleccion: EleccionDeManzana,
): { pedido: MonitoreoTerritorialManzanaEnUsoPedido } | { falta: string } {
  const motivo = eleccion.motivo.trim();
  const base = fase ? { fase } : {};
  if (clave === "sustituir") {
    if (!motivo) return { falta: "Escribe el motivo de la sustitución." };
    return { pedido: { ...base, accion: "declarar", ump_id: umpId, sustituir: true, motivo } };
  }
  if (clave === "mantener") {
    return { pedido: { ...base, accion: "declarar", ump_id: umpId, sustituir: false, ...(motivo ? { motivo } : {}) } };
  }
  if (clave === "decidir") {
    if (!eleccion.decision) return { falta: "Elige qué hacer con esos casos." };
    return { pedido: { ...base, accion: "decidir", ump_id: umpId, decision: eleccion.decision, ...(motivo ? { motivo } : {}) } };
  }
  return { pedido: { ...base, accion: "deshacer", ump_id: umpId, que: clave === "deshacer-decision" ? "decision" : "declaracion" } };
}

/** Lo que devuelve la UMP a como estaba; `null` si no se conoce lo que había (una decisión que se deshizo). */
export function pedidoParaDeshacer(
  hecho: MonitoreoTerritorialManzanaEnUsoPedido,
  antes: Pick<TerritorialManzanaEnUsoDeUmp, "declarado" | "declaradoMotivo"> | null,
): MonitoreoTerritorialManzanaEnUsoPedido | null {
  const base = { ...(hecho.fase ? { fase: hecho.fase } : {}), ump_id: hecho.ump_id };
  if (hecho.accion === "decidir") return { ...base, accion: "deshacer", que: "decision" };
  if (hecho.accion === "deshacer" && hecho.que !== "declaracion") return null;
  if (antes?.declarado != null) return { ...base, accion: "declarar", sustituir: antes.declarado, ...(antes.declaradoMotivo ? { motivo: antes.declaradoMotivo } : {}) };
  return hecho.accion === "declarar" ? { ...base, accion: "deshacer", que: "declaracion" } : null;
}

export const TITULO_DE_ACCION: Record<ClaveDeAccion, string> = {
  sustituir: "Sustituir por el reemplazo",
  mantener: "Mantener la titular",
  "deshacer-declaracion": "Deshacer la declaración",
  decidir: "Casos en las dos manzanas",
  "deshacer-decision": "Deshacer la decisión",
};

export const BOTON_DE_ACCION: Record<ClaveDeAccion, string> = {
  sustituir: "Sustituir",
  mantener: "Mantener",
  "deshacer-declaracion": "Deshacer",
  decidir: "Guardar la decisión",
  "deshacer-decision": "Deshacer",
};

/** La consecuencia que no se ve en la tabla, en una frase. */
export function consecuenciaDeAccion(clave: ClaveDeAccion, uso: TerritorialManzanaEnUsoDeUmp | null): string {
  if (clave === "sustituir") return "La UMP pasa a contarse con la manzana de reemplazo; la titular deja de figurar como incompleta.";
  if (clave === "mantener") return "Queda declarado que la UMP se cuenta con su manzana titular.";
  if (clave === "deshacer-declaracion") return "La manzana en uso vuelve a salir de los casos, sin declaración.";
  if (clave === "deshacer-decision") return "Los casos de la otra manzana vuelven a sumar a la UMP mientras se decide.";
  return uso ? textoDeConsulta(uso) : "";
}
