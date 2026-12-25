// Traspaso a Monitoreo (ADR 0155 §3): qué recibe Monitoreo de una campaña, cómo le llega, dónde lo lee y en qué
// estado está. La misma tabla en aulas, telefónica y territorial; aquí se arman sus filas a partir de lo que ya
// llega del backend, sin red, para probarlas con Vitest.
//
// Regla del traspaso: cada fila sale de un dato real. Un estado que la app no puede saber se pinta como
// "Sin dato" con su causa en el detalle del estado; nunca se supone "Al día".

import type { CollectionDeployment, CollectionHandoffReceipt, CollectionPlan } from "../../../api/recopiladores";
import type { CampanaSeguimiento } from "../../../api/mailSeguimiento";
import type { AsignacionTerritorial, UnidadesTerritoriales } from "../../../api/materialTerritorial";
import type { TablasConstruidas } from "../../../api/monitoreoAulasTablas";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import { enumerar } from "../../../lib/enumerar";
import { formatoConteo } from "../../../lib/formatoNumero";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import { aulasFueraDeMuestra, esFueraDeMuestra } from "../aulas/fueraDeMuestra";
import { formaDelOperativo } from "../formaDelOperativo";
import { encuestadoresPorUnidad } from "../territorial/modeloCuotas";
import { armarTablero } from "../territorial/modeloTablero";
import { armarTableroCuotas } from "../territorial/modeloTableroCuotas";
import { fechaDelEnvio } from "../territorial/modeloUnidades";
import { unidadesConAcceso } from "../aulas/coberturaDeAccesos";

/** Las formas en que un dato pasa entre Material y Monitoreo. */
export type ComoLlega = "toma" | "recibo" | "consulta" | "vuelve" | "lee";

/** Lo que tiene que hacer la persona: nada, entregar, o esperar lo que decide Monitoreo. */
export const COMO_LLEGA: Readonly<Record<ComoLlega, string>> = {
  toma: "Automática",
  recibo: "Con el botón Entregar",
  consulta: "Automática",
  vuelve: "De Monitoreo a Material",
  lee: "Automática",
};

export type EstadoDelTraspaso = "al-dia" | "desactualizado" | "sin-entregar" | "sin-dato";

export const ESTADOS_DEL_TRASPASO: Readonly<Record<EstadoDelTraspaso, { rotulo: string; tono: ChromeStatusTone }>> = {
  "al-dia": { rotulo: "Al día", tono: "success" },
  desactualizado: { rotulo: "Desactualizado", tono: "warn" },
  "sin-entregar": { rotulo: "Sin entregar", tono: "neutral" },
  "sin-dato": { rotulo: "Sin dato", tono: "neutral" },
};

export type FilaDelTraspaso = {
  id: string;
  /** El insumo que recibe Monitoreo. */
  que: string;
  /** El dato que lo describe en esta campaña. */
  detalle: string;
  como: ComoLlega;
  /** Dónde lo lee Monitoreo: sección y pestaña, con el nombre que ve el usuario. */
  donde: string;
  estado: EstadoDelTraspaso;
  /** Rótulo propio del estado cuando dice más que el genérico ("Completa", "Sin construir"). */
  rotuloEstado?: string;
  /** La causa del estado: se lee bajo el chip cuando el estado no es "Al día". */
  causa?: string;
  /** Una acción que resuelve lo que falta en la fila (la pone el componente que conoce la navegación). */
  accion?: "ir-a-accesos" | "reintentar";
};

export function rotuloDelEstado(fila: Pick<FilaDelTraspaso, "estado" | "rotuloEstado">): string {
  return fila.rotuloEstado ?? ESTADOS_DEL_TRASPASO[fila.estado].rotulo;
}

const de = (n: number, singular: string, plural = `${singular}s`) => `${formatoConteo(n)} ${n === 1 ? singular : plural}`;

// ---- Aulas ------------------------------------------------------------------------------------------------------

/** Lo que dice Monitoreo del Sheets del estudio: `null` mientras se lee, `"error"` si la lectura falló. */
export type LecturaDeTablas = TablasConstruidas | null | "error";

export type DatosDelTraspasoAulas = {
  plan: CollectionPlan | null;
  deployment: CollectionDeployment | null;
  receipt: CollectionHandoffReceipt | null;
  tablas: LecturaDeTablas;
};

/** Las hojas del libro que Monitoreo comprueba (`.malp_hojas_equipo()` y `.malp_hojas_app()` en el motor). */
export const HOJAS_DEL_LIBRO = ["Aulas Agendadas", "Aulas Aplicadas (Campo)", "Base de control", "Plan del día", "Avance de campo", "Avance de agendación"] as const;

