// Tira de miniaturas bajo el lienzo (F6.1; dirección F6 §4.1 «Visor»), como el panel de diapositivas de PowerPoint o
// Canva pero horizontal, agrupada por capítulo. Miniaturas reales de TODAS las láminas (F6 §5.3): un lote en segundo
// plano (`useMiniaturasLote`, nunca un render masivo síncrono) que pinta cada lámina conforme llega; mientras tanto, un
// esqueleto en la misma caja (C2). Sin lote (base sin preparar) cae a la imagen de las ya vistas o a la ficha de tipo.
// Las miniaturas se reordenan arrastrando su asa, o con espacio y flechas (ordenArrastre.ts, useOrdenLaminas.ts): una
// sola lista horizontal a través de los grupos, así que soltar en otro grupo cambia la lámina de capítulo.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import { ladoInsercion, sinDesplazar } from "./indicadorInsercion";
import { CSS } from "@dnd-kit/utilities";
import { RotateCw } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { FantasmaArrastre } from "../arrastre/FantasmaArrastre";
import { TRANSICION_ORDENABLE } from "../arrastre/movimientoArrastre";
import { useFantasma } from "../arrastre/useFantasma";
import { FantasmaMiniatura } from "./FantasmaMiniatura";
import { usePlanStore } from "../store";
import type { EstructuraInforme, LaminaEnEstructura } from "./modeloEstructura";
import { useLaminasUi } from "./laminasStore";
import { ContenidoMiniatura } from "./miniaturas/ContenidoMiniatura";
import { ANUNCIO_INICIAL, siguienteAnuncio } from "./miniaturas/anuncioTira";
import { avisoVacios } from "./miniaturas/loteMiniaturas";
import { useMiniaturasLoteStore } from "./miniaturas/miniaturasStore";
import { reintentarConFoco } from "./miniaturas/reintentarConFoco";
import { rotuloEstado, vistaDeMiniatura } from "./miniaturas/vistaMiniatura";
import { useMiniaturasLote } from "./miniaturas/useMiniaturasLote";
import { AsaLamina } from "./AsaLamina";
import { nombreParaMover, useOrdenLaminas } from "./useOrdenLaminas";
import { useLaminasRecienAgregadas } from "./useLaminasRecienAgregadas";
import "./tiraMiniaturas.css";
import { formatoConteo } from "../../../lib/formatoNumero";

type Grupo = { id: string; rotulo: string; laminas: LaminaEnEstructura[] };

export function gruposDeTira(estructura: EstructuraInforme): Grupo[] {
  return estructura.nodos.map((n) => n.clase === "bloque"
    ? { id: n.id, rotulo: n.titulo, laminas: n.laminas }
    : {
        id: n.id,
        rotulo: `${n.numero}. ${n.titulo}`,
        laminas: [n.separador, ...n.laminas, ...n.subcapitulos.flatMap((s) => [s.separador, ...s.laminas])],
      });
}

/** Orden en que el lote dibuja: la lámina activa, luego las demás de la más cercana a la más lejana (la siguiente antes
 *  que la anterior). Sólo ordena lo que se pide; las ya dibujadas no vuelven a viajar (`planPedido`). */
