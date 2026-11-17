// Barrido › Plantilla: la base de barrido llena con la selección de Cálculo de muestra
// (collection_barrido_base.R). Junto a la plantilla vacía, la acción dice cuántos casos salen y cómo se
// reparten; sin selección, el botón queda deshabilitado con la causa que manda el backend.

import { useEffect, useState } from "react";

import { apiMaterialTelefonicaBaseBarridoResumen, type ResumenBaseDeBarrido } from "../../../api/materialTelefonica";
import { errorLegible } from "../../../components/entregables/generacionModelo";
import { PulsoButton } from "../../../components/PulsoButton";
import { FileSpreadsheet } from "../../../vendor/lucide-react";

const fmt = (n: number) => n.toLocaleString("es-PE");
const plural = (n: number, uno: string, varios: string) => `${fmt(n)} ${n === 1 ? uno : varios}`;

/** "1,401 casos: 1,001 de muestra repartidos entre 10 responsables y 400 de respaldo sin asignar". */
export function textoBaseDeBarrido(r: Extract<ResumenBaseDeBarrido, { disponible: true }>): string {
  const reparto = r.responsables === 0 ? " sin responsable"
    : r.responsables === 1 ? " asignados a 1 responsable"
    : ` repartidos entre ${fmt(r.responsables)} responsables`;
  const respaldo = r.respaldo > 0 ? ` y ${fmt(r.respaldo)} de respaldo sin asignar` : "";
  const fuera = r.respaldoFuera > 0 ? `. La campaña no usa reemplazo: ${fmt(r.respaldoFuera)} de respaldo quedan fuera` : "";
  return `${plural(r.casos, "caso", "casos")}: ${fmt(r.muestra)} de muestra${reparto}${respaldo}${fuera}`;
}

/** El resumen se relee cuando cambia la campaña o su configuración (responsables, reemplazo). */
export function useResumenBaseDeBarrido(campaignId: string, revision: number): ResumenBaseDeBarrido | null {
  const [resumen, setResumen] = useState<ResumenBaseDeBarrido | null>(null);
  useEffect(() => {
    let vivo = true;
    setResumen(null);
    apiMaterialTelefonicaBaseBarridoResumen(campaignId)
      .then((r) => { if (vivo) setResumen(r); })
      .catch((e: unknown) => {
        if (vivo) { const { causa, codigo } = errorLegible(e); setResumen({ disponible: false, motivo: causa, codigo }); }
      });
    return () => { vivo = false; };
  }, [campaignId, revision]);
  return resumen;
}

type Props = {
  resumen: ResumenBaseDeBarrido | null;
  enCurso: boolean;
  onGenerar: () => void;
};

export function AccionBaseDeBarrido({ resumen, enCurso, onGenerar }: Props) {
  const listo = resumen?.disponible === true;
  return (
    <span className="rec-tel-base">
      <PulsoButton variant="secondary" size="sm" disabled={!listo || enCurso} onClick={onGenerar}>
        <FileSpreadsheet size={14} aria-hidden /> Base de barrido con la selección
      </PulsoButton>
      {resumen ? (
        <small className="rec-tel-base-conteo" data-estado={resumen.disponible ? "lista" : "bloqueada"}>
          {resumen.disponible ? textoBaseDeBarrido(resumen) : resumen.motivo}
        </small>
      ) : null}
    </span>
  );
}