function filaDelPlan({ plan, receipt }: DatosDelTraspasoAulas): FilaDelTraspaso {
  const base = { id: "plan", que: "Cursos-horario", como: "recibo" as const, donde: "Insumos › Fuentes, Entrega de Material" };
  if (!plan) return { ...base, detalle: "Falta sembrar el plan en Cursos-horario.", estado: "sin-entregar", rotuloEstado: "Sin plan" };
  const forma = formaDelOperativo(plan.units.filter((u) => !esFueraDeMuestra(u)));
  const fuera = aulasFueraDeMuestra(plan).length;
  const detalle = `${enumerar([de(forma.titulares, "titular", "titulares"), de(forma.reservas, "reserva"), forma.banco ? `${formatoConteo(forma.banco)} en banco` : null, fuera ? `${formatoConteo(fuera)} fuera de la muestra` : null])}${plan.input_fingerprint ? ", con su huella" : ""}`;
  if (!receipt) return { ...base, detalle, estado: "sin-entregar" };
  if (receipt.plan_fingerprint && plan.input_fingerprint && receipt.plan_fingerprint !== plan.input_fingerprint) {
    return { ...base, detalle, estado: "desactualizado", causa: "La lista cambió después de la entrega. Hace falta entregar de nuevo." };
  }
  return { ...base, detalle, estado: "al-dia" };
}

function filaDeAccesos({ deployment, receipt }: DatosDelTraspasoAulas): FilaDelTraspaso {
  const base = { id: "accesos", que: "Enlaces por aula", como: "recibo" as const, donde: "Insumos › Fuentes, Entrega de Material" };
  if (!deployment) {
    return { ...base, detalle: "Falta preparar los enlaces.", estado: "sin-entregar", rotuloEstado: "Sin preparar", accion: "ir-a-accesos" };
  }
  const total = deployment.coverage.units_total;
  // Contadas con la comprobación de la fila de Vinculación, no con la cobertura guardada (M43).
  const detalle = `${formatoConteo(Math.min(unidadesConAcceso(deployment).size, total))} de ${de(total, "aula")} con enlace`;
  if (!receipt) {
    return deployment.status === "stale"
      ? { ...base, detalle, estado: "sin-entregar", causa: "Los enlaces cambiaron. Hace falta prepararlos de nuevo." }
      : { ...base, detalle, estado: "sin-entregar" };
  }
  const huella = deployment.deployment_fingerprint ?? "";
  if (deployment.status === "stale" || (huella && receipt.deployment_fingerprint && huella !== receipt.deployment_fingerprint)) {
    return { ...base, detalle, estado: "desactualizado", causa: "Los enlaces cambiaron después de la entrega. Hace falta entregar de nuevo." };
  }
  return { ...base, detalle, estado: "al-dia" };
}

function filaDeTablas({ tablas }: DatosDelTraspasoAulas): FilaDelTraspaso {
  const base = { id: "tablas", que: "Tablas del Sheets", como: "toma" as const, donde: "Control", detalle: enumerar([...HOJAS_DEL_LIBRO]) };
  if (tablas === null) return { ...base, estado: "sin-dato", rotuloEstado: "Leyendo" };
  if (tablas === "error") return { ...base, estado: "sin-dato", causa: "No se pudo leer el Sheets del estudio." };
  const libro = tablas.libro;
  if (!libro.destino) return { ...base, estado: "sin-entregar", rotuloEstado: "Sin construir", causa: "Todavía no hay un Sheets del estudio enlazado." };
  if (libro.existe === null) return { ...base, estado: "sin-dato", causa: "No se pudo leer el Sheets ahora: no se sabe si las tablas están." };
  if (libro.faltan.length) {
    const ninguna = HOJAS_DEL_LIBRO.every((h) => libro.faltan.includes(h));
    return {
      ...base,
      estado: ninguna ? "sin-entregar" : "desactualizado",
      rotuloEstado: ninguna ? "Sin construir" : `${libro.faltan.length === 1 ? "Falta" : "Faltan"} ${de(libro.faltan.length, "hoja")}`,
      causa: `En el Sheets faltan: ${enumerar(libro.faltan)}.`,
    };
  }
  return { ...base, estado: "al-dia" };
}

export function filasDelTraspasoAulas(datos: DatosDelTraspasoAulas): FilaDelTraspaso[] {
  return [filaDelPlan(datos), filaDeAccesos(datos), filaDeTablas(datos)];
}

// ---- Territorial ------------------------------------------------------------------------------------------------

/** La asignación guardada: `null` mientras se lee; `"error"` si la lectura falló. */
export type LecturaDeAsignacion = AsignacionTerritorial | null | "error";

/** Cuántas unidades del envío tienen encuestador, con la unidad que se asigna en este envío. */
export type CoberturaDeAsignacion = { asignadas: number; total: number; singular: string; plural: string; que: string };

