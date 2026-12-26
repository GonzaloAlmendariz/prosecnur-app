// Rama de la Estructura (2026-10-17): pinta las piezas de un contenedor (el formulario o una sección) y el hueco
// del arrastre donde caerá lo que se arrastra. Recursiva: una sección abierta pinta su propia rama adentro.

import { createContext, Fragment, useContext } from "react";
import type { BuilderStructure } from "../types";
import type { AbrirInsertar } from "./BotonInsertar";
import { contarPiezas, type Hueco, type NodoArbol } from "./modeloEstructura";
import { FilaAgrupada } from "./FilaAgrupada";
import { formatoConteo } from "../../../lib/formatoNumero";
import { OutlineRow } from "./OutlineRow";
import type { AvisoFila } from "./PuntoAviso";
import { SeccionEstructura, type LimiteSeccion } from "./SeccionEstructura";
import { resumenDeVueltas } from "../canvas/ficha/resumenVueltas";

export type ArrastreEstructura = { fila: number; alto: number; hueco: Hueco | null };

export type ValorEstructura = {
  structure: BuilderStructure;
  seleccion: number | null;
  enRecorrido: number | null;
  arrastre: ArrastreEstructura | null;
  arrastrable: boolean;
  plegada: (fila: number) => boolean;
  avisos?: ReadonlyMap<number, readonly AvisoFila[]>;
  limite?: LimiteSeccion;
  onElegir: (fila: number) => void;
  onPlegar: (fila: number) => void;
  onInsertar?: AbrirInsertar;
  /** Abre el diseño del experimento; con `fila`, el del experimento de ese sorteo (C5, C10). */
  onAbrirPares?: (fila?: number) => void;
  rotuloSorteo?: (fila: number, n: number) => string;
  /** Nombre de una pieza que arma un experimento (C11): «Tabla del par 3», «Escenario de la viñeta 2». */
  tituloFijo?: (fila: number) => string | undefined;
  /** Códigos de las piezas recién agregadas (useRecienEnEstructura). */
  recienAgregadas?: ReadonlySet<string>;
};

export const ContextoEstructura = createContext<ValorEstructura | null>(null);

function HuecoArrastre({ alto }: { alto: number }) {
  return <div className="xfe-hueco" data-hueco="" style={{ height: alto }} aria-hidden="true" />;
}

export function RamaEstructura({
  hijos,
  contenedor,
  finSlot,
}: {
  hijos: readonly NodoArbol[];
  contenedor: number | null;
  finSlot: number;
}) {
  const c = useContext(ContextoEstructura);
  if (!c) return null;
  const hueco = c.arrastre?.hueco ?? null;
  const alto = c.arrastre?.alto ?? 0;
  const huecoEn = (indice: number) =>
    hueco && hueco.contenedor === contenedor && hueco.indice === indice ? <HuecoArrastre alto={alto} /> : null;

  return (
    <>
      {hijos.map((h) => {
        const fila = h.nodo.rowIndex;
        const active = c.seleccion === fila;
        const origen = c.arrastre?.fila === fila;
        if (h.tipo === "fila") {
          return (
            <Fragment key={fila}>
              {huecoEn(fila)}
              <OutlineRow
                node={h.nodo}
                contenedor={contenedor}
                active={active}
                origen={origen}
                enRecorrido={c.enRecorrido === fila}
                arrastrable={c.arrastrable}
                avisos={c.avisos?.get(fila)}
                onElegir={c.onElegir}
                onInsertar={c.onInsertar}
                tituloFijo={c.tituloFijo?.(fila)}
                recienAgregada={c.recienAgregadas?.has(h.nodo.name)}
              />
            </Fragment>
          );
        }
        if (h.tipo === "experimento") {
          const abierto = !c.plegada(h.id);
          return (
            <Fragment key={h.id}>
              {/* Abierta, el hueco de su primera pieza lo pinta la rama de adentro; plegada, va aquí. */}
              {abierto ? null : huecoEn(fila)}
              <FilaAgrupada
                id={h.id}
                variante={h.ranking ? "ranking" : "experimento"}
                titulo={h.titulo}
                conteo={h.resumen}
                conteoLargo={h.resumen}
                abierta={abierto}
                enRecorrido={c.enRecorrido === h.id}
                onPlegar={c.onPlegar}
                onAbrirDiseno={c.onAbrirPares && !h.ranking ? () => c.onAbrirPares?.(fila) : undefined}
              >
                {abierto ? <RamaEstructura hijos={h.hijos} contenedor={contenedor} finSlot={-1} /> : null}
              </FilaAgrupada>
            </Fragment>
          );
        }
        if (h.tipo === "sorteo") {
          const abierto = !c.plegada(h.id);
          const n = formatoConteo(h.hijos.length);
          return (
            <Fragment key={h.id}>
              {abierto ? null : huecoEn(fila)}
              <FilaAgrupada
                id={h.id}
                variante="sorteo"
                titulo={c.rotuloSorteo?.(fila, h.tarea) ?? `Asignación del par ${h.tarea}`}
                conteo={n}
                conteoLargo={`${n} cálculos que asignan al azar los dos perfiles`}
                abierta={abierto}
                enRecorrido={c.enRecorrido === h.id}
                onPlegar={c.onPlegar}
                onAbrirDiseno={c.onAbrirPares ? () => c.onAbrirPares?.(fila) : undefined}
              >
                {/* finSlot -1: el hueco de después lo pinta la rama de afuera. */}
                {abierto ? <RamaEstructura hijos={h.hijos} contenedor={contenedor} finSlot={-1} /> : null}
              </FilaAgrupada>
            </Fragment>
          );
        }
        const abierta = !c.plegada(fila);
        return (
          <Fragment key={fila}>
            {huecoEn(fila)}
            <SeccionEstructura
              node={h.nodo}
              contenedor={contenedor}
              conteo={contarPiezas(h.hijos)}
              abierta={abierta}
              active={active}
              enRecorrido={c.enRecorrido === fila}
              arrastrable={c.arrastrable}
              origen={origen}
              avisos={c.avisos?.get(fila)}
              limite={active ? c.limite : undefined}
              onElegir={c.onElegir}
              onPlegar={c.onPlegar}
              onInsertar={c.onInsertar}
              tituloFijo={c.tituloFijo?.(fila)}
              recienAgregada={c.recienAgregadas?.has(h.nodo.name)}
              vueltas={h.nodo.kind === "repeat" ? resumenDeVueltas(h.nodo.repeat_count, c.structure) : undefined}
            >
              {abierta ? (
                h.hijos.length || hueco?.contenedor === fila ? (
                  <RamaEstructura hijos={h.hijos} contenedor={fila} finSlot={h.finSlot} />
                ) : (
                  <p className="xfe-seccion__vacia">Sin piezas todavía</p>
                )
              ) : null}
            </SeccionEstructura>
          </Fragment>
        );
      })}
      {huecoEn(finSlot)}
    </>
  );
}
