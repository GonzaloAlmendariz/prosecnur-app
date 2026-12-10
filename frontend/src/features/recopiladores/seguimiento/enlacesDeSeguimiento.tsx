// Adónde se arregla lo que falta en Seguimiento: los Contactos o los Envíos de
// una campaña de correo. Direcciones canónicas, escritas con la gramática de
// campañas (nunca a mano), y un enlace con piel de botón que navega sin
// recargar la app.

import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { PulsoButtonEnlace } from "../../../components/PulsoButton";
import { ArrowRight } from "../../../vendor/lucide-react";
import { RUTA_MATERIAL_CAMPO, searchDeCampanas } from "../campanas/direccionDeCampanas";
import { idDeCorreo } from "../campanas/modeloRegistro";
import type { Llegada } from "../correos/llegada";
import { PANEL_CORREO_DESTINATARIOS, PANEL_CORREO_ENVIOS } from "../correos/panelesCorreos";

export function hrefDeContactos(campaignId: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", campana: idDeCorreo(campaignId), seccion: "preparacion", pestana: "contactos" })}`;
}

/** Material › Editor › Personas de una campaña, donde se importa su lista; con `LLEGADA_AL_SELECTOR` abre el archivo. */
export function hrefDePersonas(campaignId: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", campana: idDeCorreo(campaignId), seccion: "preparacion", pestana: "editor", panel: PANEL_CORREO_DESTINATARIOS.id })}`;
}

/** Abre el selector de archivo de la lista al llegar a Personas. */
export const LLEGADA_AL_SELECTOR: Llegada = { abrirSelectorDeLista: true };

export function hrefDeEnvios(campaignId: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", campana: idDeCorreo(campaignId), seccion: "preparacion", pestana: "editor", panel: PANEL_CORREO_ENVIOS.id })}`;
}

/** Entrega > Envío por Mailchimp de una campaña: ahí se elige o se crea la audiencia de Mailchimp del estudio. Se
 * enlaza con `LLEGADA_A_LA_AUDIENCIA` para abrir ese paso y no el primero que falta. */
export function hrefDeAudiencia(campaignId: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", campana: idDeCorreo(campaignId), seccion: "salida", pestana: "mailchimp" })}`;
}

/** Abre el paso "Audiencia" de Envío por Mailchimp al llegar. */
export const LLEGADA_A_LA_AUDIENCIA: Llegada = { pasoDeLaRuta: "audiencia" };

export function IrA({ href, llegada, children }: { href: string; llegada?: Llegada; children: ReactNode }) {
  const navegar = useNavigate();
  return (
    <PulsoButtonEnlace variant="secondary" size="sm" href={href} onClick={(e) => { e.preventDefault(); navegar(href, llegada ? { state: llegada } : undefined); }}>
      {children} <ArrowRight size={14} aria-hidden />
    </PulsoButtonEnlace>
  );
}

/** Otra pestaña de Seguimiento, con la dirección canónica. */
export function hrefDeSeguimiento(pestana: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", seccion: "seguimiento", pestana })}`;
}
