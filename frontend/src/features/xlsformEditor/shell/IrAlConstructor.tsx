// Acción de los vacíos que no se llenan en su propia pestaña (Vista del cuestionario, Probar): lleva al Constructor,
// donde se agrega la primera pregunta (F17 de la auditoría, 2026-12-09).

import { ArrowRight } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";

export function IrAlConstructor({ onClick }: { onClick: () => void }) {
  return (
    <PulsoButton variant="secondary" size="md" onClick={onClick}>
      Ir al Constructor <ArrowRight size={14} aria-hidden="true" />
    </PulsoButton>
  );
}
