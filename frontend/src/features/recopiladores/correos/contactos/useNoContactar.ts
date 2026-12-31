// "No contactar" de una o varias personas, con su vuelta atrás. La marca vale en todas las campañas de correo del estudio.

import { useCallback, useState } from "react";

import { apiNoContactar, type MotivoNoContactar } from "../../../../api/mailDestinatarios";
import { avisarConDeshacer } from "../../../../components/avisoConDeshacer";
import { toast } from "../../../../components/toasterStore";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { mensajeDeError } from "../../../../components/errorPresentation";

/** La marca queda en Prosecnur; Mailchimp la recibe con la carga siguiente. */
const DETALLE_EN_MAILCHIMP = "Vuelve a cargar los contactos en Mailchimp antes del próximo envío.";

/** Lo que había antes, agrupado para reponerlo: una escritura por motivo y otra para quienes no tenían marca. */
export function repuestaDe(correos: readonly string[], previas: readonly { correo: string; motivo: MotivoNoContactar }[]): { motivo: MotivoNoContactar | null; correos: string[] }[] {
  const antes = new Map(previas.map((p) => [p.correo, p.motivo]));
  const grupos = new Map<MotivoNoContactar | null, string[]>();
  for (const correo of correos) {
    const motivo = antes.get(correo) ?? null;
    grupos.set(motivo, [...(grupos.get(motivo) ?? []), correo]);
  }
  return [...grupos].map(([motivo, suyos]) => ({ motivo, correos: suyos }));
}

export function useNoContactar(campaignId: string | null, onCambio: () => void) {
  const [guardando, setGuardando] = useState(false);
  const marcar = useCallback(async (personas: readonly string[], motivo: MotivoNoContactar | null) => {
    if (!campaignId || !personas.length) return;
    const correos = [...new Set(personas.map((c) => c.trim().toLowerCase()))];
    setGuardando(true);
    try {
      const { previas, en_mailchimp } = await apiNoContactar(campaignId, correos, motivo);
      onCambio();
      const cuantas = formatoConteoDe(correos.length, "persona");
      avisarConDeshacer(motivo ? `${cuantas} en No contactar` : `${cuantas} fuera de No contactar`, async () => {
        for (const g of repuestaDe(correos, previas)) await apiNoContactar(campaignId, g.correos, g.motivo);
        onCambio();
      }, motivo && en_mailchimp ? DETALLE_EN_MAILCHIMP : undefined);
    } catch (e) {
      toast.error("No se guardó el cambio", { detalle: mensajeDeError(e, "El motor no respondió.") });
    } finally {
      setGuardando(false);
    }
  }, [campaignId, onCambio]);
  return { guardando, marcar };
}
