/**
 * Una paleta que se puede aplicar (biblioteca, generador, imagen): su nombre, la marca de apta para daltonismo si la
 * cumple con estos colores, y la franja con los colores que tomaría la lista abierta. La tarjeta entera aplica.
 */

import type { CSSProperties } from "react";
import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { Eye } from "../../../../../vendor/lucide-react";
import { propiedadesDePaleta } from "./colorimetria";

export type TarjetaDePaletaProps = {
  nombre: string;
  uso?: string;
  /** Los colores que tomaría la lista abierta, en hex. */
  colores: readonly string[];
  /** Los mismos, como se pintan en la vista elegida. */
  pinturas: readonly string[];
  ordenada: boolean;
  alAplicar: () => void;
  /** La paleta que la lista ya tiene. */
  seleccionada?: boolean;
};

export function TarjetaDePaleta({ nombre, uso, colores, pinturas, ordenada, alAplicar, seleccionada }: TarjetaDePaletaProps) {
  const apta = colores.length > 1 && propiedadesDePaleta(colores, ordenada).aptaParaDaltonismo;
  return (
    <TarjetaAccionable as="li" className="tablero-colores-paleta" seleccionada={seleccionada}>
      <span className="tablero-colores-paleta-nombre">
        <AccionPrincipal className="tablero-accion" onClick={alAplicar} aria-label={`Aplicar la paleta ${nombre}`} aria-pressed={seleccionada === undefined ? undefined : seleccionada}>
          <strong>{nombre}</strong>
        </AccionPrincipal>
        {apta ? (
          <span className="tablero-colores-marca" role="img" aria-label="Apta para daltonismo" title="Apta para daltonismo">
            <Eye size={12} aria-hidden="true" />
          </span>
        ) : null}
      </span>
      {uso ? <small>{uso}</small> : null}
      <span className="tablero-colores-franja is-grande" aria-hidden="true">
        {pinturas.map((p, i) => <i key={`${p}-${i}`} style={{ "--tb-color": p } as CSSProperties} />)}
      </span>
    </TarjetaAccionable>
  );
}
