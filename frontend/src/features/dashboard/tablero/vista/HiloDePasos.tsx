/**
 * Marco del gráfico en foco (diseño, sección 3; prototipo, `foco.js`, `crearMarco`): el hilo de pasos, el título y una línea
 * fina de estado. Va en la lámina, en lugar de la ceja y el titular, que solo afirman en el guion.
 *
 * El hilo empieza en la escena ("Escena 7", que vuelve al guion) y cada paso se alcanza con un clic. Los del medio que no
 * caben se pliegan en un botón con su cuenta. El título baja de letra hasta caber en su caja.
 *
 * La línea de estado es texto, sin mandos (los mandos están en la esfera del gráfico): dice el filtro, la comparación y los
 * grupos parciales que el hilo y el título no dicen ya (`estadoDelFoco.ts`). Sin nada que decir no se dibuja; su lugar queda.
 * Sustituye a la fila de fichas que el dueño del producto retiró el 2026-11-25.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useContext, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronRight } from "../../../../vendor/lucide-react";
import { estadoDelFoco } from "./estadoDelFoco";
import { ContextoDeFormas } from "./fichas/formasEnVivo";
import type { FichaDeFoco } from "./fichas/modeloDeFichas";

export type PasoVisible = { indice: number; texto: string; actual: boolean };

export type HiloDePasosProps = {
  /** Número de la escena, desde 1. */
  escena: number;
  pasos: readonly PasoVisible[];
  titulo: string;
  /** Lo que el paso tiene puesto (`ControlDeExploracion.fichas`): de ahí sale la línea de estado. */
  fichas?: readonly FichaDeFoco[];
  /** Sin estas acciones (la capa que sale) solo se ve. */
  alGuion?: () => void;
  alPaso?: (indice: number) => void;
};

/** Letras del título: una línea con las mayores, dos con las menores. */
const LETRAS: readonly (readonly [number, number])[] = [
  [34, 1],
  [28, 1],
  [22, 2],
  [19, 2],
];
const INTERLINEA = 1.18;

/** Aire entre el hilo y el logo. */
const AIRE_DEL_LOGO = 24;

const SIN_FICHAS: readonly FichaDeFoco[] = [];

export function HiloDePasos({ escena, pasos, titulo, fichas = SIN_FICHAS, alGuion, alPaso }: HiloDePasosProps) {
  const hilo = useRef<HTMLElement | null>(null);
  const h2 = useRef<HTMLHeadingElement | null>(null);
  const [plegados, setPlegados] = useState(0);
  const firma = `${escena}|${pasos.map((p) => p.texto).join("|")}`;

  // Al cambiar los pasos se vuelve a probar con todos; después se pliega uno más mientras no quepan.
  useLayoutEffect(() => setPlegados(0), [firma]);
  useLayoutEffect(() => {
    const el = hilo.current;
    if (!el) return;
    const logo = el.closest(".tb-esc")?.querySelector<HTMLElement>(".tb-lam-logo[data-pos='arriba']");
    if (logo && logo.offsetLeft > 0) el.style.maxWidth = `${Math.max(200, logo.offsetLeft - el.offsetLeft - AIRE_DEL_LOGO)}px`;
    if (el.scrollWidth > el.clientWidth + 1 && plegados < pasos.length - 1) setPlegados((n) => n + 1);
  }, [plegados, firma, pasos.length]);

  useLayoutEffect(() => {
    const el = h2.current;
    const texto = el?.firstElementChild;
    if (!el || !(texto instanceof HTMLElement)) return;
    for (const [letra, lineas] of LETRAS) {
      el.style.setProperty("--foco-titulo", String(letra));
      if (texto.offsetHeight <= letra * INTERLINEA * lineas + 4) return;
    }
  });

  const visibles = plegados > 0 ? pasos.slice(plegados) : pasos;
  const ultimoPlegado = plegados > 0 ? pasos[plegados - 1] : null;
  // El gráfico comparado en foco dice cuántos de sus grupos se ven (el primero comparado, como en sus herramientas).
  const formas = useContext(ContextoDeFormas);
  const comparado = formas?.foco?.find((k) => formas.ofertas[k] !== undefined);
  const estado = estadoDelFoco({ fichas, oferta: comparado ? formas?.ofertas[comparado] ?? null : null, dichos: [titulo, ...visibles.map((p) => p.texto)] });
  return (
    <div className="tb-esc-foco-cab">
      <nav ref={hilo} className="tb-esc-hilo" aria-label="Recorrido de la sala">
        <button type="button" className="tb-esc-hilo-paso" title="Volver a la escena (V)" onClick={alGuion}>
          {`Escena ${escena}`}
        </button>
        {ultimoPlegado ? (
          <span className="tb-esc-hilo-tramo">
            <ChevronRight aria-hidden="true" />
            <button type="button" className="tb-esc-hilo-paso" aria-label={plegados === 1 ? "1 vista anterior" : `${plegados} vistas anteriores`} title={ultimoPlegado.texto} onClick={alPaso ? () => alPaso(ultimoPlegado.indice) : undefined}>
              {`+${plegados}`}
            </button>
          </span>
        ) : null}
        {visibles.map((p) => (
          <span key={p.indice} className="tb-esc-hilo-tramo">
            <ChevronRight aria-hidden="true" />
            <button type="button" className="tb-esc-hilo-paso" aria-current={p.actual ? "step" : undefined} onClick={alPaso && !p.actual ? () => alPaso(p.indice) : undefined}>
              {p.texto}
            </button>
          </span>
        ))}
      </nav>
      <h2 ref={h2} key={titulo} className="tb-esc-foco-titulo" style={{ "--foco-titulo": 34 } as CSSProperties}>
        <span>{titulo}</span>
      </h2>
      {estado.length ? (
        <p className="tb-esc-foco-estado">
          {estado.map((d) => (
            <span key={d.clave} data-estado={d.clave}>
              {d.texto}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
