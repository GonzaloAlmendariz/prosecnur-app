/**
 * Lo que Diseño pone en la barra del módulo (auditoría del editor, T7):
 *
 * - herramientas, a la izquierda del filete: "Biblioteca" al editar y el ancho de pantalla en la Vista previa;
 * - modo, en el extremo derecho: el interruptor "Vista previa" y la puerta a Recorridos (`puentes/PuenteARecorridos`),
 *   que reúne "Grabar escena", "Presentar" y abrir un recorrido. Grabar y presentar son acciones de Recorridos sobre la
 *   vista del tablero: ya no van sueltas en la barra de Diseño (integración sin fusión, 2026-12-17).
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PanelLeft } from "../../../../vendor/lucide-react";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import type { Filtro, Pagina } from "../modelo/tipos";
import type { VistaDeLaMiniatura } from "../recorridos/EscenaGrabada";
import { PuenteARecorridos } from "../puentes/PuenteARecorridos";
import { SelectorDeAncho } from "./SelectorDeAncho";

export function HerramientasDeDiseno({ vistaPrevia }: { vistaPrevia: boolean }) {
  const bibliotecaAbierta = useSeleccionStore((s) => s.bibliotecaAbierta);
  return (
    <>
      {vistaPrevia ? (
        <SelectorDeAncho />
      ) : (
        <PulsoButton
          variant="secondary"
          size="sm"
          className="tablero-barra-herramienta tablero-barra-biblioteca"
          aria-label="Biblioteca"
          ayuda={bibliotecaAbierta ? "Cerrar la biblioteca" : "Abrir la biblioteca"}
          aria-pressed={bibliotecaAbierta}
          onClick={() => useSeleccionStore.getState().alternarBiblioteca()}
        >
          <PanelLeft size={15} aria-hidden="true" />
          <span className="tablero-barra-rotulo">Biblioteca</span>
        </PulsoButton>
      )}
    </>
  );
}

export type ModoDeDisenoProps = {
  pagina: Pagina;
  vistaPrevia: boolean;
  onVistaPrevia: (previa: boolean) => void;
  /** El filtro de la Vista previa (vacío al editar). */
  filtro: readonly Filtro[];
  /** El bloque de `foco`, si hay uno solo elegido. */
  foco: string | null;
  /** Los bloques por los que empieza la presentación. */
  bloques: readonly string[];
  vista: VistaDeLaMiniatura;
};

export function ModoDeDiseno({ pagina, vistaPrevia, onVistaPrevia, filtro, foco, bloques, vista }: ModoDeDisenoProps) {
  return (
    <>
      <PulsoSwitch size="sm" className="tablero-barra-vista-previa" label="Vista previa" checked={vistaPrevia} onCheckedChange={onVistaPrevia} />
      <PuenteARecorridos pagina={pagina} vistaPrevia={vistaPrevia} filtro={filtro} foco={foco} bloques={bloques} vista={vista} />
    </>
  );
}
