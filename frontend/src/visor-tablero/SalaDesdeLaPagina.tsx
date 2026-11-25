/**
 * La sala del tablero publicado abierta desde un bloque de la página ("Foco" o "Presentar desde aquí"): la misma
 * presentación del recorrido (`Presentacion` con la sala del paquete), sobre la página, con el bloque que vuela de su
 * rectángulo a la lámina y regresa al terminar. "Explorar el tablero" vuelve a la página y conserva lo hecho en la sala;
 * "Terminar" lo olvida. La dirección del visor no cambia: la página sigue siendo la vista.
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { createPortal } from "react-dom";
import type { BasesDeLaVista } from "../features/dashboard/tablero/modelo/contratoVista";
import type { Recorrido } from "../features/dashboard/tablero/modelo/tipos";
import type { OrigenDeEscenas } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { Presentacion } from "../features/dashboard/tablero/vista/Presentacion";
import type { PaginaBajoLaSala } from "../features/dashboard/tablero/vista/salaDesdeLaPagina";
import type { LectorDeArchivos, PaqueteAbierto } from "./origenPaquete";
import { useFuentesDelRecorrido } from "./useFuentesDelRecorrido";
import type { RecuerdoDeLaSala } from "./vivoDelPaquete";

export type SalaDesdeLaPaginaProps = {
  paquete: PaqueteAbierto;
  origen: OrigenDeEscenas;
  leer: LectorDeArchivos;
  bases: BasesDeLaVista;
  recorrido: Recorrido;
  indice: number;
  movimientoReducido: boolean;
  casos?: number | null;
  pagina: PaginaBajoLaSala;
  recuerdo: RecuerdoDeLaSala;
  /** La escena a la vista, para volver a ella después de explorar. */
  alCambiar: (indice: number) => void;
  alExplorar: (indice: number) => void;
  alTerminar: () => void;
};

export function SalaDesdeLaPagina(p: SalaDesdeLaPaginaProps) {
  const { fuenteDeLaSala } = useFuentesDelRecorrido({ paquete: p.paquete, origen: p.origen, leer: p.leer, bases: p.bases, recorrido: p.recorrido, movimientoReducido: p.movimientoReducido, casos: p.casos, recuerdo: p.recuerdo });
  return createPortal(
    <Presentacion
      recorrido={p.recorrido}
      desde={p.indice}
      movimientoReducido={p.movimientoReducido}
      escenas={fuenteDeLaSala}
      pagina={p.pagina}
      alCambiar={p.alCambiar}
      alExplorar={p.alExplorar}
      alSalir={() => {
        p.recuerdo.olvidar();
        p.alTerminar();
      }}
    />,
    document.body,
  );
}
