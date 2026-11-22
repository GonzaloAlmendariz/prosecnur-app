/**
 * "Grabar paso" en la barra del módulo, en Diseño y en Vista previa (prototipo aprobado,
 * `recorridos.js`, `R.botonGrabar`; capturas `22-v14-rec-barra-diseno`,
 * `22-v14-rec-barra-vista-previa`): la vista actual pasa a ser una lámina del recorrido
 * abierto por última vez. La cifra al lado cuenta sus láminas. Un aviso lo confirma con
 * "Ver recorrido"; el aviso es el del kit, que no tapa la barra (X11).
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { toast } from "../../../../components/toasterStore";
import { conNivel } from "../../../../lib/navegacion/direccion";
import { CircleDot } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Filtro, Pagina } from "../modelo/tipos";
import { grabarPaso } from "./accionesDeRecorridos";
import { datosDeLaFuente } from "./laminasDePartida";

export type BotonGrabarPasoProps = {
  pagina: Pagina;
  /** El filtro de la Vista previa (vacío en Diseño). */
  filtro: readonly Filtro[];
  /** El bloque elegido en el lienzo, si hay uno. */
  foco: string | null;
};

/** Dirección del recorrido con la lámina grabada abierta. */
export function direccionDeLaLamina(recorrido: string, lamina: string): string {
  return `/tablero${conNivel(conNivel(conNivel("", "seccion", "recorridos"), "pestana", recorrido), "foco", lamina)}`;
}

export function BotonGrabarPaso({ pagina, filtro, foco }: BotonGrabarPasoProps) {
  const documento = useTableroStore((s) => s.documento);
  const fuente = useTableroStore((s) => s.fuente);
  const ultimo = useRecorridosStore((s) => s.ultimoRecorrido);
  const navigate = useNavigate();
  const datos = useMemo(() => datosDeLaFuente(fuente), [fuente]);
  const destino = documento ? documento.recorridos.find((r) => r.id === ultimo) ?? documento.recorridos[0] ?? null : null;
  const cuenta = destino?.pasos.length ?? 0;
  const grabar = () => {
    const r = grabarPaso(pagina, filtro, foco, datos);
    if (!r) return;
    useRecorridosStore.getState().recordarLamina(r.recorrido, r.lamina);
    toast.exito(`Lámina ${r.numero} grabada en ${r.nombre}`, {
      accion: { label: "Ver recorrido", onSelect: () => navigate(direccionDeLaLamina(r.recorrido, r.lamina)) },
    });
  };
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="tablero-barra-herramienta tablero-barra-grabar"
      aria-label="Grabar paso"
      ayuda={destino ? `Agregar esta vista como lámina de ${destino.nombre}` : "Agregar esta vista como lámina de un recorrido nuevo"}
      onClick={grabar}
    >
      <CircleDot size={15} aria-hidden="true" />
      <span className="tablero-barra-rotulo">Grabar paso</span>
      {cuenta ? (
        <small className="tablero-barra-grabar-cuenta" aria-label={`${cuenta} ${cuenta === 1 ? "lámina" : "láminas"}`}>
          {cuenta}
        </small>
      ) : null}
    </PulsoButton>
  );
}
