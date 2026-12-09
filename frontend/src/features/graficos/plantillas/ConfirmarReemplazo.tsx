// R27 (auditoría con cuatro bases, 2026-12-09): "Reemplazar las N láminas" borra el informe actual. Es la acción
// destructiva de Plantillas: va con el contorno de peligro del kit y pide confirmación en un diálogo; la principal
// sigue siendo "Crear informe aparte". El toast que sigue al reemplazo lo deja deshacer (deshacerReemplazo.ts).

import { useState } from "react";
import { Dialog } from "../../../components/Dialog";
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
  const [abierto, setAbierto] = useState(false);
  const rotulo = rotuloReemplazo(laminas);
  return (
    <>
      <PulsoButton variant="danger" onClick={() => setAbierto(true)} disabled={disabled} title={title}
        data-testid="plantillas-reemplazar">
        {creando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
        {rotulo}
      </PulsoButton>
      <Dialog
        open={abierto}
        onOpenChange={(v) => { if (!v && !creando) setAbierto(false); }}
        size="sm"
        tono="peligro"
        icon={<RefreshCw size={16} />}
        title={rotulo}
        dismissible={!creando}
        closeOnOutside={false}
        footer={(
          <>
            <PulsoButton variant="ghost" size="sm" disabled={creando} onClick={() => setAbierto(false)}>Cancelar</PulsoButton>
            <PulsoButton variant="danger" confirm size="sm" disabled={creando} data-testid="plantillas-reemplazar-confirmar"
              onClick={() => { void onConfirmar().finally(() => setAbierto(false)); }}>
              {creando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
              {creando ? "Reemplazando" : "Reemplazar"}
            </PulsoButton>
          </>
        )}
      >
        <p>{textoConfirmarReemplazo(laminas, plantilla)}</p>
      </Dialog>
    </>
  );
}
