/**
 * Escenario de la vista de armado: la escena elegida dibujada con el escenario real (`escenas/Escenario`) a 16:9, tan
 * grande como cabe en su zona, con la capa de edición encima. Al pasar de una escena a otra viaja como al presentar.
 * Al pie de la mesa, las acciones de la escena elegida: a la izquierda en cuál se está, con las flechas a la anterior
 * y a la siguiente; a la derecha "Ver la entrada", duplicarla y borrarla. Lo del recorrido entero va en la cabecera.
 *
 * "Ver la entrada" repite la llegada a la escena sin tocar el escenario: lo vuelve a montar en la escena anterior y,
 * dibujada esa, le pide la elegida, que llega como al presentar (viaje o fundido, según su Movimiento). Mientras dura,
 * la capa de edición se retira. La primera escena no tiene de dónde llegar: ahí el botón queda apagado con su causa.
 *
 * Mide si el titular cabe: el escenario baja su letra por escalones y, si ni el menor cabe, marca la escena
 * (`is-titular-largo`); el panel lo avisa.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { nombreDeAtajo } from "../../../../lib/teclado";
import { ChevronLeft, ChevronRight, Copy, RotateCcw, Trash2 } from "../../../../vendor/lucide-react";
import { Escenario } from "../escenas/Escenario";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useArmado } from "./armado";
import { CapaDeEdicion } from "./CapaDeEdicion";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { conPrevia, usePreviaDelFormato } from "./previaDelFormato";
import { aperturaParaLaForma } from "./SelectorDeForma";
import { vecinaEnElGuion } from "./resumenDelRecorrido";

export type EscenarioDeArmadoProps = {
  /** Pasa a otra escena del guion (las flechas del pie). */
  alElegir: (id: string) => void;
  /** Duplica la escena elegida. */
  alDuplicar: () => void;
  /** Borra la escena elegida. */
  alBorrar: () => void;
};

/** Lo que tarda en dibujarse la escena anterior antes de pedir la elegida. */
const ANTES_DE_LA_ENTRADA_MS = 120;
/** Lo más que dura una llegada con su entrada por partes: pasado esto vuelve la capa de edición. */
const DURACION_DE_LA_ENTRADA_MS = 2400;

type Entrada = { vuelta: number; fase: "antes" | "llegando" };

/** Avisa al store si el titular de la escena dibujada no cabe ni con el escalón menor. */
function useTitularLargo(marco: RefObject<HTMLDivElement | null>, paso: string) {
  useEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const mirar = () => {
      const largo = el.querySelector(".tb-esc-capa:not(.is-saliendo) .tb-esc.is-titular-largo") !== null;
      useRecorridosStore.getState().marcarTitularLargo(paso, largo);
    };
    mirar();
    if (typeof MutationObserver === "undefined") return undefined;
    const mo = new MutationObserver(mirar);
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    return () => mo.disconnect();
  }, [marco, paso]);
}

