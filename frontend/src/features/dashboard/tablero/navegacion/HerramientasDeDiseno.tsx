/**
 * Lo que Diseño pone en la barra del módulo (auditoría del editor, T7):
 *
 * - herramientas, a la izquierda del filete: "Biblioteca" al editar y el ancho de pantalla en la Vista previa;
 * - modo, en el extremo derecho: el interruptor "Vista previa". El Dashboard y los recorridos son dos entregables que
 *   no se llevan uno al otro (decisión de Gonzalo, 2026-12-18): la barra no ofrece grabar escenas, presentar ni abrir
 *   un recorrido.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PanelLeft } from "../../../../vendor/lucide-react";
import { useSeleccionStore } from "../estado/useSeleccionStore";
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
  vistaPrevia: boolean;
  onVistaPrevia: (previa: boolean) => void;
};

export function ModoDeDiseno({ vistaPrevia, onVistaPrevia }: ModoDeDisenoProps) {
  return <PulsoSwitch size="sm" className="tablero-barra-vista-previa" label="Vista previa" checked={vistaPrevia} onCheckedChange={onVistaPrevia} />;
}
