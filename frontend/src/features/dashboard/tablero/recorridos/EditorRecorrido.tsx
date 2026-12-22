/**
 * Vista de armado de un recorrido (diseño de recorridos por escenas, "Cómo se arma"; prototipo aprobado,
 * `tmp/revamp-recorridos/js/armar.js` y `css/3-vistas.css`, capturas `armar-*`): el guion a la izquierda, la escena
 * elegida editable al centro y el panel de la escena a la derecha. El centro es una mesa con dos barras: arriba, lo del
 * recorrido entero (formato y revisión a la izquierda; la impresión y "Presentar", la acción principal, a la derecha,
 * `PresentarElRecorrido`); al pie, lo de la escena elegida (`EscenarioDeArmado`).
 *
 * El editor edita la ESCENA (`modelo/operacionesDeEscenas.ts`): nada de lo que guarda una escena se pierde al
 * editarla. Ocupa el alto de la ventana desde donde empieza; el guion y el panel desplazan por dentro y el escenario
 * se ajusta a su zona, nunca queda debajo del panel.
 *
 * La fila de pestañas de los recorridos (`fila`) va dentro de la rejilla, como la de las páginas en Diseño: sobre las
 * tres columnas y, a poca altura, solo sobre el escenario (`armado.css`). El panel de la pestaña es el escenario, como
 * en Diseño lo es el lienzo.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { FuenteDeEscenas } from "../escenas/fuente";
import type { Paso, Recorrido } from "../modelo/tipos";
import type { EleccionDeEscena } from "../modelo/operacionesDeEscenas";
import { ProveedorDeArmado } from "./armado";
import { BotonDelFormato, BotonDeRevision, PreviaALaVista } from "./BotonDelFormato";
import { BotonImprimir } from "./BotonImprimir";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { EscenarioDeArmado } from "./EscenarioDeArmado";
import { GuionDeEscenas } from "./GuionDeEscenas";
import { InspectorDelArmado } from "./InspectorDelArmado";
import { ContextoDePrevia, conTransicion, mismaPrevia, type ControlDePrevia, type PreviaDeFormato } from "./previaDelFormato";
import { PresentarElRecorrido, type ComoPresentar } from "./PresentarElRecorrido";
import { ID_PANEL_RECORRIDO, idDePestanaDeRecorrido } from "./PestanasDeRecorridos";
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
  alNueva: (eleccion: EleccionDeEscena) => void;
  /** Presenta desde el inicio, desde la escena elegida o con la vista del expositor. */
  alPresentar: (como: ComoPresentar) => void;
  /** Sin la impresión ni el patrón (el arnés de desarrollo, que no tiene enrutador de la app). */
  sinHerramientas?: boolean;
  /** La fila de pestañas de los recorridos: va en la rejilla para que las columnas empiecen donde en Diseño. */
  fila?: ReactNode;
};

export function EditorRecorrido(p: EditorRecorridoProps) {
  const { paso } = p;
  const c = useContextoDeRecorridos();
  // Vista previa del formato: el armado (escenario y guion) se dibuja con el estilo que se mira en la galería.
  const [previa, setPrevia] = useState<PreviaDeFormato>(null);
  // La última vista previa pedida, anotada en el acto: la transición de vista aplica el cambio más tarde, y si el puntero
  // sale antes, ese cambio pendiente no debe dejar puesta una vista previa que ya nadie mira.
  const pedida = useRef<PreviaDeFormato>(null);
  const movimientoReducido = c.movimientoReducido;
  // Sin cambio, nada (ni el fundido): el puntero entra y sale de la misma tarjeta muchas veces.
  const poner = useCallback(
    (x: PreviaDeFormato) => {
      if (mismaPrevia(pedida.current, x)) return;
      pedida.current = x;
      conTransicion(() => setPrevia(pedida.current), movimientoReducido);
    },
    [movimientoReducido],
  );
  const control = useMemo((): ControlDePrevia => ({ previa, poner }), [previa, poner]);
  // Otro recorrido: la vista previa no lo sigue.
  useEffect(() => {
    pedida.current = null;
    setPrevia(null);
  }, [p.recorrido.id]);
  const { recorrido } = p;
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
      <ContextoDePrevia.Provider value={control}>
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
              <span className="tablero-arm-cab-formato">
                <BotonDelFormato guardado={p.recorrido} />
                <BotonDeRevision />
                <PreviaALaVista guardado={p.recorrido} previa={previa} />
              </span>
              <span className="tablero-arm-cab-acciones">
                {p.sinHerramientas ? null : <BotonImprimir recorrido={p.recorrido} />}
                <PresentarElRecorrido numero={recorrido.pasos.indexOf(paso) + 1} alPresentar={p.alPresentar} />
              </span>
            </header>
            <EscenarioDeArmado alElegir={p.alElegir} alDuplicar={() => p.alDuplicar(paso.id)} alBorrar={() => p.alBorrar(paso.id)} />
          </div>
          <InspectorDelArmado alElegir={p.alElegir} />
        </div>
      </ProveedorDeArmado>
      </ContextoDePrevia.Provider>
    </div>
  );
}
