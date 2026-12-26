/**
 * El dibujo de un bloque de la página que se compara por el cruce (`compararEnLaPagina.ts`): sin comparar, el bloque de
 * siempre; comparado, el gráfico por grupos de la sala (`ComparadoDibujado`, con su Total) en la misma caja. El paso de uno
 * a otro, y la vuelta, es la partida de la sala (`escenas/usePartida.ts`) con la animación del tablero; con movimiento
 * reducido, fundido.
 *
 * Mientras llegan las cifras por grupo se queda el gráfico sin comparar: así la partida sale del gráfico que se veía.
 * Si ya llegaron y ninguna forma sirve (`formaEnLaPagina.ts`), se queda el total con una nota que lo dice.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import "./compararEnLaPagina.css";
import { ComparadoDibujado, datosDelComparado, decisionConCifras, formaDeLosDatos, marcaDe } from "../escenas/BloqueDeEscena";
import { componenteDe } from "../bloques/registro";
import { formaEnLaPagina, notaDelTotal } from "./formaEnLaPagina";
import { usePartida } from "../escenas/usePartida";
import type { BloqueProps, CargaDeBloque } from "../modelo/contratoVista";
import type { Bloque } from "../modelo/tipos";

export type CeldaQueComparaProps = BloqueProps & {
  /** La pregunta de comparar, o `null` sin comparar. */
  comparar: string | null;
  /** El bloque con su consulta partida por la pregunta de comparar; `null` sin comparar. */
  pedido: Bloque | null;
  /** Las cifras del bloque partido; sin ellas, cargando. */
  cargaComparada: CargaDeBloque | null;
  /** El nombre corto de la pregunta de comparar (la nota de casos sin respuesta la nombra). */
  pregunta: string;
  /** Avisa a la página si el bloque se dibuja comparado: entonces su fila crece con el gráfico (`filasComparadas.ts`). */
  alComparado?: (bloque: string, comparado: boolean) => void;
  /** Alto declarado de la celda: la forma se elige para él, aunque el bloque comparado crezca después. */
  altoDeclarado?: number;
};

const DIBUJO = ".tb-cmp-dibujo";

export function CeldaQueCompara({ comparar, pedido, cargaComparada, pregunta, alComparado, altoDeclarado, ...props }: CeldaQueComparaProps) {
  const { bloque, carga, contexto } = props;
  const lugar = useRef<HTMLDivElement | null>(null);
  const caja = useCaja(lugar);
  const enCurso = comparar !== null && pedido !== null;
  const cargaDeGrupos = cargaComparada ?? { estado: "cargando" as const };
  const entrada = { comparado: enCurso, vista: pedido, original: bloque };
  const listo = enCurso && caja ? datosDelComparado(entrada, cargaDeGrupos, carga, contexto.minimo, contexto.rotulos, contexto.listas) : null;
  // La forma se elige para el alto declarado: al crecer la fila comparada no cambia de forma (y no oscila).
  const lugarDeForma = caja && altoDeclarado ? { w: caja.w, h: Math.min(caja.h, altoDeclarado) } : caja;
  const deLaRegla = listo && lugarDeForma ? formaDeLosDatos(bloque, listo, lugarDeForma) : null;
  const propia = deLaRegla ? formaEnLaPagina(deLaRegla) : null;
  const { decision, cifras } = propia && listo ? decisionConCifras(propia, bloque, listo.datos, listo.r, contexto.minimo, contexto) : { decision: propia, cifras: null };
  const forma = decision && decision.enLaApp ? decision.dibujo : null;
  const comparado = forma !== null && listo !== null && pedido !== null;
  // Se espera solo mientras las cifras vienen. Con ellas, un gráfico sin versión por grupos se ve entero y dice que
  // muestra el total: atenuado o callado, sus cifras se leerían como la comparación.
  const esperando = enCurso && !comparado && (cargaDeGrupos.estado === "cargando" || carga.estado === "cargando");
  const nota = !enCurso || comparado || esperando || !caja || carga.estado !== "listo"
    ? null
    : notaDelTotal(cargaDeGrupos.estado === "error" ? "No se pudieron calcular las cifras por grupo." : listo ? decision?.motivo ?? null : "No hay cifras por grupo.");
  const creceSuFila = comparado || nota !== null;
  const grupos = listo ? listo.datos.grupos.map((g) => g.codigo) : [];
  const opciones = listo && !listo.bateria ? listo.datos.filas.map((f) => f.codigo ?? "") : [];
  usePartida(lugar, {
    estado: comparado ? `comparado:${forma}:${bloque.id}:${comparar}:${grupos.join("\u001f")}` : `sin:${bloque.id}`,
    comparado,
    tema: contexto.tema ?? null,
    movimientoReducido: contexto.movimientoReducido,
    activa: caja !== null,
    conCifras: comparado || carga.estado === "listo",
    dibujo: DIBUJO,
  });
  useEffect(() => {
    alComparado?.(bloque.id, creceSuFila);
  }, [alComparado, bloque.id, creceSuFila]);
  useEffect(() => () => alComparado?.(bloque.id, false), [alComparado, bloque.id]);
  const Componente = componenteDe(bloque.tipo);
  const dibujo =
    comparado && forma && listo && pedido && cargaComparada ? (
      <ComparadoDibujado
        forma={forma}
        props={{ bloque: pedido, carga: cargaComparada, contexto, resaltado: null }}
        listo={listo}
        cifras={cifras}
        original={bloque}
        ancho={caja?.w ?? 0}
        pregunta={pregunta}
      />
    ) : null;
  return (
    <div
      ref={lugar}
      className="tb-cmp-lugar"
      data-comparado={comparado ? "si" : undefined}
      data-forma-comparada={comparado && forma ? marcaDe(forma, false) : undefined}
      data-cmp-variable={comparado && comparar ? comparar : undefined}
      data-cmp-grupos={comparado && grupos.length ? JSON.stringify(grupos) : undefined}
      data-cmp-opciones={comparado && opciones.length ? JSON.stringify(opciones) : undefined}
      aria-busy={esperando ? true : undefined}
    >
      {nota ? <p className="tb-cmp-nota" role="note">{nota}</p> : null}
      <div className="tb-cmp-dibujo">{dibujo ?? <Componente {...props} />}</div>
    </div>
  );
}

/** La caja del lugar en píxeles de layout; `null` hasta medirla. */
function useCaja(ref: RefObject<HTMLElement | null>): { w: number; h: number } | null {
  const [caja, setCaja] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const medir = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      setCaja((c) => (c && Math.abs(c.w - w) < 1 && Math.abs(c.h - h) < 1 ? c : w > 0 && h > 0 ? { w, h } : c));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, [ref]);
  return caja;
}
