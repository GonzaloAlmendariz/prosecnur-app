// El panel de una pestaña de Seguimiento (Quién respondió, Flujo de respuesta, Prueba de horarios y Correo
// personal) con su cabecera de cifras. Obra sobre todas las campañas de Mailchimp del estudio, así que es el
// mismo dentro de una campaña de correo (etapa Seguimiento, ADR 0161) y en el seguimiento de la lista.

import { useEffect, type ReactNode } from "react";

import { PROSECNUR_MODULES } from "../../../lib/modules";
import { Activity } from "../../../vendor/lucide-react";
import type { ContextTabRailItem } from "../../../components/ContextTabRail";
import { CabeceraDeSeguimiento } from "./CabeceraDeSeguimiento";
import { CorreoPersonal } from "./CorreoPersonal";
import { FlujoDeRespuesta } from "./FlujoDeRespuesta";
import { SECCION_SEGUIMIENTO, type PestanaDeSeguimiento } from "./navegacionSeguimiento";
import { PruebaDeHorarios } from "./PruebaDeHorarios";
import { QuienRespondio } from "./QuienRespondio";
import { useSeguimientoStore } from "./store";
import { useMedicionStore } from "./storeMedicion";
import "../campanas/campanas.css";
import "../correos/correosSincronizacion.css";
// Los colores de grupo A y B (tokens --pulso-data-brazo-*) viven en tokens-datos.css, que se importa donde se usa.
import "../../../app/tokens-datos.css";
import "./seguimiento.css";
import "./medicion.css";

const SECCION = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "correo")
  ?.sections.find((s) => s.id === SECCION_SEGUIMIENTO);

export const RAIL_DE_SEGUIMIENTO: readonly ContextTabRailItem<PestanaDeSeguimiento>[] = (SECCION?.tabs ?? []).map((t) => ({
  key: t.id as PestanaDeSeguimiento,
  label: t.label,
  icon: t.icon,
  // El correo personal es una prueba aparte que no todo estudio hace.
  ...(t.id === "correo-personal" ? { grupo: "Opcional" } : {}),
}));

export const COPIA_DE_SEGUIMIENTO: Record<PestanaDeSeguimiento, { title: string; lead: string }> = {
  respondieron: { title: "Quién respondió", lead: "Encuestas completas por campaña de Mailchimp." },
  flujo: { title: "Flujo de respuesta", lead: "Completas por hora desde cada envío, por serie de campañas." },
  horarios: { title: "Prueba de horarios", lead: "Grupo A contra grupo B, con recordatorios a horas distintas." },
  "correo-personal": { title: "Correo personal", lead: "Un segundo correo para una parte de quienes no responden." },
};

/** Vuelve a leer el seguimiento del estudio (botón "Actualizar"). */
export function recargarSeguimiento(): void {
  const st = useSeguimientoStore.getState();
  void st.cargar();
  void st.cargarOpciones();
}

/**
 * Lee el seguimiento del estudio al montarse; con algo ya leído, relee sin vaciar la vista. Va fuera del panel
 * de la pestaña, que se vuelve a montar con cada cambio de pestaña.
 */
export function CargaDeSeguimiento(): null {
  useEffect(() => {
    const st = useSeguimientoStore.getState();
    void st.cargar({ silencioso: st.estado !== null });
    void st.cargarOpciones();
  }, []);
  return null;
}

/** ¿La pestaña ya leyó lo suyo? Flujo de respuesta vive además de la medición de envíos. */
export function useSeguimientoListo(pestana: PestanaDeSeguimiento): boolean {
  const carga = useSeguimientoStore((s) => s.carga);
  const cargaMedicion = useMedicionStore((s) => s.carga);
  return (carga === "lista" || carga === "error")
    && (pestana !== "flujo" || cargaMedicion === "lista" || cargaMedicion === "error");
}

/** `inicio` es lo propio de una campaña y va bajo las cifras del estudio. */
export function PanelDeSeguimiento({ pestana, inicio }: { pestana: PestanaDeSeguimiento; inicio?: ReactNode }) {
  return (
    <>
      <CabeceraDeSeguimiento
        pestana={pestana}
        titulo={COPIA_DE_SEGUIMIENTO[pestana].title}
        icono={RAIL_DE_SEGUIMIENTO.find((t) => t.key === pestana)?.icon ?? Activity}
      />
      {inicio}
      {pestana === "respondieron" ? <QuienRespondio /> : null}
      {pestana === "flujo" ? <FlujoDeRespuesta /> : null}
      {pestana === "horarios" ? <PruebaDeHorarios /> : null}
      {pestana === "correo-personal" ? <CorreoPersonal /> : null}
    </>
  );
}
