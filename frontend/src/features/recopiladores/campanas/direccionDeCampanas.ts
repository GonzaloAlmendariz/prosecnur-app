// Escribir la dirección de una campaña con los escritores de la gramática
// (`conNivel`, `conCampana`): nunca a mano.

import type { CampanaMaterial } from "../../../api/materialCampanas";
import { conCampana, conNivel } from "../../../lib/navegacion/direccion";
import { PROSECNUR_MODULES } from "../../../lib/modules";
import { etapasCerradasDe } from "./etapasDeMaterial";
import { ETAPAS, type Etapa } from "./etapas";
import { etapaVigente } from "./etapaSegunCampo";
import type { DireccionDeCampanas } from "./redirecciones";

export const RUTA_MATERIAL_CAMPO = "/material-campo";

const NIVELES = ["seccion", "pestana", "panel", "foco"] as const;

/**
 * El `search` con los seis params de campañas reemplazados; el resto se
 * conserva. El alcance va junto al modo: `?modo=correo&campana=correo.x&…`.
 */
export function searchDeCampanas(search: string, direccion: DireccionDeCampanas): string {
  // Se quitan primero los seis para que el orden sea siempre el de la gramática.
  let out = conCampana(conNivel(search, "modo", null), null);
  for (const nivel of NIVELES) out = conNivel(out, nivel, null);
  out = conNivel(out, "modo", direccion.modo || null);
  out = conCampana(out, direccion.campana || null);
  for (const nivel of NIVELES) out = conNivel(out, nivel, direccion[nivel] || null);
  return out;
}

/** Lo que decide el aterrizaje; una campaña recién creada solo tiene id y tipo, y abre en Preparación. */
export type CampanaPorAbrir = Pick<CampanaMaterial, "id" | "tipo"> & Partial<Pick<CampanaMaterial, "archived" | "secciones_cerradas" | "en_campo" | "estado">>;

/** Un correo que ya salió está en campo aunque nadie haya respondido. */
const correoEnviado = ({ estado }: CampanaPorAbrir) => estado?.tipo === "correo" && estado.envios_detalle.some((e) => Boolean(e.enviado_at));

/**
 * La etapa donde se retoma una campaña (ADR 0167): con el campo empezado o un correo enviado, Seguimiento o Cierre; antes, la primera
 * etapa que nadie cerró. Cerrada entera, Cierre.
 */
export function etapaDeApertura(campana: CampanaPorAbrir): Etapa {
  const c = { ...campana, archived: campana.archived ?? false };
  const cerradas = etapasCerradasDe(c) ?? [];
  const abiertas = ETAPAS.filter((e) => !cerradas.includes(e));
  if (!c.archived && correoEnviado(c)) return abiertas.includes("seguimiento") ? "seguimiento" : "cierre";
  return etapaVigente(c) ?? abiertas[0] ?? "cierre";
}

/** La primera pestaña de la etapa según el manifiesto: es donde aterriza al pulsar la etapa. */
function primeraPestana(tipo: string, etapa: Etapa): string {
  const modo = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === tipo);
  return modo?.sections.find((s) => s.id === etapa)?.tabs?.[0]?.id ?? "";
}

/** Donde aterriza una campaña al abrirla desde la lista. */
export function direccionDeApertura(campana: CampanaPorAbrir): DireccionDeCampanas {
  // Una supervisión por lote de antes no tiene vista propia: con solo su id, la dirección lleva al corte de su lote en
  // la telefónica (redirecciones.ts, decisión de Gonzalo 2026-12-11).
  if (campana.tipo === "supervision") return { campana: campana.id };
  const seccion = etapaDeApertura(campana);
  return { modo: campana.tipo, campana: campana.id, seccion, pestana: primeraPestana(campana.tipo, seccion) };
}

export function hrefDeCampana(campana: CampanaPorAbrir): string {
  return `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", direccionDeApertura(campana))}`;
}
