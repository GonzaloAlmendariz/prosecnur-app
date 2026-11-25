/**
 * Lo que Diseño pone en la barra del módulo (auditoría del editor, T7):
 *
 * - herramientas, a la izquierda del filete: "Biblioteca" al editar y el ancho de pantalla en la Vista previa, y
 *   "Grabar escena" en las dos;
 * - modo, en el extremo derecho: el interruptor "Vista previa" y "Presentar". En Recorridos ese extremo es el control
 *   "Armar, Leer, Presentar", así que "Presentar" no cambia de sitio al pasar de una sección a otra.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PanelLeft } from "../../../../vendor/lucide-react";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import type { Filtro, Pagina } from "../modelo/tipos";
import { BotonGrabarPaso } from "../recorridos/BotonGrabarPaso";
import { BotonPresentar } from "../recorridos/BotonPresentar";
import type { VistaDeLaMiniatura } from "../recorridos/EscenaGrabada";
import { SelectorDeAncho } from "./SelectorDeAncho";

export type HerramientasDeDisenoProps = {
  pagina: Pagina;
  vistaPrevia: boolean;
  /** El filtro de la Vista previa (vacío al editar). */
  filtro: readonly Filtro[];
  /** El bloque de `foco`, si hay uno solo elegido. */
  foco: string | null;
  vista: VistaDeLaMiniatura;
};

export function HerramientasDeDiseno({ pagina, vistaPrevia, filtro, foco, vista }: HerramientasDeDisenoProps) {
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
      <BotonGrabarPaso pagina={pagina} filtro={filtro} foco={foco} vista={vista} />
    </>
  );
}

export function ModoDeDiseno({ vistaPrevia, onVistaPrevia, bloques }: { vistaPrevia: boolean; onVistaPrevia: (previa: boolean) => void; bloques: readonly string[] }) {
  return (
    <>
      <PulsoSwitch size="sm" className="tablero-barra-vista-previa" label="Vista previa" checked={vistaPrevia} onCheckedChange={onVistaPrevia} />
      <BotonPresentar bloques={bloques} />
    </>
  );
}
