// Volver a leer quién respondió desde la tabla de envíos y antes de crear el borrador de un recordatorio (decisión de
// Gonzalo del 2026-12-10, D3: aviso con la hora de la última lectura y botón Actualizar; la app no puede leerlo
// cerrada). Usa la misma actualización que Seguimiento y Envío por Mailchimp (`apiSincronizarRespuestas`), con la
// audiencia del estudio y la encuesta de la campaña: con Kobo, el formulario de los enlaces; con SurveyMonkey, la
// encuesta que se eligió la última vez en "Quién respondió". Sin esa elección no se adivina: se dice dónde se elige.

import { useCallback, useState } from "react";

import type { EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { apiSincronizarRespuestas } from "../../../api/mailchimpSync";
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
  const survey_id = kobo ? e.encuesta.formulario : eleccion?.survey_id ?? "";
  if (!survey_id) return { puede: false, motivo: "Falta elegir la encuesta en Quién respondió." };
  return { puede: true, survey_id, list_id, tag: e.seguimiento.tag || eleccion?.tag || "Respondió", archivar: eleccion?.archivar ?? false };
}

export function useQuienRespondioAlDia(estado: EstadoDeLaRuta | null, onActualizado: () => void) {
  const [avance, setAvance] = useState<AvanceDeTrabajo | null | undefined>(undefined);
  const [error, setError] = useState("");
  const actualizar = useCallback(async (): Promise<boolean> => {
    if (!estado) return false;
    const p = paraActualizar(estado);
    if (!p.puede) { setError(p.motivo); return false; }
    setAvance(null); setError("");
    try {
      const { job_id } = await apiSincronizarRespuestas({
        campaign_id: estado.campaign_id, survey_id: p.survey_id, list_id: p.list_id, tag: p.tag, archivar: p.archivar,
      });
      await esperarTrabajo(job_id, setAvance);
      guardarEleccion(estado.campaign_id, { survey_id: estado.encuesta.plataforma === "kobo" ? "" : p.survey_id, list_id: p.list_id, tag: p.tag, archivar: p.archivar });
      onActualizado();
      return true;
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo leer quién respondió."));
      return false;
    } finally {
      setAvance(undefined);
    }
  }, [estado, onActualizado]);
  return { actualizando: avance !== undefined, avance: avance ?? null, error, actualizar };
}
