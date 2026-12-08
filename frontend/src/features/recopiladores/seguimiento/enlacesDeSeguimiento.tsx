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
import { PANEL_CORREO_ENVIOS } from "../correos/panelesCorreos";

export function hrefDeContactos(campaignId: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", campana: idDeCorreo(campaignId), seccion: "origen", pestana: "contactos" })}`;
}

export function hrefDeEnvios(campaignId: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", campana: idDeCorreo(campaignId), seccion: "material", pestana: "editor", panel: PANEL_CORREO_ENVIOS.id })}`;
}

/** Entrega > Audiencia de una campaña: donde se elige la audiencia de Mailchimp del estudio (decisión del 2026-12-08). */
export function hrefDeAudiencia(campaignId: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", campana: idDeCorreo(campaignId), seccion: "entrega", pestana: "audiencia" })}`;
}

export function IrA({ href, children }: { href: string; children: ReactNode }) {
  const navegar = useNavigate();
  return (
    <PulsoButtonEnlace variant="secondary" size="sm" href={href} onClick={(e) => { e.preventDefault(); navegar(href); }}>
      {children} <ArrowRight size={14} aria-hidden />
    </PulsoButtonEnlace>
  );
}

/** Otra pestaña de Seguimiento, con la dirección canónica. */
export function hrefDeSeguimiento(pestana: string): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", seccion: "seguimiento", pestana })}`;
}
