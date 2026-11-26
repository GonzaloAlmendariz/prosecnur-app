/**
 * "Grabar escena" en la barra del módulo, en Diseño y en Vista previa (diseño de recorridos por escenas, "Cómo se
 * arma"; prototipo aprobado, `recorridos.js`, `R.botonGrabar`): con uno o varios bloques elegidos y el filtro
 * puesto, la vista actual pasa a ser una escena al final del recorrido abierto por última vez, en la composición
 * de partida de su número de bloques. La cifra al lado cuenta sus escenas. Lo confirma la tarjeta `EscenaGrabada`,
 * bajo el botón: la miniatura de la escena, el recorrido de destino (se puede cambiar), "Deshacer" y "Ver recorrido"
 * (K4 de la auditoría del editor). La selección del lienzo se conserva y una copia de cada bloque grabado viaja del
 * lienzo a la miniatura de la tarjeta (`editor/guion/viajeAlGuion.ts`, K8).
 *
 * En Diseño los bloques elegidos son la selección del lienzo (uno o varios); en Vista previa, el que llega en `foco`.
 */

import { useMemo, useRef } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { CircleDot } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Filtro, Pagina } from "../modelo/tipos";
import { useAlcanceTablero } from "../navegacion/useAlcanceTablero";
import { descartarOrigenes, tomarOrigenes } from "../editor/guion/viajeAlGuion";
import { destinoDeLaEscena } from "./accionesDeEscenas";
import { EscenaGrabada, type VistaDeLaMiniatura } from "./EscenaGrabada";
import { datosDeLaFuente } from "./laminasDePartida";
import { grabarYMostrar } from "./useEscenaGrabada";

export type BotonGrabarPasoProps = {
  pagina: Pagina;
  /** El filtro de la Vista previa (vacío en Diseño). */
  filtro: readonly Filtro[];
  /** El bloque elegido en el lienzo, si hay uno solo. */
  foco: string | null;
  /** Para dibujar la miniatura de la escena grabada con sus cifras. */
  vista: VistaDeLaMiniatura;
};

/** Los bloques que se graban: en Diseño la selección del lienzo que está en la página; en Vista previa, `foco`. */
export function idsQueSeGraban(pagina: Pagina, foco: string | null, seleccion: readonly string[], vistaPrevia: boolean): string[] {
  const enPagina = (id: string) => pagina.bloques.some((b) => b.id === id);
  if (vistaPrevia) return foco && enPagina(foco) ? [foco] : [];
  const elegidos = seleccion.filter(enPagina);
  return elegidos.length ? elegidos : foco && enPagina(foco) ? [foco] : [];
}

export function BotonGrabarPaso({ pagina, filtro, foco, vista }: BotonGrabarPasoProps) {
  const documento = useTableroStore((s) => s.documento);
  const fuente = useTableroStore((s) => s.fuente);
  const ultimo = useRecorridosStore((s) => s.ultimoRecorrido);
  const seleccion = useSeleccionStore((s) => s.ids);
  const { vistaPrevia } = useAlcanceTablero();
  const boton = useRef<HTMLButtonElement | null>(null);
  const datos = useMemo(() => datosDeLaFuente(fuente), [fuente]);
  const destino = documento ? destinoDeLaEscena(documento, null, ultimo) : null;
  const cuenta = destino?.pasos.length ?? 0;
  const ids = idsQueSeGraban(pagina, foco, seleccion, vistaPrevia);
  const que = ids.length > 1 ? `estos ${ids.length} bloques` : "esta vista";
  return (
    <>
    <PulsoButton
      ref={boton}
      variant="secondary"
      size="sm"
      className="tablero-barra-herramienta tablero-barra-grabar"
      aria-label="Grabar escena"
      ayuda={destino ? `Agregar ${que} como escena de ${destino.nombre}` : `Agregar ${que} como escena de un recorrido nuevo`}
      onClick={() => {
        // La copia se toma antes de grabar: después el lienzo puede volver a dibujarse.
        tomarOrigenes(ids);
        if (!grabarYMostrar(pagina, filtro, ids, datos)) descartarOrigenes();
      }}
    >
      <CircleDot size={15} aria-hidden="true" />
      <span className="tablero-barra-rotulo">Grabar escena</span>
      {cuenta ? (
        <small className="tablero-barra-grabar-cuenta" aria-label={`${cuenta} ${cuenta === 1 ? "escena" : "escenas"}`}>
          {cuenta}
        </small>
      ) : null}
    </PulsoButton>
    <EscenaGrabada ancla={boton} vista={vista} />
    </>
  );
}
