// H4, revisado en G4 (segunda pasada de Procesamiento, hallazgo 17): las secciones de la pestaña "Lámina" del inspector
// van a la vista, sin plegarse: un título en castellano normal (h4), sin botón ni chevron. Conserva
// `data-seccion-tarjeta`, a la que salta el índice (IndicePlegables), y el grupo de geometría de su cuerpo. El nombre del
// componente se mantiene porque lo importan CierreHallazgos y AjustesResumenDiferencias.

import { useId, type ReactNode } from "react";
import type { SeccionLamina } from "./seccionesLamina";

type Props = { seccion: SeccionLamina; titulo: string; children: ReactNode };

export function SeccionLaminaPlegable({ seccion, titulo, children }: Props) {
  const id = useId();
  return (
    <section className="pulso-f6-grupo is-abierta is-fija" data-seccion-tarjeta={seccion} aria-labelledby={`${id}-titulo`}>
      <h4 className="pulso-f6-grupo-titulo pulso-f6-grupo-titulo-fijo" id={`${id}-titulo`}>{titulo}</h4>
      <div className="pulso-f6-grupo-cuerpo" data-qa-geometry-group="graficos/f6-grupo-cuerpo" data-qa-geometry-contract="intrinsic">
        {children}
      </div>
    </section>
  );
}
