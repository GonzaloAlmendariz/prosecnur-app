// R27 (auditoría con cuatro bases, 2026-12-09): "Reemplazar las N láminas" borra el informe actual. Es la acción
// destructiva de Plantillas: va con el contorno de peligro del kit y pide confirmación con el diálogo común del kit (`pedirConfirmacion`, B13); la principal
// sigue siendo "Crear informe aparte". El toast que sigue al reemplazo lo deja deshacer (deshacerReemplazo.ts).

import { pedirConfirmacion } from "../../../components/ConfirmarAccion";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Loader2, RefreshCw } from "../../../vendor/lucide-react";

/** El rótulo del botón y del diálogo: "Reemplazar las 67 láminas", "Reemplazar 1 lámina". */
export function rotuloReemplazo(laminas: number): string {
  return laminas === 1 ? "Reemplazar 1 lámina" : `Reemplazar las ${formatoConteo(laminas)} láminas`;
}

/** Qué pasa al confirmar, con la plantilla elegida. */
export function textoConfirmarReemplazo(laminas: number, plantilla: string): string {
  const cuantas = laminas === 1 ? "La lámina del informe actual se borra" : `Las ${formatoConteo(laminas)} láminas del informe actual se borran`;
  return `${cuantas} y el informe se arma de nuevo con ${plantilla}. Justo después se puede deshacer desde el aviso.`;
}

export function BotonReemplazar({ laminas, plantilla, creando, disabled, title, onConfirmar }: {
  laminas: number;
  plantilla: string;
  creando: boolean;
  disabled: boolean;
  title?: string;
  onConfirmar: () => Promise<void>;
}) {
  const rotulo = rotuloReemplazo(laminas);
  const pedir = async () => {
    const confirmada = await pedirConfirmacion({
      titulo: rotulo,
      causa: textoConfirmarReemplazo(laminas, plantilla),
      accion: "Reemplazar",
      icono: "reemplazar",
      className: "plantillas-confirmar-reemplazo",
    });
    if (confirmada) await onConfirmar();
  };
  return (
    <PulsoButton variant="danger" onClick={() => { void pedir(); }} disabled={disabled || creando} title={title}
      data-testid="plantillas-reemplazar">
      {creando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
      {creando ? "Reemplazando" : rotulo}
    </PulsoButton>
  );
}
