import { Send } from "lucide-react";

import { Panel } from "../../../components/Panel";
import type { EstadoMesa } from "./bandaDisenoModelo";
import { encabezadoDeSeccion, MODO_ETIQUETA, type ModoMesa } from "./secciones";
import { SiguienteCondicion } from "./SiguienteCondicion";
import "./mesa.css";
import "./mesaFranja.css";

/**
 * Barra "Siguiente" de la mesa, aparte de la banda (3.6, como en la maqueta):
 * el estado de la mesa y la siguiente condición, con un enlace a la pestaña
 * donde se resuelve. La sección se nombra con un H2 para lectores de pantalla
 * (es la región que nombra cada sección); a la vista ya la dicen la barra del
 * módulo y la cabecera de la pestaña.
 *
 * Sin acción global (E15 · P4, patrones 9–10 de aulas): la barra no calcula ni
 * sortea; a lo sumo enlaza con la pestaña donde eso se hace.
 */
export function EncabezadoSeccion({
  modo,
  seccion,
  pestana = null,
  estado,
  sinTituloOculto = false,
}: {
  modo: ModoMesa;
  seccion: string;
  /** La pestaña activa ya resuelta: la siguiente condición no enlaza consigo misma. */
  pestana?: string | null;
  estado?: EstadoMesa;
  /**
   * La sección ya se nombra con una cabecera visible (Barridos por grupo, D12):
   * no se pinta el H2 oculto, para que no haya dos encabezados con el mismo nombre.
   */
  sinTituloOculto?: boolean;
}) {
  const { titulo, linea } = encabezadoDeSeccion(modo, seccion);
  const encabezado = (
    <header
      className="cmg-encabezado cmg-barra-siguiente"
      aria-labelledby={sinTituloOculto ? undefined : "cmg-seccion-titulo"}
      data-status={estado?.clave}
      data-vacia={estado ? undefined : "true"}
    >
      {!sinTituloOculto && (
        <>
          <span className="pulso-sr-only">{MODO_ETIQUETA[modo]}</span>
          <h2 id="cmg-seccion-titulo" className="pulso-sr-only" title={linea}>{titulo}</h2>
        </>
      )}
      {estado && (
        <>
          <span className="cmg-barra-icono" aria-hidden="true"><Send size={14} /></span>
          <SiguienteCondicion modo={modo} estado={estado} seccion={seccion} pestana={pestana} />
        </>
      )}
    </header>
  );
  // Sin estado no hay barra: sólo el H2 que nombra la sección.
  if (!estado) return encabezado;
  return <Panel noPadding className="cmg-barra-marco">{encabezado}</Panel>;
}
