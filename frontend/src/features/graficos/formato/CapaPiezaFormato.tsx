// La pieza del formato resaltada sobre la hoja de la lámina (la imagen del motor o la maqueta): un recuadro del acento
// donde el formato pone esa pieza, con las mismas medidas que LaminaDeFormato. No captura clics.

import type { CSSProperties } from "react";
import type { PreviewForma } from "../../../api/graficos";
import { cajasDePieza } from "../laminas/zonasDesdeFormas";
import { PLANTILLA_ACNUR, type AparienciaFormato } from "./modeloFormato";
import { piezaVisible, usePiezaResaltada, type PiezaDelLienzo } from "./piezaResaltadaStore";
import "./formato.css";

/**
 * Las ranuras de la plantilla ACNUR (`acnur_16_9`), en cqw de la hoja, medidas de las formas del PPT que escribe el
 * motor (`prosecnur:slide_1:title`, `:plot` y `:base`, en pulgadas sobre 13.333): título en x 0.347, y 0.13, 10.641 x
 * 0.84; gráfico en x 0.347, y 1.207, 12.511 x 6.113; base en x 0.347, y 6.934, 4.925 x 0.436. Sirven cuando la vista no
 * trae las formas (la miniatura); con ellas manda lo leído del PPT. H2 de la re-QA del formato (2026-12-03): con la
 * geometría de Pulso, la marca "Título" caía sobre la segunda línea y la primera barra.
 */
const ZONAS_ACNUR: Partial<Record<PiezaDelLienzo, CSSProperties>> = {
  titulo: { left: "2.6cqw", top: "1cqw", width: "79.8cqw", height: "6.3cqw" },
  grafico: { left: "2.6cqw", top: "9.05cqw", width: "93.8cqw", height: "45.85cqw" },
  base: { left: "2.6cqw", top: "52cqw", width: "36.9cqw", height: "3.3cqw" },
};

/** Dónde pone el formato cada pieza, en cqw de la hoja (16:9: el alto mide 56.25cqw). */
export function zonaDePieza(f: AparienciaFormato, pieza: PiezaDelLienzo): CSSProperties[] {
  const L = f.lamina;
  const acnur = f.plantilla === PLANTILLA_ACNUR ? ZONAS_ACNUR[pieza] : undefined;
  if (acnur) return [acnur];
  const logoArriba = L.logoCasa === "arriba-der" || L.logoCliente.lugar === "arriba-der";
  switch (pieza) {
    case "titulo":
      return [L.titulo.barra
        ? { left: "2.4cqw", top: "3.2cqw", right: logoArriba ? "22cqw" : "8cqw", height: "7.4cqw" }
        : { left: "4.2cqw", top: "4.2cqw", right: logoArriba ? "22cqw" : "8cqw", height: "7.4cqw" }];
    case "grafico":
      return [{ left: "5cqw", right: "5cqw", top: "14cqw", height: "33cqw" }];
    case "base":
      return [L.base.lugar === "pie-der"
        ? { right: "4.5cqw", bottom: "7.6cqw", width: "34cqw", height: "2.4cqw" }
        : { left: "3.2cqw", bottom: "1.6cqw", width: "16cqw", height: "2.4cqw" }];
    case "logos": {
      const zonas: CSSProperties[] = [];
      if (logoArriba) zonas.push({ right: "2.6cqw", top: "2.8cqw", width: "13cqw", height: "6.6cqw" });
      if (L.logoCasa === "pie-izq" || L.logoCliente.lugar === "pie-der" || L.pieLinea) zonas.push({ left: "0.6cqw", right: "0.6cqw", bottom: "0.4cqw", height: "6.2cqw" });
      return zonas;
    }
  }
}

/**
 * Aire del marco alrededor de la caja real: los textos que el PPT apoya en el borde de su caja (el rótulo "TOP TWO
 * BOX" arriba del gráfico) quedaban cruzados por la línea del marco.
 */
const AIRE_CQW = 0.6;

/**
 * `formas`: las que la vista previa leyó del PPT. Con ellas la pieza se resalta donde el PPT la dibujó (QA del formato,
 * H2: en ACNUR el título y el gráfico no están donde los pone Pulso); sin ellas, donde la pone el formato.
 */
export function CapaPiezaFormato({ f, formas = null }: { f: AparienciaFormato; formas?: readonly PreviewForma[] | null }) {
  const pieza = usePiezaResaltada(piezaVisible);
  if (!pieza) return null;
  const reales = cajasDePieza(formas, pieza);
  if (reales.length) {
    return (
      <span className="pulso-formato-capa" aria-hidden="true" data-pieza-resaltada={pieza} data-origen="formas">
        {reales.map((c, i) => (
          <span key={`${pieza}-${i}`} className="pulso-formato-capa-zona"
            style={{ left: `calc(${c.x * 100}% - ${AIRE_CQW}cqw)`, top: `calc(${c.y * 100}% - ${AIRE_CQW}cqw)`,
              width: `calc(${c.w * 100}% + ${2 * AIRE_CQW}cqw)`, height: `calc(${c.h * 100}% + ${2 * AIRE_CQW}cqw)` }} />
        ))}
      </span>
    );
  }
  return (
    <span className="pulso-formato-capa" aria-hidden="true" data-pieza-resaltada={pieza}>
      {zonaDePieza(f, pieza).map((estilo, i) => <span key={`${pieza}-${i}`} className="pulso-formato-capa-zona" style={estilo} />)}
    </span>
  );
}
