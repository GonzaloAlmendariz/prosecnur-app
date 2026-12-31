import { chipsDeEstados } from "../insumos/estadosModel";
import { porcentajeDelAvance } from "../../../../../lib/porcentajeDelAvance";
import { chipsDeRitmo } from "../avance/chipsDeRitmo";
import { cruceDeLlave } from "../insumos/llaveModel";
import { useMemo, useRef } from "react";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import type { BarraDelModo } from "../../../shell/BarraDelModo";
import type { MetricaDeSeccion } from "../../../shell/metricaDeSeccion";
import { fmt } from "../formato";
import { rotuloDelSegmento, variableDeCuotas } from "../segmentoDeCuotas";
import { ROTULO_DE_META_UNICA, esVariableDeMetaUnica } from "../metaUnica";
import { origenDeEfectivas, sufijoDeOrigen, type OrigenDeEfectivas } from "../avance/origenDeEfectivas";
import { useVariableDeCuotasElegida } from "../avance/variableElegida";
import { filasDeBloque } from "./bloques";
import { avanceContraMetas } from "../../../core/avanceContraMetas";
import { partesDeLima } from "../../../core/barraComun";
import { chipsDeInsistencia } from "../control/insistenciaModel";
import { contarDesvios } from "../control/equipoModel";
import { construirRespuestas, cortasPorOperador, duenoDeLasCortas } from "../control/respuestasModel";
import { construirAvisos } from "../control/avisosModel";
import { buildTelefonicoStatusMatrix } from "../telefonicoTeamModel";
import * as formatoFecha from "../../../../../lib/formatoFecha";

/**
 * Lo que la barra del modo telefónico dice en todas las pestañas: el eje de
 * cuota, cuánto falta, el corte, el estado y las insignias de Control y
 * Avance. Las cifras salen de los mismos bloques que Avance › Cuotas
 * (`cuotas_variable`) y Control › Discrepancias (`comparacion_codpulso`).
 */

export type CuotaParaLaBarra = {
  actor: string;
  meta: number | null;
  effective: number;
  missing: number | null;
};

export type ResumenDelModoTelefonico = {
  ejeDeCuota: string | null;
  meta: number | null;
  faltan: number | null;
  efectivas: number;
  /**
   * Casos en que la plataforma y la hoja no dicen lo mismo: las filas de
   * Control › Discrepancias (`discrepancias_telefonicas`). Es la insignia de
   * Control y el chip de esa pestaña; la misma cifra en los dos sitios.
   */
  porRevisar: number | null;
  /** De dónde salen las efectivas (`origenDeEfectivas.ts`). */
  origen?: OrigenDeEfectivas;
};

export { filasDeBloque } from "./bloques";

export function resumenDelModo({
  cuotas,
  variables,
  porRevisar,
  origen = "kobo",
  elegida = null,
}: {
  cuotas: readonly CuotaParaLaBarra[];
  origen?: OrigenDeEfectivas;
  /** La variable elegida en Avance › Cuotas (R5 paso 2): la barra nombra la misma. */
  elegida?: string | null;
  /** Columnas `Variable` y `Meta` de las filas de cuota, para nombrar el eje (`variableDeCuotas`). */
  variables: ReadonlyArray<{ variable: unknown; meta?: unknown }>;
  porRevisar: number | null;
}): ResumenDelModoTelefonico {
  const segmento = cuotas.length ? variableDeCuotas(variables, "", elegida) : "";
  // La misma fórmula que el total de Avance › Cuotas: lo que falta se suma por
  // cuota sin compensar (`avanceContraMetas`), así la barra, Cuotas y Ritmo
  // dicen la misma cifra.
  const avance = avanceContraMetas(cuotas.map((item) => ({ efectivas: item.effective, meta: item.meta })));
  return {
    origen,
    // Con meta única no hay valores que contar: el eje se nombra solo.
    ejeDeCuota: !segmento ? null : esVariableDeMetaUnica(segmento)
      ? ROTULO_DE_META_UNICA
      : `${rotuloDelSegmento(segmento)}, ${fmt(cuotas.length)} ${cuotas.length === 1 ? "valor" : "valores"}`,
    meta: avance.meta,
    faltan: avance.faltan,
    efectivas: avance.efectivas,
    porRevisar,
  };
}

