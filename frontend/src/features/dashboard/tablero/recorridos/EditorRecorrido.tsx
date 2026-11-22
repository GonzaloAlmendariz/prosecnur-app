/**
 * Editor de un recorrido como presentación (prototipo aprobado, `recorridos.js`, `R.html`;
 * capturas `22-v14-rec-editor`, `22-v16-rec-editor`): cabecera con el nombre, la cuenta de
 * láminas, el estilo y la lámina nueva; debajo la tira de láminas, el escenario 16:9 y el
 * panel de la lámina.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Plus, Presentation } from "../../../../vendor/lucide-react";
import type { Paso, Recorrido } from "../modelo/tipos";
import { estiloRecorrido } from "./accionesDeRecorridos";
import { BotonImprimir } from "./BotonImprimir";
import { Escenario } from "./Escenario";
import { PatronDeLamina } from "./PatronDeLamina";
import { PanelLamina } from "./PanelLamina";
import { ID_PANEL_RECORRIDO, idDePestanaDeRecorrido } from "./PestanasDeRecorridos";
import { SelectorDeEstilo } from "./SelectorDeEstilo";
import { TiraLaminas } from "./TiraLaminas";

export type EditorRecorridoProps = {
  recorrido: Recorrido;
  paso: Paso;
  /** Hay más de un recorrido: el editor es el panel de su pestaña. */
  conPestanas: boolean;
  alElegir: (id: string) => void;
  alMover: (id: string, hacia: number) => void;
  alDuplicar: () => void;
  alBorrar: () => void;
  alNueva: () => void;
  alMaqueta: () => void;
  alPresentar: () => void;
  /** "Explorar el tablero" desde la lámina elegida. */
  alExplorar: () => void;
};

export function EditorRecorrido(p: EditorRecorridoProps) {
  const { recorrido, paso } = p;
  const indice = Math.max(0, recorrido.pasos.findIndex((x) => x.id === paso.id));
  const n = recorrido.pasos.length;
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
    <Panel
      noPadding
      className="tablero-rec-editor"
      id={ID_PANEL_RECORRIDO}
      role={p.conPestanas ? "tabpanel" : undefined}
      aria-labelledby={p.conPestanas ? idDePestanaDeRecorrido(recorrido.id) : undefined}
    >
      <header className="tablero-rec-cab">
        <span className="tablero-rec-cab-icono" aria-hidden="true">
          <Presentation size={16} />
        </span>
        <span className="tablero-rec-cab-nombre">{recorrido.nombre.trim() || "Recorrido sin nombre"}</span>
        <span className="tablero-rec-cab-cuenta">{`${n} ${n === 1 ? "lámina" : "láminas"}`}</span>
        <SelectorDeEstilo recorrido={recorrido} alCambiar={(e) => estiloRecorrido(recorrido.id, e)} />
        <span className="tablero-rec-cab-acciones">
          <PatronDeLamina recorrido={recorrido} />
          <BotonImprimir recorrido={recorrido} />
          <PulsoButton variant="secondary" size="sm" aria-haspopup="dialog" onClick={p.alNueva}>
            <Plus size={15} aria-hidden="true" />
            Nueva lámina
          </PulsoButton>
        </span>
      </header>
      <div className="tablero-rec-cuerpo">
        <TiraLaminas
          recorrido={recorrido}
          elegida={paso}
          alElegir={p.alElegir}
          alMover={p.alMover}
          alDuplicar={p.alDuplicar}
          alBorrar={p.alBorrar}
          alNueva={p.alNueva}
        />
        <Escenario recorrido={recorrido} paso={paso} indice={indice} alPresentar={p.alPresentar} alExplorar={p.alExplorar} />
        <PanelLamina recorrido={recorrido} paso={paso} indice={indice} alMaqueta={p.alMaqueta} />
      </div>
    </Panel>
    </div>
  );
}
