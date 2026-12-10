import { useEffect, type ReactNode } from "react";

import { VidrioContext, useEstadoVidrio, type KitDeVidrio } from "../../lib/vidrio/contexto";
import { QUICK, setGlassTempo } from "../../vendor/liquid-glass/engine";
import { setGlassControlOptics, type GlassOptics } from "../../vendor/liquid-glass/glass-layer";
import { BotonDeVidrio } from "./BotonDeVidrio";
import { ControlDeVidrio } from "./ControlDeVidrio";
import { InterruptorDeVidrio } from "./InterruptorDeVidrio";
import { ListaDeVidrio } from "./ListaDeVidrio";
import { PistaDeVidrio } from "./PistaDeVidrio";
import "./vidrio.css";

/**
 * Vidrio suave de los controles: la mitad del bisel, el borde y la sombra de la prueba v8, para que
 * case con los paneles planos en vez de resaltar sobre ellos.
 */
const OPTICA_CONTROLES: GlassOptics = { bevel: 0.15, bendDepth: 0.2, rim: 0.25, fresnel: 0.25, inner: 0.25, mirror: 0.05, shadow: 0.25 };
setGlassControlOptics(OPTICA_CONTROLES);

/**
 * Ritmo intermedio entre los dos de la librería. `default` se sentía lento y `quick` hacía que la lista
 * apareciera de golpe: se usa `quick` con sus velocidades rebajadas (el default es 1; quick, 2.12 en el
 * select y 3.4 en el popover). Se ajusta la configuración que la librería exporta, sin tocar su código.
 */
QUICK.stretch.open = 1.6;
QUICK.stretch.close = 1.3;
QUICK.morph.open = 2.2;
QUICK.morph.close = 1.7;
QUICK.menu.open = 0.34;
QUICK.menu.close = 0.26;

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
  const estado = useEstadoVidrio();
  const encendido = estado.activo && estado.soportado;

  // Mientras la zona está montada con el vidrio encendido: ritmo intermedio y la marca en <html> que
  // ajusta los paneles, tablas y campos planos para que se integren (vidrio.css).
  useEffect(() => {
    if (!encendido) return undefined;
    setGlassTempo("quick");
    document.documentElement.dataset.vidrio = "on";
    return () => {
      setGlassTempo("default");
      delete document.documentElement.dataset.vidrio;
    };
  }, [encendido]);

  return (
    <>
      <VidrioContext.Provider value={KIT}>{children}</VidrioContext.Provider>
      <ControlDeVidrio />
    </>
  );
}