export function EscenarioDeArmado({ alElegir, alDuplicar, alBorrar }: EscenarioDeArmadoProps) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const marco = useRef<HTMLDivElement | null>(null);
  const alListo = useCallback((listo: boolean) => useRecorridosStore.getState().ponerCalculando(!listo), []);
  useTitularLargo(marco, a.paso.id);
  const total = a.escenas.length;
  const unaSola = total < 2;
  const anterior = vecinaEnElGuion(total, a.indice, -1);
  const siguiente = vecinaEnElGuion(total, a.indice, 1);
  // "Ver la entrada": cuántas veces se pidió (la clave que vuelve a montar el escenario) y en qué va.
  const vueltas = useRef(0);
  const [entrada, setEntrada] = useState<Entrada | null>(null);
  const paso = a.paso.id;
  useEffect(() => setEntrada(null), [paso]);
  useEffect(() => {
    if (!entrada) return undefined;
    const t = window.setTimeout(() => setEntrada(entrada.fase === "antes" ? { ...entrada, fase: "llegando" } : null), entrada.fase === "antes" ? ANTES_DE_LA_ENTRADA_MS : DURACION_DE_LA_ENTRADA_MS);
    return () => window.clearTimeout(t);
  }, [entrada]);
  const verLaEntrada = () => {
    if (anterior === null) return;
    vueltas.current += 1;
    setEntrada({ vuelta: vueltas.current, fase: "antes" });
  };
  // Vista previa del formato: solo el escenario se dibuja con el estilo que se mira (el guion queda como está guardado).
  const { previa } = usePreviaDelFormato();
  // Una forma solo cambia las aperturas (portada, separador, cierre, texto): si la escena elegida no es una, la vista
  // previa de la forma se ve en la primera apertura del guion.
  const apertura = previa?.forma ? aperturaParaLaForma(a.recorrido.pasos, a.indice) : null;
  const indice = apertura ?? (entrada?.fase === "antes" && anterior !== null ? anterior : a.indice);
  const base = a.fuenteDelEscenario;
  const fuente = useMemo(() => {
    const r = conPrevia(base.recorrido, previa);
    return r === base.recorrido ? base : { ...base, recorrido: r };
  }, [base, previa]);
  return (
    <section className="tablero-arm-escenario" aria-label={`Escena ${a.indice + 1} en edición`}>
      <div className="tablero-arm-escenario-caja" data-qa-geometry-group="tablero/armado-escenario" data-qa-geometry-contract="intrinsic" data-qa-geometry-capacity="owned">
        <div ref={marco} className="tablero-arm-escenario-marco">
          <Escenario key={vueltas.current} fuente={fuente} escenas={a.escenas} indice={indice} movimientoReducido={c.movimientoReducido} alListo={alListo} />
          {entrada || apertura !== null ? null : <CapaDeEdicion marco={marco} />}
        </div>
      </div>
      <div className="tablero-arm-escenario-pie" role="group" aria-label="Escena elegida">
        <span className="tablero-arm-pie-pasos">
          <PulsoButton variant="icon" size="sm" aria-label="Escena anterior" ayuda="Escena anterior" disabled={anterior === null} onClick={() => anterior !== null && alElegir(a.escenas[anterior].id)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </PulsoButton>
          <span className="tablero-arm-pie-cuenta" aria-live="polite">{`Escena ${a.indice + 1} de ${total}`}</span>
          <PulsoButton variant="icon" size="sm" aria-label="Escena siguiente" ayuda="Escena siguiente" disabled={siguiente === null} onClick={() => siguiente !== null && alElegir(a.escenas[siguiente].id)}>
            <ChevronRight size={16} aria-hidden="true" />
          </PulsoButton>
        </span>
        <span className="tablero-arm-pie-acciones">
          <PulsoButton
            variant="secondary"
            size="sm"
            aria-label="Ver la entrada"
            ayuda={anterior === null ? "La primera escena no llega desde otra" : "Repite la llegada desde la escena anterior"}
            aria-disabled={anterior === null || undefined}
            onClick={verLaEntrada}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span className="tablero-arm-pie-rotulo">Ver la entrada</span>
          </PulsoButton>
          <PulsoButton variant="secondary" size="sm" className="tablero-arm-pie-icono" aria-label="Duplicar la escena" ayuda="Duplicar la escena" atajo={nombreDeAtajo("D")} onClick={alDuplicar}>
            <Copy size={14} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton
            variant="secondary"
            size="sm"
            className="tablero-arm-pie-icono"
            aria-label="Borrar la escena"
            ayuda={unaSola ? "Es la única escena del recorrido" : "Borrar la escena"}
            atajo={unaSola ? undefined : "Supr"}
            aria-disabled={unaSola || undefined}
            onClick={() => !unaSola && alBorrar()}
          >
            <Trash2 size={14} aria-hidden="true" />
          </PulsoButton>
        </span>
      </div>
    </section>
  );
}
