import type { ReactNode } from "react";

import { VidrioContext, type KitDeVidrio } from "../../lib/vidrio/contexto";
import { setGlassControlOptics, type GlassOptics } from "../../vendor/liquid-glass/glass-layer";
import { BotonDeVidrio } from "./BotonDeVidrio";
import { ControlDeVidrio } from "./ControlDeVidrio";
import { InterruptorDeVidrio } from "./InterruptorDeVidrio";
import { ListaDeVidrio } from "./ListaDeVidrio";
import { PistaDeVidrio } from "./PistaDeVidrio";
import "./vidrio.css";

/** Vidrio moderado de los controles (prueba v8): bisel, borde, brillo y sombra bajos, casi sin reflejo. */
const OPTICA_CONTROLES: GlassOptics = { bevel: 0.3, bendDepth: 0.35, rim: 0.4, fresnel: 0.4, inner: 0.4, mirror: 0.1, shadow: 0.4 };
setGlassControlOptics(OPTICA_CONTROLES);

const KIT: KitDeVidrio = {
  Boton: BotonDeVidrio,
  Interruptor: InterruptorDeVidrio,
  Lista: ListaDeVidrio,
  Pista: PistaDeVidrio,
};

/**
 * Pantallas con vidrio líquido. Los controles del kit que queden dentro (botones primario y secundario,
 * interruptores, listas y la barra de secciones) se dibujan con la librería mientras el vidrio esté
 * encendido y haya superficies libres. El control flotante lo apaga, cambia el límite y mide.
 */
export function ZonaVidrio({ children }: { children: ReactNode }) {
  return (
    <>
      <VidrioContext.Provider value={KIT}>{children}</VidrioContext.Provider>
      <ControlDeVidrio />
    </>
  );
}