/** Viven en `core/barraComun.ts`: la píldora es común a los modos (§2a). */
export { corteCorto, estadoDelModo } from "../../../core/barraComun";

export function indicadoresDelModo(resumen: ResumenDelModoTelefonico): BarraDelModo["indicadores"] {
  return [
    {
      etiqueta: "Eje de cuota",
      valor: resumen.ejeDeCuota ?? "Por definir",
    },
    resumen.meta != null && resumen.faltan != null
      ? {
        etiqueta: "Faltan",
        valor: `${fmt(resumen.faltan)} de ${fmt(resumen.meta)}`,
        tono: resumen.faltan > 0 ? "falta" as const : "cumple" as const,
        detalle: `${fmt(resumen.efectivas)} efectivas${sufijoDeOrigen(resumen.origen)} de una meta de ${fmt(resumen.meta)}`,
      }
      : { etiqueta: "Faltan", valor: "Sin metas" },
  ];
}

/**
 * Insignias de las píldoras: casos por revisar en Control y avance en Avance.
 * El avance lleva su base (L20): las efectivas y la meta de Avance › Cuotas,
 * el mismo par que su chip «423 de 400 efectivas».
 */
export function insigniasDelModo(resumen: ResumenDelModoTelefonico): Partial<Record<"control" | "avance", MetricaDeSeccion>> {
  const insignias: Partial<Record<"control" | "avance", MetricaDeSeccion>> = {};
  if (resumen.porRevisar != null && resumen.porRevisar > 0) {
    insignias.control = { valor: fmt(resumen.porRevisar), lectura: casosQueNoCoinciden(resumen.porRevisar) };
  }
  if (resumen.meta != null && resumen.meta > 0) {
    insignias.avance = {
      valor: porcentajeDelAvance(resumen.efectivas, resumen.meta) ?? "",
      base: `${fmt(resumen.efectivas)}/${fmt(resumen.meta)}`,
      lectura: `${fmt(resumen.efectivas)} efectivas${sufijoDeOrigen(resumen.origen)} de una meta de ${fmt(resumen.meta)}`,
    };
  }
  return insignias;
}

/**
 * El resumen del corte que esté a la vista y, si la sección cargada no trae
 * los bloques de cuota (cada sección pide su propio corte), el último que sí
 * los trajo: la barra no puede decir «Sin metas» sólo porque se pasó a Insumos.
 */
export function useResumenDelModo(
  reports: MonitoreoAcreditacionReports | null,
  leerCuotas: (reports: MonitoreoAcreditacionReports, elegida?: string | null) => readonly CuotaParaLaBarra[],
  leerComparacion: (filas: Array<Record<string, unknown>>) => { mismatch: number },
): ResumenDelModoTelefonico | null {
  const ultimo = useRef<ResumenDelModoTelefonico | null>(null);
  const { elegida } = useVariableDeCuotasElegida();
  return useMemo(() => {
    if (!reports) return ultimo.current;
    const filasDeCuota = filasDeBloque(reports, ["cuotas_variable", "cuotas_telefonicas", "cuotas_por_variable"]);
    const comparacion = filasDeBloque(reports, ["comparacion_codpulso", "campo_vs_plataforma_codpulso"]);
    const discrepancias = discrepanciasDelCorte(reports);
    if (!filasDeCuota.length && !comparacion.length && discrepancias == null) return ultimo.current;
    const cuotas = filasDeCuota.length ? leerCuotas(reports, elegida) : [];
    const nuevo = resumenDelModo({
      origen: origenDeEfectivas(filasDeCuota),
      elegida,
      cuotas,
      variables: filasDeCuota.map((fila) => ({ variable: fila.Variable, meta: fila.Meta })),
      // Las filas de Discrepancias; un corte anterior a ese bloque cuenta las diferencias del cruce.
      porRevisar: discrepancias ?? (comparacion.length ? leerComparacion(comparacion).mismatch : ultimo.current?.porRevisar ?? null),
    });
    const fusionado = cuotas.length || !ultimo.current
      ? nuevo
      : { ...ultimo.current, porRevisar: nuevo.porRevisar };
    ultimo.current = fusionado;
    return fusionado;
  }, [reports, leerCuotas, leerComparacion, elegida]);
}

