import type { ReactNode } from "react";

import { EsqueletoDeOcurrencias } from "./control/OcurrenciasTab";
import { EsqueletoDeSubsanaciones } from "./control/SubsanacionesTab";
import type { DireccionTerritorial } from "./navegacion/direccionTerritorial";

/**
 * La espera de una pestaña con la forma de la pestaña (M12, 16 nov 2026).
 * Mientras la página carga el corte, Control › Subsanaciones y Control ›
 * Ocurrencias pintaban el spinner del kit y, al llegar el dato, sus bloques
 * saltaban (dy = 203 px; CLS 0.163 en Ocurrencias en frío). Devuelve la
 * silueta de la pestaña o `null` para las que aún usan el spinner.
 *
 * Se monta dentro de `RotuloDePestanaProvider`, como la pestaña: así el rótulo
 * de la primera tarjeta ya está en su sitio durante la espera.
 */
export function esqueletoDePestana(direccion: DireccionTerritorial): ReactNode | null {
  if (direccion.panel) return null;
  const clave = `${direccion.seccion}/${direccion.pestana}`;
  if (clave === "control/subsanaciones") return <EsqueletoDeSubsanaciones />;
  if (clave === "control/ocurrencias") return <EsqueletoDeOcurrencias />;
  return null;
}
