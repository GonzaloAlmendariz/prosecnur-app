/**
 * "Grabar escena" en la barra del módulo, en Diseño y en Vista previa (diseño de recorridos por escenas, "Cómo se
 * arma"; prototipo aprobado, `recorridos.js`, `R.botonGrabar`): con uno o varios bloques elegidos y el filtro
 * puesto, la vista actual pasa a ser una escena al final del recorrido abierto por última vez, en la composición
 * de partida de su número de bloques. La cifra al lado cuenta sus escenas. Un aviso lo confirma con "Ver
 * recorrido"; el aviso es el del kit, que no tapa la barra (X11).
 *
 * En Diseño los bloques elegidos son la selección del lienzo (uno o varios); en Vista previa, el que llega en `foco`.
 */

import { DURACION_CON_ACCION } from "../estado/avisos";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { toast } from "../../../../components/toasterStore";
import { conNivel } from "../../../../lib/navegacion/direccion";
import { CircleDot } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Filtro, Pagina } from "../modelo/tipos";
import { useAlcanceTablero } from "../navegacion/useAlcanceTablero";
import { grabarEscena } from "./accionesDeEscenas";
import { datosDeLaFuente } from "./laminasDePartida";

export type BotonGrabarPasoProps = {
  pagina: Pagina;
  /** El filtro de la Vista previa (vacío en Diseño). */
  filtro: readonly Filtro[];
  /** El bloque elegido en el lienzo, si hay uno solo. */
  foco: string | null;
};

/** Dirección del recorrido con la escena grabada abierta. */
export function direccionDeLaLamina(recorrido: string, escena: string): string {
  return `/tablero${conNivel(conNivel(conNivel("", "seccion", "recorridos"), "pestana", recorrido), "foco", escena)}`;
}

/** Los bloques que se graban: en Diseño la selección del lienzo que está en la página; en Vista previa, `foco`. */
export function idsQueSeGraban(pagina: Pagina, foco: string | null, seleccion: readonly string[], vistaPrevia: boolean): string[] {
  const enPagina = (id: string) => pagina.bloques.some((b) => b.id === id);
  if (vistaPrevia) return foco && enPagina(foco) ? [foco] : [];
  const elegidos = seleccion.filter(enPagina);
  return elegidos.length ? elegidos : foco && enPagina(foco) ? [foco] : [];
}

export function BotonGrabarPaso({ pagina, filtro, foco }: BotonGrabarPasoProps) {
  const documento = useTableroStore((s) => s.documento);
  const fuente = useTableroStore((s) => s.fuente);
  const ultimo = useRecorridosStore((s) => s.ultimoRecorrido);
  const seleccion = useSeleccionStore((s) => s.ids);
  const { vistaPrevia } = useAlcanceTablero();
  const navigate = useNavigate();
  const datos = useMemo(() => datosDeLaFuente(fuente), [fuente]);
  const destino = documento ? documento.recorridos.find((r) => r.id === ultimo) ?? documento.recorridos[0] ?? null : null;
  const cuenta = destino?.pasos.length ?? 0;
  const ids = idsQueSeGraban(pagina, foco, seleccion, vistaPrevia);
  const grabar = () => {
    const r = grabarEscena(pagina, filtro, ids, datos);
    if (!r) return;
    useRecorridosStore.getState().recordarLamina(r.recorrido, r.escena);
    toast.exito(`Escena ${r.numero} grabada en ${r.nombre}`, {
      accion: { label: "Ver recorrido", onSelect: () => navigate(direccionDeLaLamina(r.recorrido, r.escena)) },
      duracion: DURACION_CON_ACCION,
    });
  };
  const que = ids.length > 1 ? `estos ${ids.length} bloques` : "esta vista";
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="tablero-barra-herramienta tablero-barra-grabar"
      aria-label="Grabar escena"
      ayuda={destino ? `Agregar ${que} como escena de ${destino.nombre}` : `Agregar ${que} como escena de un recorrido nuevo`}
      onClick={grabar}
    >
      <CircleDot size={15} aria-hidden="true" />
      <span className="tablero-barra-rotulo">Grabar escena</span>
      {cuenta ? (
        <small className="tablero-barra-grabar-cuenta" aria-label={`${cuenta} ${cuenta === 1 ? "escena" : "escenas"}`}>
          {cuenta}
        </small>
      ) : null}
    </PulsoButton>
  );
}