/**
 * La unidad que se asigna depende del envío: la UMP titular en UMP; en cuotas, la ficha si el envío trae fichas
 * y si no la zona (ADR 0147). Se cuenta con los mismos modelos que pintan el tablero de la entrega.
 */
export function coberturaDeAsignacion(unidades: UnidadesTerritoriales, asignacion: AsignacionTerritorial | null): CoberturaDeAsignacion {
  if (unidades.kind !== "cuotas") {
    const t = armarTablero(unidades, asignacion);
    return { asignadas: t.asignadas, total: t.total, singular: "UMP", plural: "UMP", que: "Asignación de UMP" };
  }
  if (unidades.fichas.length) {
    const t = armarTableroCuotas(unidades, asignacion)?.tablero;
    return { asignadas: t?.asignadas ?? 0, total: unidades.fichas.length, singular: "ficha", plural: "fichas", que: "Encuestador por ficha" };
  }
  const porZona = encuestadoresPorUnidad(asignacion);
  const asignadas = unidades.zonas.filter((z) => (porZona.get(z.id_zona) ?? []).length > 0).length;
  return { asignadas, total: unidades.zonas.length, singular: "zona", plural: "zonas", que: "Encuestador por zona" };
}

function filaDeAsignacion(lectura: LecturaDeAsignacion, cobertura: CoberturaDeAsignacion): FilaDelTraspaso {
  const base = { id: "asignacion", que: cobertura.que, como: "consulta" as const, donde: "Control › Equipo" };
  const detalle = `${formatoConteo(cobertura.asignadas)} de ${de(cobertura.total, cobertura.singular, cobertura.plural)} con encuestador`;
  if (lectura === null) return { ...base, detalle: "Leyendo la asignación guardada", estado: "sin-dato", rotuloEstado: "Leyendo" };
  if (lectura === "error") return { ...base, detalle: "Asignación sin leer", estado: "sin-dato", rotuloEstado: "Sin leer", causa: "No se pudo leer la asignación guardada.", accion: "reintentar" };
  if (lectura.desactualizada) return { ...base, detalle, estado: "desactualizado", causa: "La asignación guardada es de un envío anterior de Hojas de ruta." };
  if (!cobertura.asignadas) return { ...base, detalle, estado: "sin-entregar", rotuloEstado: "Sin asignar" };
  if (cobertura.asignadas < cobertura.total) return { ...base, detalle, estado: "desactualizado", rotuloEstado: "Incompleta" };
  return { ...base, detalle, estado: "al-dia", rotuloEstado: "Completa" };
}

function filaDeMuestra(unidades: UnidadesTerritoriales): FilaDelTraspaso {
  const cuotas = unidades.kind === "cuotas";
  const cuando = fechaDelEnvio(unidades.enviado_at);
  const detalle = `${cuando ? `Envío de Hojas de ruta del ${cuando}` : "Envío de Hojas de ruta"}${unidades.sample_fingerprint ? ", con huella" : ""}`;
  const base = { id: "muestra", que: cuotas ? "Zonas y cuotas" : "Muestra", detalle, como: "lee" as const, donde: cuotas ? "Modelo › Cuotas" : "Modelo › Metas y muestra" };
  if (unidades.stale) return { ...base, estado: "desactualizado", causa: "Hojas de ruta volvió a hacer la selección aleatoria después de este envío." };
  return { ...base, estado: "al-dia" };
}

export function filasDelTraspasoTerritorial(
  unidades: UnidadesTerritoriales,
  lectura: LecturaDeAsignacion,
  cobertura: CoberturaDeAsignacion,
): FilaDelTraspaso[] {
  return [filaDeAsignacion(lectura, cobertura), filaDeMuestra(unidades)];
}

// ---- Correo ----------------------------------------------------------------------------------------------------

/** Lo que Material sabe de una campaña de correo para el traspaso: sus envíos y cuántos tienen fecha. */
export type EnviosDeCampana = { campaign_id: string; envios: number; sinFecha: number };

/** Quién respondió, por campaña: `null` mientras se lee, `"error"` si la lectura falló. */
export type LecturaDeRespuestas = readonly CampanaSeguimiento[] | null | "error";

export type DatosDelTraspasoCorreo = { campanas: readonly EnviosDeCampana[]; seguimiento: LecturaDeRespuestas };

const DONDE_CORREO = "Control › Correo";

