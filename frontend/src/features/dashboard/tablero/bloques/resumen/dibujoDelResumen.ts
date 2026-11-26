/**
 * Qué dibuja un gráfico de resumen (`CATALOGO_DE_RESUMENES`): el suyo, su alternativa con las mismas cifras o la causa
 * en su marco, según su capacidad (`CAPACIDAD_DE_RESUMENES`). Como en `capacidadDelBloque.tsx`, aquí solo se cuenta lo
 * que publicó el motor (los grupos) y no se mira el tamaño de la celda, que aplica el tirador del editor.
 *
 * Brecha entre grupos con otro número de grupos: el motor no calcula la diferencia (`brecha_no_calculada`) y el bloque
 * pasa a mapa de calor (varias preguntas) o a cruce (una), sin `brecha` en su consulta y con el indicador elegido. En
 * el editor, el subtítulo dice por qué cambió.
 *
 * Panorama de públicos y Fortalezas y alertas, de 2 a 12 preguntas (en cada público, con varios): con otro número dicen
 * la causa en su marco. Total y línea por nivel, de 1 a 3 series y de 2 a 12 niveles; Cobertura, hasta 12 bases.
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
import { CoberturaYParticipacion } from "./CoberturaYParticipacion";
import { FortalezasYAlertas } from "./FortalezasYAlertas";
import { LineaPorNivel } from "./LineaPorNivel";
import { PanoramaDePublicos } from "./PanoramaDePublicos";
import { cantidadDeGruposDelSalto } from "./salto";

const COMPONENTES: Readonly<Record<Resumen, ComponentType<BloqueProps>>> = {
  brecha: BrechaEntreGrupos,
  salto: FiltroYSubpregunta,
  panorama: PanoramaDePublicos,
  fortalezas: FortalezasYAlertas,
  lineas_nivel: LineaPorNivel,
  cobertura: CoberturaYParticipacion,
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
    const publicos = r.panorama?.publicos;
    const preguntas = publicos ? Math.max(0, ...publicos.map((p) => p.puntos.length)) : r.partes.length;
    const v = veredictoDeResumen(resumen, null, { preguntas });
    return v.cabe ? { dibujo: "propio", componente } : { dibujo: "causa", causa: v.causa };
  }
  if (resumen === "lineas_nivel") {
    // Sin la línea en el resultado (un paquete anterior) el bloque lo dice en su marco.
    const x = r.lineas_nivel;
    const v = x ? veredictoDeResumen("lineas_nivel", null, { series: x.series.length || 1, grupos: x.niveles.length }) : { cabe: true as const };
    return v.cabe ? { dibujo: "propio", componente } : { dibujo: "causa", causa: v.causa };
  }
  if (resumen === "cobertura") {
    const v = veredictoDeResumen("cobertura", null, { grupos: r.cobertura?.publicos.length ?? 0 });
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
