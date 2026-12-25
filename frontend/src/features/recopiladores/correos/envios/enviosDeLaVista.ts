// Los envíos del editor junto con lo que se leyó de la campaña. El editor manda en nombre, fecha y destinatarios (puede
// haber un cambio que todavía se está guardando); la lectura aporta el borrador de Mailchimp, la revisión y a cuántas
// personas llega. Puro.

import type { CronogramaDeEnvios } from "../../../../api/materialCorreoCronograma";
import type { MailPlatform, MailSend } from "../../../../api/materialMail";
import type { EnvioDeLaRuta, EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { fechaLocal } from "../modeloCalendarioDeEnvios";
import { aQuienVa } from "../modeloEnvios";

export function enviosDeLaVista(envios: readonly MailSend[], ruta: EstadoDeLaRuta | null): EnvioDeLaRuta[] {
  const leidos = new Map((ruta?.envios ?? []).map((s) => [s.send_id, s]));
  return envios.map((e) => {
    const propio = { send_id: e.send_id, kind: e.kind, label: e.label, date: e.date ?? "", audience: e.audience };
    const leido = leidos.get(e.send_id);
    return leido
      ? { ...leido, ...propio }
      : { ...propio, excluye: "", revision: null, borrador: null, llega_a: { personas: null, segun: "sin_lista" } };
  });
}

/** El día local de una hora ISO (AAAA-MM-DD); vacío si no se entiende. */
function diaDe(iso: string | null | undefined): string {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime()) ? "" : fechaLocal(d);
}

/**
 * El día en que salió cada envío que ya salió: el de Mailchimp y, si no se pudo leer, el del registro de la campaña.
 * Vacío si se sabe que salió pero no cuándo.
 */
export function salidasDe(ruta: EstadoDeLaRuta | null, enviados: Readonly<Record<string, string>>): Map<string, string> {
  const m = new Map<string, string>();
  for (const [id, iso] of Object.entries(enviados)) m.set(id, diaDe(iso));
  for (const s of ruta?.envios ?? []) {
    const mc = s.borrador?.mailchimp;
    if (mc?.estado === "sent" || mc?.estado === "sending") m.set(s.send_id, diaDe(mc.send_time) || m.get(s.send_id) || "");
  }
  return m;
}

/** El cronograma del estudio con los envíos de esta campaña al día: los del editor, y en su fecha real los que salieron. */
export function conEnviosDelEditor(
  cronograma: CronogramaDeEnvios,
  campaignId: string,
  envios: readonly MailSend[],
  plataforma: MailPlatform | null,
  salidas: ReadonlyMap<string, string>,
): CronogramaDeEnvios {
  return {
    ...cronograma,
    fases: cronograma.fases.map((f) => {
      if (f.campaign_id !== campaignId) return f;
      const previas = new Map(f.actividades.map((a) => [a.send_id, a]));
      return {
        ...f,
        actividades: envios.map((e) => {
          const fecha = salidas.get(e.send_id) || e.date || null;
          return {
            codigo: "", alcance: null, dias: [],
            ...previas.get(e.send_id),
            send_id: e.send_id, kind: e.kind, label: e.label, fecha, sin_fecha: !fecha, destinatarios: aQuienVa(e, plataforma),
          };
        }),
      };
    }),
  };
}
