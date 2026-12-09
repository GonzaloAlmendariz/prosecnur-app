/**
 * Vista de armado de un recorrido (diseño de recorridos por escenas, "Cómo se arma"; prototipo aprobado,
 * `tmp/revamp-recorridos/js/armar.js` y `css/3-vistas.css`, capturas `armar-*`): el guion a la izquierda, la escena
 * elegida editable al centro y el panel de la escena a la derecha. El centro es una mesa con su cabecera: el estilo del
 * recorrido a la izquierda y, a la derecha, el patrón de lámina, la impresión y "Presentar", la acción principal
 * (`PresentarElRecorrido`).
 *
 * El editor edita la ESCENA (`modelo/operacionesDeEscenas.ts`): nada de lo que guarda una escena se pierde al
 * editarla. Ocupa el alto de la ventana desde donde empieza; el guion y el panel desplazan por dentro y el escenario
 * se ajusta a su zona, nunca queda debajo del panel.
 *
 * La fila de pestañas de los recorridos (`fila`) va dentro de la rejilla, como la de las páginas en Diseño: sobre las
 * tres columnas y, a poca altura, solo sobre el escenario (`armado.css`). El panel de la pestaña es el escenario, como
 * en Diseño lo es el lienzo.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { FuenteDeEscenas } from "../escenas/fuente";
import type { Paso, Recorrido } from "../modelo/tipos";
import { estiloRecorrido } from "./accionesDeRecorridos";
import { ProveedorDeArmado } from "./armado";
import { BotonImprimir } from "./BotonImprimir";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { EscenarioDeArmado } from "./EscenarioDeArmado";
import { GuionDeEscenas } from "./GuionDeEscenas";
import { PanelDeEscena } from "./PanelDeEscena";
import { PatronDeLamina } from "./PatronDeLamina";
import { PresentarElRecorrido, type ComoPresentar } from "./PresentarElRecorrido";
import { ID_PANEL_RECORRIDO, idDePestanaDeRecorrido } from "./PestanasDeRecorridos";
import { SelectorDeEstilo } from "./SelectorDeEstilo";
import "./recorridos.css";
import "./armado.css";

export type EditorRecorridoProps = {
  recorrido: Recorrido;
  paso: Paso;
  /** Las cifras de las escenas (en la app, el motor en vivo). */
  fuente: FuenteDeEscenas;
  /** Hay más de un recorrido: el editor es el panel de su pestaña. */
  conPestanas: boolean;
  alElegir: (id: string) => void;
  alMover: (id: string, hacia: number) => void;
  /** Duplica la escena `id` (la elegida desde la cabecera del guion, o la de la tarjeta). */
  alDuplicar: (id: string) => void;
  alBorrar: (id: string) => void;
  alNueva: () => void;
  /** Presenta desde el inicio, desde la escena elegida o con la vista del expositor. */
  alPresentar: (como: ComoPresentar) => void;
  /** "Explorar el tablero" desde la escena elegida. */
  alExplorar: () => void;
  /** Sin la impresión ni el patrón (el arnés de desarrollo, que no tiene enrutador de la app). */
  sinHerramientas?: boolean;
  /** La fila de pestañas de los recorridos: va en la rejilla para que las columnas empiecen donde en Diseño. */
  fila?: ReactNode;
};

export function EditorRecorrido(p: EditorRecorridoProps) {
  const { recorrido, paso } = p;
  const c = useContextoDeRecorridos();
  // El editor llega hasta el pie de la ventana: se mide dónde empieza (como el cajón de Diseño).
  const marco = useRef<HTMLDivElement | null>(null);
  const [arriba, setArriba] = useState<number | null>(null);
  useLayoutEffect(() => {
    const medir = () => {
      const el = marco.current;
      if (!el) return;
      const scroll = el.closest<HTMLElement>(".pulso-page-frame-body")?.scrollTop ?? 0;
      setArriba(Math.max(0, Math.round(el.getBoundingClientRect().top + scroll)));
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);
  return (
    <div ref={marco} className="tablero-rec-marco" style={arriba !== null ? ({ "--tablero-rec-arriba": `${arriba}px` } as CSSProperties) : undefined}>
      <ProveedorDeArmado fuente={p.fuente} recorrido={recorrido} paso={paso} enunciados={c.enunciados}>
        <div className="tablero-arm" data-qa-geometry-group="tablero/armado" data-qa-geometry-contract="intrinsic">
          {p.fila ? <div className="tablero-arm-fila">{p.fila}</div> : null}
          <GuionDeEscenas alElegir={p.alElegir} alMover={p.alMover} alDuplicar={p.alDuplicar} alBorrar={p.alBorrar} alNueva={p.alNueva} />
          <div
            className="tablero-arm-centro"
            id={ID_PANEL_RECORRIDO}
            role={p.conPestanas ? "tabpanel" : undefined}
            aria-labelledby={p.conPestanas ? idDePestanaDeRecorrido(recorrido.id) : undefined}
          >
            <header className="tablero-arm-cab">
              <SelectorDeEstilo recorrido={recorrido} alCambiar={(e) => estiloRecorrido(recorrido.id, e)} />
              <span className="tablero-arm-cab-acciones">
                {p.sinHerramientas ? null : <PatronDeLamina recorrido={recorrido} />}
                {p.sinHerramientas ? null : <BotonImprimir recorrido={recorrido} />}
                <PresentarElRecorrido numero={recorrido.pasos.indexOf(paso) + 1} alPresentar={p.alPresentar} />
              </span>
            </header>
            <EscenarioDeArmado alExplorar={p.alExplorar} alElegir={p.alElegir} />
          </div>
          <PanelDeEscena />
        </div>
      </ProveedorDeArmado>
    </div>
  );
}
