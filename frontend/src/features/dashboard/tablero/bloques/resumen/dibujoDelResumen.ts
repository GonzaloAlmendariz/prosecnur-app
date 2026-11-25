/**
 * Qué dibuja un gráfico de resumen (`CATALOGO_DE_RESUMENES`): el suyo, su alternativa con las mismas cifras o la causa
 * en su marco, según su capacidad (`CAPACIDAD_DE_RESUMENES`). Como en `capacidadDelBloque.tsx`, aquí solo se cuenta lo
 * que publicó el motor (los grupos) y no se mira el tamaño de la celda, que aplica el tirador del editor.
 *
 * Brecha entre grupos con otro número de grupos: el motor no calcula la diferencia (`brecha_no_calculada`) y el bloque
 * pasa a mapa de calor (varias preguntas) o a cruce (una), sin `brecha` en su consulta y con el indicador elegido. En
 * el editor, el subtítulo dice por qué cambió.
 *
 * Panorama de públicos y Fortalezas y alertas, de 2 a 12 preguntas: con otro número dicen la causa en su marco.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import type { ComponentType } from "react";
import { CAPACIDAD_DE_RESUMENES, veredictoDeResumen } from "../../modelo/capacidadDeTipos";
import { resumenDe, type Resumen } from "../../modelo/catalogo";
import type { BloqueProps } from "../../modelo/contratoVista";
import type { Bloque } from "../../modelo/tipos";
import { comoAlternativa } from "../capacidadDelBloque";
import { armarBrecha, brechaNoCalculada, cantidadDeGruposDeBrecha, consultaSinBrecha } from "./brecha";
import { BrechaEntreGrupos } from "./BrechaEntreGrupos";
import { FiltroYSubpregunta } from "./FiltroYSubpregunta";
import { FortalezasYAlertas } from "./FortalezasYAlertas";
import { PanoramaDePublicos } from "./PanoramaDePublicos";
import { cantidadDeGruposDelSalto } from "./salto";

const COMPONENTES: Readonly<Record<Resumen, ComponentType<BloqueProps>>> = {
  brecha: BrechaEntreGrupos,
  salto: FiltroYSubpregunta,
  panorama: PanoramaDePublicos,
  fortalezas: FortalezasYAlertas,
};

export type DibujoDelResumen =
  | { dibujo: "propio"; componente: ComponentType<BloqueProps> }
  | { dibujo: "alternativa"; bloque: Bloque; causa: string }
  | { dibujo: "causa"; causa: string };

/** `null` si el bloque no es un gráfico de resumen. */
export function dibujoDelResumen({ bloque, carga, contexto }: Pick<BloqueProps, "bloque" | "carga" | "contexto">): DibujoDelResumen | null {
  const resumen = resumenDe(bloque);
  if (!resumen) return null;
  const componente = COMPONENTES[resumen];
  const r = carga.estado === "listo" ? carga.resultado : null;
  if (!r) return { dibujo: "propio", componente };
  if (resumen === "panorama" || resumen === "fortalezas") {
    const v = veredictoDeResumen(resumen, null, { preguntas: r.partes.length });
    return v.cabe ? { dibujo: "propio", componente } : { dibujo: "causa", causa: v.causa };
  }
  if (resumen === "salto") {
    const v = veredictoDeResumen("salto", null, { grupos: cantidadDeGruposDelSalto(r) });
    return v.cabe ? { dibujo: "propio", componente } : { dibujo: "causa", causa: v.causa };
  }
  if (!brechaNoCalculada(r)) return { dibujo: "propio", componente };
  const d = armarBrecha(bloque, r, contexto.minimo, (clave) => clave);
  if (d.tipo !== "no_calculada" || !bloque.consulta) {
    const v = veredictoDeResumen("brecha", null, { grupos: cantidadDeGruposDeBrecha(r) });
    return { dibujo: "causa", causa: v.cabe ? CAPACIDAD_DE_RESUMENES.brecha.causaDeTamano : v.causa };
  }
  const conIndicador = d.codigo && typeof bloque.aspecto.codigo !== "string" ? { ...bloque.aspecto, codigo: d.codigo } : bloque.aspecto;
  const sinBrecha: Bloque = { ...bloque, consulta: consultaSinBrecha(bloque.consulta), aspecto: conIndicador };
  return { dibujo: "alternativa", bloque: comoAlternativa(sinBrecha, d.alternativa, d.causa, contexto.modo === "editor"), causa: d.causa };
}
