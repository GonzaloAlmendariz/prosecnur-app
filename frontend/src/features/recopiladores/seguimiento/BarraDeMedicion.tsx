// La barra de la medición de envíos, con el informe en PDF (flujo por serie,
// pruebas de horario por recordatorio y prueba de canal) a la derecha. La
// ofrecen las tres pestañas que miden, en el mismo lugar; el informe sale por el
// kit de entregables, como el de horarios.

import type { ReactNode } from "react";

import { apiInformeDeMedicion } from "../../../api/mailMedicion";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { PulsoButton } from "../../../components/PulsoButton";
import { FileText, Loader2 } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";

export function BarraDeMedicion({ children, informe = true }: { children?: ReactNode; informe?: boolean }) {
  const gen = useGeneracion({ titulo: "Informe de pruebas", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "el" });
  const generando = gen.estado.fase === "en_curso";
  return (
    <div className="rec-med-barra-bloque">
      <div className="rec-med-barra" role="toolbar" aria-label="Acciones de la medición">
        <span className="rec-seg-acciones">{children}</span>
        <PulsoButton
          variant="secondary"
          size="sm"
          className="rec-med-informe"
          disabled={generando || !informe}
          title={informe ? undefined : "Lee primero los envíos de Mailchimp."}
          onClick={() => { void gen.ejecutar(() => apiInformeDeMedicion()); }}
        >
          {generando ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <FileText size={14} aria-hidden />} Informe de pruebas (PDF)
        </PulsoButton>
      </div>
      <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
    </div>
  );
}
