// Contenido de una miniatura de la tira según el estado del lote (contrato §2.4 y §6.3). Toda variante ocupa la MISMA
// caja 16:9 que fija la tira (C2): el esqueleto de `pendiente`, el PNG de `ok`, el respaldo con la pregunta mientras no hay imagen (G11), la
// marca «Sin datos», la de «Tipo retirado» (ADR 0137) y el aviso de `error` no cambian el tamaño de la miniatura ni el de
// la fila.

import type { Slide } from "../../../../api/graficos";
import { ImageOff } from "../../../../vendor/lucide-react";
import { ComposicionLamina } from "../../iconos/ComposicionLamina";
import { IconoTipo } from "../../iconos/IconoTipo";
import { SLIDE_GRAF_SLOTS } from "../../store";
import type { LaminaEnEstructura } from "../modeloEstructura";
import { opcionesDeComposicion } from "../opcionesComposicion";
import { graficosDeLamina } from "../selectores/cambioTipoLamina";
import { varianteDe } from "../selectores/tiposLamina";
import { disposicionDe } from "../disposicion/modeloDisposicion";
import { dibujoDeMiniatura, type VistaMiniatura } from "./vistaMiniatura";
import { esRotuloDeSeleccion } from "../modeloMaqueta";
import { ImagenConFundido } from "../ImagenConFundido";

function Composicion({ slide }: { slide: Slide }) {
  const slots = SLIDE_GRAF_SLOTS[slide.tipo] ?? [];
  const graficos = Object.fromEntries(graficosDeLamina(slide).map((g) => [g.slot, g.grafico.graficador]));
  return <ComposicionLamina tipo={slide.tipo} slots={slots} graficos={graficos} opciones={opcionesDeComposicion(slide)} variante={varianteDe(slide)} disposicion={disposicionDe(slide)} className="pulso-f6-miniatura-composicion" />;
}

/**
 * Respaldo mientras no hay imagen real (G11): la pregunta de la lámina y el ícono de su composición. El dibujo de la
 * composición solo hacía 52 cajas iguales en un informe de un único tipo; la pregunta las distingue y se lee como una
 * ficha a propósito, no como una imagen repetida.
 */
function Respaldo({ lamina }: { lamina: LaminaEnEstructura }) {
  // Un resumen no tiene pregunta: su subtítulo nombra la selección, igual en todas las de su clase; se lee el título.
  const sub = lamina.subtitulo?.texto;
  const texto = sub && !esRotuloDeSeleccion(sub) ? sub : lamina.titulo;
  return (
    <span className="pulso-f6-miniatura-respaldo" aria-hidden="true">
      <span className="pulso-f6-miniatura-respaldo-texto">{texto}</span>
      <IconoTipo clase="lamina" tipo={lamina.tipo} size={16} />
    </span>
  );
}

type Props = { vista: VistaMiniatura; src: string | null; slide: Slide | undefined; lamina: LaminaEnEstructura };

export function ContenidoMiniatura({ vista, src, slide, lamina }: Props) {
  // Segunda pasada, hallazgo 6: la lámina real en cuanto el lote la dibujó (las 52 cajas eran la misma composición); el
  // dibujo de la composición queda de respaldo mientras no llega (dibujoDeMiniatura, vistaMiniatura.ts).
  const dibujo = dibujoDeMiniatura(vista, src, !!slide);
  switch (dibujo) {
    case "imagen":
    case "imagen_actualizando":
      // Al terminar de generarse, la imagen nueva entra con fundido sobre la que había (ImagenConFundido).
      return src ? <ImagenConFundido src={src} clave={lamina.id} alt="" className={dibujo === "imagen_actualizando" ? "is-actualizando" : undefined} /> : null;
    case "composicion":
      return <Respaldo lamina={lamina} />;
    case "retirado":
      return (
        <>
          {slide ? <Composicion slide={slide} /> : src ? <img src={src} alt="" draggable={false} className="is-sin-datos" /> : null}
          <span className="pulso-f6-miniatura-marca" aria-hidden="true">Tipo retirado</span>
        </>
      );
    case "sin_datos":
      return (
        <>
          {src ? <img src={src} alt="" draggable={false} className="is-sin-datos" /> : slide ? <Composicion slide={slide} /> : null}
          <span className="pulso-f6-miniatura-marca" aria-hidden="true">Sin datos</span>
        </>
      );
    case "error":
      return (
        <span className="pulso-f6-miniatura-error" aria-hidden="true">
          <ImageOff size={14} />
          <span>No se pudo dibujar</span>
        </span>
      );
    case "esqueleto":
      return (
        <span className="pulso-f6-miniatura-esqueleto" aria-hidden="true">
          <span />
          <span />
        </span>
      );
    case "ficha":
      return (
        <span className="pulso-f6-miniatura-ficha" aria-hidden="true">
          <IconoTipo clase="lamina" tipo={lamina.tipo} size={16} />
          <span>{lamina.titulo}</span>
        </span>
      );
  }
}
