/**
 * Un tipo en el panel "Tipo de gráfico" (prototipo aprobado, `galeria.js`, `teselas`): su miniatura, su nombre y lo
 * que conviene saber antes de elegirlo. La tarjeta entera es el control: una opción de un grupo de opciones
 * (`role="radio"`), con el foco en una sola a la vez.
 *
 * - Recomendado: el primero que sirve para la pregunta.
 * - Incompleto: pide más preguntas; la tarjeta abre el paso para elegirlas.
 * - No disponible: no se puede elegir y dice por qué en una frase, a la vista.
 */

import { useId, type ReactNode } from "react";
import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { Plus } from "../../../../../vendor/lucide-react";
import { textoDeCrecimiento } from "./limitesDelTipo";
import { claveDeOpcion, descripcionDeOpcion, textoDeLoQueFalta, type OpcionDeTipo } from "./modeloGaleria";

export type TarjetaDeTipoProps = {
  opcion: OpcionDeTipo;
  miniatura: ReactNode;
  /** Es la que recibe el foco al entrar al grupo con Tab. */
  conFoco: boolean;
  alElegir: (o: OpcionDeTipo) => void;
};

export function TarjetaDeTipo({ opcion: o, miniatura, conFoco, alElegir }: TarjetaDeTipoProps) {
  const idDetalle = useId();
  const detalle = descripcionDeOpcion(o);
  // No disponible: no es un control. Su nombre y su causa son texto que se lee.
  if (o.estado === "apagada") {
    return (
      <div className="tablero-gal-tipo is-apagada" role="listitem" data-tipo={claveDeOpcion(o)} data-estado="apagada" data-qa-geometry-member>
        {miniatura}
        <span className="tablero-gal-tipo-pie">
          <span className="tablero-gal-tipo-nombre">{o.nombre}</span>
          {o.causa ? <span className="tablero-gal-tipo-causa">{o.causa}</span> : null}
        </span>
      </div>
    );
  }
  const crece = o.crece ? textoDeCrecimiento(o.crece) : null;
  return (
    <TarjetaAccionable as="div" seleccionada={o.estado === "elegida"} className="tablero-gal-tipo" data-tipo={claveDeOpcion(o)} data-estado={o.estado} data-qa-geometry-member>
      {miniatura}
      <span className="tablero-gal-tipo-pie">
        <AccionPrincipal
          className="tablero-accion tablero-gal-tipo-nombre"
          role="radio"
          aria-checked={o.estado === "elegida"}
          aria-describedby={detalle ? idDetalle : undefined}
          tabIndex={conFoco ? 0 : -1}
          data-gal-tipo={claveDeOpcion(o)}
          onClick={() => alElegir(o)}
        >
          {o.nombre}
        </AccionPrincipal>
        {o.recomendado ? (
          <span className="tablero-gal-recomendado" aria-hidden="true">
            Recomendado
          </span>
        ) : null}
        {o.estado === "incompleta" && o.faltan ? (
          <span className="tablero-gal-tipo-falta" aria-hidden="true">
            <Plus size={11} aria-hidden="true" />
            {textoDeLoQueFalta(o.faltan)}
          </span>
        ) : null}
        {crece ? (
          <span className="tablero-gal-tipo-nota" title={o.nota ?? undefined} aria-hidden="true">
            {crece}
          </span>
        ) : o.nota ? (
          <span className="tablero-gal-tipo-nota" aria-hidden="true">
            {o.nota}
          </span>
        ) : o.recomendado && o.porQue ? (
          <span className="tablero-gal-tipo-nota" aria-hidden="true">
            {o.porQue}
          </span>
        ) : null}
      </span>
      {detalle ? (
        <span id={idDetalle} className="pulso-sr-only">
          {detalle}
        </span>
      ) : null}
    </TarjetaAccionable>
  );
}
