// Guardar el borrador pendiente sin el editor montado (ítem 12 del recorrido
// del 2026-11-26). El diálogo de salida ofrece "Guardar" cuando se abre otra
// campaña con un correo a medio editar: el borrador puede estar todavía en el
// store (se vino desde la lista) o apartado (se salió del módulo y se volvió).
//
// Es el mismo PUT que `useCorreos.guardar`, con la revisión del módulo que el
// store ya conoce por la lista de campañas.

import { MailApiError, apiMailTemplatePut } from "../../../api/materialMail";
import { conPlantillaGuardada } from "./modeloCampanas";
import { huellaDeEdicion } from "./modeloCorreo";
import { enviosParaGuardar } from "./modeloEnvios";
import { hayCambios, useCorreosStore } from "./store";
import { mensajeDeError } from "../../../components/errorPresentation";

export type ResultadoDePendiente = { ok: true } | { ok: false; mensaje: string };

function mensajeDelFallo(cause: unknown): string {
  if (cause instanceof MailApiError && cause.code === "E_COLLECTION_MAIL_SEND_INVALID") {
    return "El correo tiene envíos por corregir y no se puede guardar así. Cancela y vuelve a la campaña para corregirlos.";
  }
  if (cause instanceof MailApiError && cause.problems.length) {
    return "El correo tiene bloques por corregir y no se puede guardar así. Cancela y vuelve a la campaña para corregirlos.";
  }
  if (cause instanceof MailApiError && cause.code === "E_COLLECTION_STATE_STALE") {
    return "Otro cambio del módulo se guardó antes. Cancela, vuelve a la campaña y guarda desde ahí.";
  }
  return mensajeDeError(cause, "No se pudo guardar el correo.");
}

/**
 * Guarda el borrador con cambios, esté en la vista o apartado. `onEscrito`
 * avisa al shell de que la revisión del módulo subió.
 */
export async function guardarBorradorPendiente(onEscrito?: () => void): Promise<ResultadoDePendiente> {
  const st = useCorreosStore.getState();
  const enLaVista = Boolean(st.campana && st.borrador && hayCambios(st));
  const pendiente = enLaVista && st.campana && st.borrador
    ? { campana: st.campana, borrador: st.borrador, guardada: st.guardada, envios: st.envios, importPendiente: st.importPendiente }
    : st.apartado;
  if (!pendiente) return { ok: true };
  if (st.stateRevision === null) return { ok: false, mensaje: "Todavía no se leyeron las campañas del proyecto. Vuelve a intentarlo en un momento." };
  const plantillaCambio = huellaDeEdicion(pendiente.borrador) !== huellaDeEdicion(pendiente.guardada);
  try {
    const payload = await apiMailTemplatePut({
      template: pendiente.borrador,
      expected_revision: st.stateRevision,
      campaign_id: pendiente.campana,
      sends: enviosParaGuardar(pendiente.envios),
      import_id: plantillaCambio ? pendiente.importPendiente : null,
    });
    const ahora = useCorreosStore.getState();
    ahora.anotarRevision(payload.state_revision);
    if (!payload.noop) onEscrito?.();
    // En la vista, el store adopta lo guardado; apartado, ya no hay nada que conservar.
    if (enLaVista && ahora.campana === pendiente.campana) ahora.guardado(payload, pendiente.envios, pendiente.borrador);
    else ahora.descartarPendiente();
    ahora.setCampanas((lista) => conPlantillaGuardada(lista, pendiente.campana, payload.template, payload.sends));
    return { ok: true };
  } catch (cause) {
    return { ok: false, mensaje: mensajeDelFallo(cause) };
  }
}