function filaDeContactos(seguimiento: LecturaDeRespuestas): FilaDelTraspaso {
  const base = { id: "contactos", que: "Contactos", como: "lee" as const, donde: DONDE_CORREO };
  if (seguimiento === null) return { ...base, detalle: "Leyendo las listas importadas", estado: "sin-dato", rotuloEstado: "Leyendo" };
  if (seguimiento === "error") return { ...base, detalle: "Listas por público", estado: "sin-dato", causa: "No se pudo leer el seguimiento de las campañas." };
  const conLista = seguimiento.filter((c) => c.contactos);
  if (!conLista.length) {
    return { ...base, detalle: "Ninguna lista importada", estado: "sin-entregar", rotuloEstado: "Sin lista", causa: "Ninguna campaña tiene su Excel de contactos importado." };
  }
  const personas = conLista.reduce((n, c) => n + c.personas, 0);
  const conEnlace = conLista.reduce((n, c) => n + c.con_enlace, 0);
  const detalle = `${formatoConteo(conEnlace)} de ${de(personas, "persona")} con enlace, en ${de(conLista.length, "campaña")}`;
  if (conLista.length < seguimiento.length) {
    const faltan = seguimiento.length - conLista.length;
    return { ...base, detalle, estado: "desactualizado", rotuloEstado: `${faltan === 1 ? "Falta" : "Faltan"} ${de(faltan, "lista")}`, causa: "Hay campañas sin su Excel de contactos importado." };
  }
  return { ...base, detalle, estado: "al-dia" };
}

function filaDeEnvios({ campanas }: DatosDelTraspasoCorreo): FilaDelTraspaso {
  const base = { id: "envios", que: "Envíos", como: "lee" as const, donde: DONDE_CORREO };
  const total = campanas.reduce((n, c) => n + c.envios, 0);
  const sinFecha = campanas.reduce((n, c) => n + c.sinFecha, 0);
  if (!total) return { ...base, detalle: "Ningún envío", estado: "sin-entregar", rotuloEstado: "Sin envíos", causa: "Las campañas no tienen envíos todavía." };
  const detalle = `${de(total, "envío")} en ${de(campanas.length, "campaña")}`;
  if (sinFecha) return { ...base, detalle, estado: "sin-dato", causa: `${de(sinFecha, "envío")} sin fecha prevista: Monitoreo no puede ubicarlos en el calendario.` };
  return { ...base, detalle, estado: "al-dia" };
}

function filaDeRespuestas(seguimiento: LecturaDeRespuestas): FilaDelTraspaso {
  const base = { id: "respuestas", que: "Respuestas", como: "vuelve" as const, donde: DONDE_CORREO };
  if (seguimiento === null) return { ...base, detalle: "Leyendo las respuestas", estado: "sin-dato", rotuloEstado: "Leyendo" };
  if (seguimiento === "error") return { ...base, detalle: "Respuestas por público", estado: "sin-dato", causa: "No se pudo leer el seguimiento de las campañas." };
  const leidas = seguimiento.filter((c) => c.respondieron !== null);
  if (!leidas.length) {
    return { ...base, detalle: "Sin lectura", estado: "sin-dato", causa: "Todavía no se leyó quién respondió: falta actualizarlo en la plataforma de la encuesta." };
  }
  const respondieron = leidas.reduce((n, c) => n + (c.respondieron ?? 0), 0);
  const personas = leidas.reduce((n, c) => n + c.personas, 0);
  const detalle = `${formatoConteo(respondieron)} de ${de(personas, "persona")}, en ${de(leidas.length, "campaña")} con lectura`;
  if (leidas.length < seguimiento.length) {
    return { ...base, detalle, estado: "desactualizado", causa: "Hay campañas cuya lectura de respuestas falta: no se sabe quién respondió en ellas." };
  }
  return { ...base, detalle, estado: "al-dia" };
}

export function filasDelTraspasoCorreo(datos: DatosDelTraspasoCorreo): FilaDelTraspaso[] {
  return [filaDeContactos(datos.seguimiento), filaDeEnvios(datos), filaDeRespuestas(datos.seguimiento)];
}

// ---- Lo que Monitoreo conecta por su cuenta y a dónde lleva "Abrir Monitoreo" -----------------------------------

export const PROPIO_TELEFONICO = "Las respuestas de la plataforma, en Insumos › Fuentes.";
export const PROPIO_CORREO = "Los reportes de Mailchimp (rebotes, bajas y quejas), en Control › Correo.";
export const PROPIO_TERRITORIAL = "El padrón de encuestadores, en Insumos › Padrón, y las respuestas de la plataforma, en Insumos › Conexiones.";

export const A_MONITOREO_CORREO = serializarDireccion({ modulo: "monitoreo", modo: "acreditacion", seccion: "control", pestana: "correo" });
export const A_MONITOREO_TERRITORIAL = serializarDireccion({ modulo: "monitoreo", modo: "territorial", seccion: "insumos", pestana: "conexiones" });