export function ordenDeDibujo<T extends { posicion: number }>(laminas: readonly T[], activa: number): T[] {
  return laminas
    .map((l, i) => ({ l, i, d: Math.abs(l.posicion - activa) * 2 - (l.posicion > activa ? 1 : 0) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map((x) => x.l);
}

type Props = { estructura: EstructuraInforme; posicionActiva: number; onIr: (posicion: number) => void };

export function TiraMiniaturas({ estructura, posicionActiva, onIr }: Props) {
  const miniaturas = useLaminasUi((s) => s.miniaturas);
  const slides = usePlanStore((s) => s.plan.slides);
  const grupos = useMemo(() => gruposDeTira(estructura), [estructura]);
  const ref = useRef<HTMLElement>(null);
  // En el marco compacto la tira se pliega por CSS: no se dibuja el lote de todas, pero sí la lámina activa, para que
  // el lienzo no se quede en la maqueta (G3 de la segunda pasada: a 1024 px el lienzo nunca pasaba de la maqueta).
  const [visible, setVisible] = useState(true);
  // La lámina en el lienzo va primero en el lote y después sus vecinas: el lote dibuja en orden y, con la activa al
  // final (abrir en la 16 de 17), el lienzo se quedaba en "Dibujando la lámina" hasta que pasaban las otras quince.
  const delLote = useMemo(
    () => (visible ? ordenDeDibujo(estructura.laminas, posicionActiva) : estructura.laminas.filter((l) => l.posicion === posicionActiva)),
    [visible, estructura.laminas, posicionActiva],
  );
  const { entradas, avance, reintentar } = useMiniaturasLote(delLote, true);
  const porId = useMemo(() => new Map(slides.map((s) => [s.id, s])), [slides]);
  // Un anuncio por lote, no por lámina; recuerda el último lote para decir cómo terminó (anuncioTira.ts).
  const vigente = useMiniaturasLoteStore((s) => s.vigente);
  const anuncio = useRef(ANUNCIO_INICIAL);
  const fantasma = useFantasma();
  const orden = useOrdenLaminas(estructura.laminas, { alEmpezar: fantasma.alEmpezar, alTerminar: (_id, cambio) => fantasma.alTerminar(cambio) });
  const enMano = fantasma.activo ? estructura.laminas.find((l) => l.id === fantasma.activo) : undefined;
  const vistaEnMano = enMano ? vistaDeMiniatura(entradas[enMano.id], miniaturas[enMano.id]) : null;
  const ids = useMemo(() => grupos.flatMap((g) => g.laminas.map((l) => l.id)), [grupos]);
  const recientes = useLaminasRecienAgregadas(ids);
  anuncio.current = siguienteAnuncio(anuncio.current, vigente, entradas);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setVisible(el.getClientRects().length > 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(`[data-miniatura="${posicionActiva}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [posicionActiva]);

  return (
    <>
      {/* La región viva va FUERA del nav con aria-busy: varios lectores callan las regiones bajo un ancestro ocupado. */}
      <span className="pulso-sr-only" role="status">{visible ? anuncio.current.texto : ""}</span>
      <DndContext {...orden}>
      <SortableContext items={ids} strategy={sinDesplazar}>
      <nav
        ref={ref}
        className="pulso-f6-tira"
        aria-label="Miniaturas de las láminas"
        aria-busy={avance ? avance.listas < avance.total : undefined}
        data-avance={avance ? "" : undefined}
        style={avance ? ({ "--pulso-f6-tira-avance": `${Math.round((avance.listas / Math.max(1, avance.total)) * 100)}%` } as CSSProperties) : undefined}
      >
        {grupos.map((g) => (
          <section
            key={g.id}
            className={`pulso-f6-tira-grupo${g.laminas.some((l) => l.posicion === posicionActiva) ? " is-actual" : ""}`}
            aria-label={`${g.rotulo}, ${formatoConteo(g.laminas.length)} ${g.laminas.length === 1 ? "lámina" : "láminas"}`}
          >
            <span className="pulso-f6-tira-cabeza">
              <span className="pulso-f6-tira-rotulo" title={g.rotulo}>{g.rotulo}</span>
              <span className="pulso-f6-tira-cuenta" aria-hidden="true">{formatoConteo(g.laminas.length)}</span>
            </span>
            <ul className="pulso-f6-tira-fila" data-qa-geometry-group="graficos/f6-tira" data-qa-geometry-contract="equal">
              {g.laminas.map((l) => {
                const entrada = entradas[l.id];
                const { vista, src } = vistaDeMiniatura(entrada, miniaturas[l.id]);
                const activa = l.posicion === posicionActiva;
                const parcial = avisoVacios(entrada);
                const motivo = parcial && entrada?.vacios?.motivo ? ` (${entrada.vacios.motivo})` : "";
                return (
                  <ItemTira key={l.id} lamina={l}>
                    <button
                      type="button"
                      className={`pulso-f6-miniatura is-${vista}${activa ? " is-activa" : ""}`}
                      aria-current={activa ? "true" : undefined}
                      aria-label={`Lámina ${l.posicion}: ${l.titulo}${rotuloEstado(vista)}${vista === "error" && entrada?.error ? `: ${entrada.error}` : ""}${parcial ? `, ${parcial}${motivo}` : ""}`}
                      title={vista === "error" && entrada?.error ? entrada.error : parcial ? `${parcial}${motivo}` : undefined}
                      data-miniatura={l.posicion}
                      data-miniatura-estado={entrada?.estado ?? "sin_lote"}
                      data-recien-agregado={recientes.has(l.id) ? "" : undefined}
                      onClick={() => onIr(l.posicion)}
                    >
                      <ContenidoMiniatura vista={vista} src={src} slide={porId.get(l.id)} lamina={l} />
                      {parcial && entrada?.vacios && (
                        <span className="pulso-f6-miniatura-parcial" aria-hidden="true">{entrada.vacios.vacios} de {entrada.vacios.pedidos} sin datos</span>
                      )}
                      <span className="pulso-f6-miniatura-num" aria-hidden="true">{l.posicion}</span>
                    </button>
                    {vista === "error" && (
                      <PulsoButton
                        variant="icon"
                        tone="quiet"
                        size="sm"
                        className="pulso-f6-miniatura-reintentar"
                        aria-label={`Reintentar la miniatura de la lámina ${l.posicion}`}
                        title={entrada?.error ? `${entrada.error} Reintentar.` : "Reintentar"}
                        onClick={(e) => reintentarConFoco(e.currentTarget.parentElement, () => reintentar(l.id))}
                      >
                        <RotateCw aria-hidden="true" />
                      </PulsoButton>
                    )}
                  </ItemTira>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
      </SortableContext>
      <FantasmaArrastre dropAnimation={fantasma.dropAnimation} forma="miniatura">
        {enMano && vistaEnMano ? (
          <FantasmaMiniatura lamina={enMano} vista={vistaEnMano.vista} src={vistaEnMano.src} slide={porId.get(enMano.id)} activa={enMano.posicion === posicionActiva} />
        ) : null}
      </FantasmaArrastre>
      </DndContext>
    </>
  );
}

/** Una miniatura ordenable: el `li` se desplaza (sólo transform) y el asa es lo único que inicia el arrastre. */
function ItemTira({ lamina, children }: { lamina: LaminaEnEstructura; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, index, activeIndex, overIndex } = useSortable({ id: lamina.id, transition: TRANSICION_ORDENABLE });
  const estilo: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  // R5-7: las vecinas no se corren por debajo de las cabeceras de grupo; la de destino marca dónde entra.
  const lado = ladoInsercion(index, activeIndex, overIndex);
  return (
    <li ref={setNodeRef} style={estilo} className={`pulso-f6-tira-item${isDragging ? " is-arrastrando" : ""}${lado ? ` is-destino-${lado}` : ""}`} data-qa-geometry-member>
      {children}
      <AsaLamina ref={setActivatorNodeRef} donde="tira" etiqueta={`Mover ${nombreParaMover(lamina)}`} {...attributes} {...listeners} />
    </li>
  );
}
