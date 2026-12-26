// Volver a leer quién respondió desde la tabla de envíos y antes de crear el borrador de un recordatorio (decisión de
// Gonzalo del 2026-12-10, D3: aviso con la hora de la última lectura y botón Actualizar; la app no puede leerlo
// cerrada). Usa la misma actualización que Seguimiento y Envío por Mailchimp (`apiSincronizarRespuestas`), con la
// audiencia del estudio y la encuesta de la campaña resuelta por el backend como en Seguimiento (la elegida en "Quién
// respondió", el formulario de Kobo o la última lectura); la elección local queda de respaldo. Sin encuesta no se
// adivina: se dice dónde se elige. El aviso de otras rondas o canales sin leer se conserva para mostrarlo.

import { useCallback, useState } from "react";

import type { EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { apiSincronizarRespuestas, normalizeResultado, type ResultadoDeSincronizacion } from "../../../api/mailchimpSync";
import { esperarTrabajo, type AvanceDeTrabajo } from "./mailchimpTrabajo";
import { mensajeDeError } from "./mailchimpPorApiModel";
import { guardarEleccion, leerEleccion } from "./sincronizacionModel";

export type ParaActualizar =
  | { puede: true; survey_id: string; list_id: string; tag: string; archivar: boolean }
  | { puede: false; motivo: string };

/** Con qué se relee quién respondió, o por qué no se puede desde aquí. */
export function paraActualizar(e: EstadoDeLaRuta): ParaActualizar {
  if (!e.conexiones.mailchimp.conectado || e.conexiones.mailchimp.error) return { puede: false, motivo: "Falta conectar Mailchimp." };
  const eleccion = leerEleccion(e.campaign_id);
  const list_id = e.audiencia.list_id || eleccion?.list_id || "";
  if (!list_id) return { puede: false, motivo: "Falta elegir la audiencia del estudio." };
  const kobo = e.encuesta.plataforma === "kobo";
  const survey_id = e.encuesta.survey_id || (kobo ? e.encuesta.formulario : eleccion?.survey_id ?? "");
  if (!survey_id) return { puede: false, motivo: "Falta elegir la encuesta en Quién respondió." };
  return { puede: true, survey_id, list_id, tag: e.seguimiento.tag || eleccion?.tag || "Respondió", archivar: eleccion?.archivar ?? false };
}

export function useQuienRespondioAlDia(estado: EstadoDeLaRuta | null, onActualizado: () => void) {
  const [avance, setAvance] = useState<AvanceDeTrabajo | null | undefined>(undefined);
  const [error, setError] = useState("");
  /** Lo que la última lectura no pudo cruzar (otras rondas o canales): quien respondió ahí puede recibir el correo. */
  const [aviso, setAviso] = useState("");
  const [resultado, setResultado] = useState<ResultadoDeSincronizacion | null>(null);
  const actualizar = useCallback(async (opciones: { archivar?: boolean } = {}): Promise<boolean> => {
    if (!estado) return false;
    const p = paraActualizar(estado);
    if (!p.puede) { setError(p.motivo); return false; }
    const archivar = opciones.archivar ?? p.archivar;
    setAvance(null); setError(""); setAviso(""); setResultado(null);
    try {
      const { job_id } = await apiSincronizarRespuestas({
        campaign_id: estado.campaign_id, survey_id: p.survey_id, list_id: p.list_id, tag: p.tag, archivar,
      });
      const leido = normalizeResultado(await esperarTrabajo(job_id, setAvance));
      setResultado(leido);
      setAviso(leido.aviso_otras_rondas);
      guardarEleccion(estado.campaign_id, { survey_id: estado.encuesta.plataforma === "kobo" ? "" : p.survey_id, list_id: p.list_id, tag: p.tag, archivar });
      onActualizado();
      return true;
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo leer quién respondió."));
      return false;
    } finally {
      setAvance(undefined);
    }
  }, [estado, onActualizado]);
  return { actualizando: avance !== undefined, avance: avance ?? null, error, aviso, resultado, actualizar };
}