/** "14 casos que no coinciden": la insignia de Control dicha entera. */
export function casosQueNoCoinciden(casos: number) {
  return `${fmt(casos)} ${casos === 1 ? "caso que no coincide" : "casos que no coinciden"}`;
}

/** Filas de `discrepancias_telefonicas`; `null` si el corte no trae el bloque. */
export function discrepanciasDelCorte(reports: MonitoreoAcreditacionReports | null | undefined): number | null {
  const hoja = reports?.sheets?.find((item) => item.id === "monitoreo_telefonico");
  if (!hoja?.blocks.some((bloque) => String(bloque.id).toLowerCase() === "discrepancias_telefonicas")) return null;
  return filasDeBloque(reports, ["discrepancias_telefonicas"]).length;
}

/** Chips de contexto de la cabecera de pestaña. */
export function chipsDeCabecera(
  direccion: { seccion: string; pestana: string },
  resumen: ResumenDelModoTelefonico | null,
  reports: MonitoreoAcreditacionReports | null,
  state?: MonitoreoState | null,
): string[] {
  const clave = `${direccion.seccion}/${direccion.pestana}`;
  if (clave === "avance/cuotas" && resumen?.meta) {
    return [`${fmt(resumen.efectivas)} de ${fmt(resumen.meta)} efectivas`];
  }
  if (clave === "control/insistencia") return chipsDeInsistencia(reports);
  if (clave === "control/barrido") return chipsDeBarrido(reports, state);
  if (clave === "control/equipo") return chipsDeEquipo(reports);
  if (clave === "control/respuestas") return chipsDeRespuestas(reports);
  if (clave === "control/discrepancias") {
    const casos = discrepanciasDelCorte(reports);
    return casos ? [casosQueNoCoinciden(casos)] : [];
  }
  if (clave === "control/avisos") return chipsDeAvisos(reports, state?.synced_at);
  if (clave === "avance/ritmo") return chipsDeRitmo(reports, state);
  if (clave === "insumos/llave") {
    const cruce = cruceDeLlave(construirRespuestas({ reports, segmento: "" }));
    return cruce.total ? [`${fmt(cruce.cruzan)} de ${fmt(cruce.total)} envíos válidos cruzan con la base`] : [];
  }
  if (clave === "insumos/estados") return chipsDeEstados(reports, state?.config?.operational_model?.state_rules ?? []);
  return [];
}

