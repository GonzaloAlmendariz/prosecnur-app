// El estado de la vista previa para la lámina abierta (previaLaminas.ts): si se ve como saldrá, qué lámina se manda a
// dibujar (con los textos congelados) y si hay texto escrito sin confirmar. Al cambiar de lámina apaga la vista previa
// de una sola; al escribir con la vista previa encendida, congela los textos que tenía el dibujo.

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Slide } from "../../../api/graficos";
import { useLaminasUi } from "./laminasStore";
import { laminaParaDibujo, previaActiva, soloCambianTextos, textosAlDia, textosDe } from "./previaLaminas";

export type PreviaDeLamina = {
  /** La lámina abierta se ve como saldrá en el PowerPoint. */
  verComoQueda: boolean;
  /** "Todas" encendido: el dibujo sigue al recorrer el informe. */
  todas: boolean;
  /** La lámina que se manda al motor: la del plan, con los textos de antes mientras no se confirmen. */
  slideDibujo: Slide | null;
  /** Hay texto escrito que el dibujo todavía no muestra. */
  textoPendiente: boolean;
  alternarLamina: () => void;
  alternarTodas: () => void;
  confirmarTexto: () => void;
};

export function usePreviaLaminas(slide: Slide | null): PreviaDeLamina {
  const previa = useLaminasUi((s) => s.previa);
  const congelados = useLaminasUi((s) => s.textosCongelados);
  const id = slide?.id ?? null;
  const verComoQueda = previaActiva(previa, id);

  useEffect(() => { useLaminasUi.getState().alCambiarDeLamina(id); }, [id]);

  // Con la vista previa encendida, la primera tecla en un texto congela los textos que tenía el dibujo.
  const anterior = useRef<Slide | null>(null);
  useEffect(() => {
    const antes = anterior.current;
    anterior.current = slide;
    if (!slide || !antes || !verComoQueda) return;
    if (soloCambianTextos(antes, slide)) useLaminasUi.getState().congelarTextos(slide.id, textosDe(antes));
  }, [slide, verComoQueda]);

  const congelado = id ? congelados[id] : undefined;
  const slideDibujo = useMemo(() => (slide && congelado ? laminaParaDibujo(slide, { [slide.id]: congelado }) : slide), [slide, congelado]);
  const textoPendiente = !!slide && verComoQueda && !textosAlDia(slide, congelado);

  // Deshacer hasta el texto del dibujo no deja nada que confirmar: se suelta el congelado.
  useEffect(() => {
    if (slide && congelado && textosAlDia(slide, congelado)) useLaminasUi.getState().confirmarTextos(slide.id);
  }, [slide, congelado]);

  const alternarLamina = useCallback(() => { if (id) useLaminasUi.getState().alternarPreviaLamina(id); }, [id]);
  const alternarTodas = useCallback(() => useLaminasUi.getState().alternarPreviaTodas(id), [id]);
  const confirmarTexto = useCallback(() => { if (id) useLaminasUi.getState().confirmarTextos(id); }, [id]);

  return { verComoQueda, todas: previa.todas, slideDibujo, textoPendiente, alternarLamina, alternarTodas, confirmarTexto };
}