/** «631 de 2,296 casos llamados» y cuándo se leyó la hoja. */
function chipsDeBarrido(reports: MonitoreoAcreditacionReports | null, state?: MonitoreoState | null): string[] {
  const resumen = filasDeBloque(reports, ["resumen_telefonico"]);
  const valor = (indicador: string) => {
    const fila = resumen.find((item) => String(item.Indicador ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === indicador);
    return fila ? Number(fila.Casos) : null;
  };
  const chips: string[] = [];
  const llamados = valor("casos barridos");
  const total = valor("total telefonico");
  if (llamados != null && total != null) chips.push(`${fmt(llamados)} de ${fmt(total)} casos llamados`);
  const hoja = (state?.sources ?? []).find((fuente) => fuente.enabled && fuente.role === "barrido" && fuente.last_sync_at);
  // En hora de Lima, como el Corte de la barra: con el huso del equipo la misma lectura daba dos horas distintas.
  const fecha = hoja?.last_sync_at ? formatoFecha.enLima(hoja.last_sync_at) : null;
  if (fecha) chips.push(`Hoja leída el ${formatoFecha.fechaYHora(fecha)}`);
  return chips;
}

/** Cuántos avisos hay de cada nivel. */
function chipsDeAvisos(reports: MonitoreoAcreditacionReports | null, corte?: string | null): string[] {
  const { porNivel } = construirAvisos(reports, corte);
  const chip = (cantidad: number, uno: string, varios: string) => (cantidad ? [`${fmt(cantidad)} ${cantidad === 1 ? uno : varios}`] : []);
  return [...chip(porNivel.alta, "alto", "altos"), ...chip(porNivel.media, "medio", "medios"), ...chip(porNivel.baja, "bajo", "bajos")];
}

/** Efectivas sobre envíos que pasan el filtro, cuántas duran menos de 5 min y quién las hizo (las largas no son un problema). */
function chipsDeRespuestas(reports: MonitoreoAcreditacionReports | null): string[] {
  const modelo = construirRespuestas({ reports, segmento: "" });
  if (!modelo.envios.length) return [];
  // Las cortas tienen dueño cuando uno solo hizo al menos la mitad: se nombra.
  const dueno = modelo.conteos.corta ? duenoDeLasCortas(cortasPorOperador(reports)) : null;
  return [
    `${fmt(modelo.efectivas)} efectivas de ${fmt(modelo.unicas)} únicos por código`,
    ...(modelo.conteos.corta ? [`${fmt(modelo.conteos.corta)} duran menos de 5 min`] : []),
    ...(dueno ? [`${fmt(dueno.casos)} ${dueno.casos === 1 ? "corta" : "cortas"} de ${dueno.nombre}`] : []),
  ];
}

/** Operadores con casos asignados y casos sin asignar, de `operacion_responsable`. */
function chipsDeEquipo(reports: MonitoreoAcreditacionReports | null): string[] {
  const filas = filasDeBloque(reports, ["operacion_responsable"]);
  if (!filas.length) return [];
  const sinAsignar = (fila: Record<string, unknown>) => ["sin responsable", "sin asignar", ""].includes(String(fila.Responsable ?? "").trim().toLowerCase());
  const personas = new Set(filas.filter((fila) => !sinAsignar(fila)).map((fila) => String(fila.Responsable).trim().toLowerCase()));
  const asignados = filas.filter((fila) => !sinAsignar(fila)).reduce((suma, fila) => suma + (Number(fila["Casos asignados"]) || 0), 0);
  const libres = filas.filter(sinAsignar).reduce((suma, fila) => suma + (Number(fila["Casos asignados"]) || 0), 0);
  const desvios = contarDesvios(buildTelefonicoStatusMatrix(filasDeBloque(reports, ["estatus_responsable"])));
  return [
    ...(desvios ? [`${fmt(desvios)} ${desvios === 1 ? "desvío" : "desvíos"}`] : []),
    `${fmt(personas.size)} operadores con ${fmt(asignados)} casos`,
    ...(libres ? [`${fmt(libres)} casos sin asignar`] : []),
  ];
}

/**
 * Pestañas ya rediseñadas: traen sus propios paneles (tarjetas) y piden el
 * lienzo desnudo; una tarjeta envolvente las dejaba como tarjetas dentro de
 * otra (§2a-bis). Son las mismas que llevan el rótulo dentro, sub-vistas
 * incluidas (Respuestas › Salvedades, Cuotas y calendario › Calendario).
 */
export function pestanaConLienzo(direccion: { seccion: string; pestana: string; panel?: string | null }): boolean {
  return rotuloEnLaPestana(direccion);
}

/**
 * Pestañas que llevan su rótulo dentro (estándar §2a-bis): en la barra de
 * herramientas o en el encabezado de su primera tarjeta, sin la fila propia de
 * la cabecera. Las sub-vistas (Respuestas › Salvedades, Cuotas y calendario ›
 * Calendario) también: el selector de sub-vista va junto al rótulo.
 */
export function rotuloEnLaPestana(direccion: { seccion: string; pestana: string; panel?: string | null }): boolean {
  const clave = `${direccion.seccion}/${direccion.pestana}`;
  return [
    "insumos/fuentes",
    "insumos/llave",
    "insumos/estados",
    "modelo/cuotas",
    "control/barrido",
    "control/insistencia",
    "control/equipo",
    "control/discrepancias",
    "control/respuestas",
    "control/calidad",
    "control/supervision",
    "control/avisos",
    "avance/cuotas",
    "avance/ritmo",
    "avance/entregas",
  ].includes(clave);
}
