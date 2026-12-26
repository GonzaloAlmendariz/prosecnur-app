/**
 * Control › Correo: rendimiento de cada envío de la campaña de un público (la invitación y cada recordatorio).
 * Puro y con test.
 *
 * - Un envío del plan de Material de campo es una fila aunque Mailchimp lo tenga en dos campañas (grupos A y B de
 *   la prueba de horarios): sus cifras se suman, y una cifra que falta en alguna mitad queda `null`.
 * - Cada paso (abrieron, clic, respondieron) se lee sobre los que recibieron ESE envío.
 * - El aporte de un envío son sus respuestas atribuidas sobre la base alcanzable del público, la misma base de la
 *   tasa del público; la barra de aportes suma hasta las efectivas del público y el resto es "sin respuesta".
 */

import type { MonitoreoMailchimpPublico } from "../../../../../../api/monitoreoMailchimp";
import { posicionesDeTramos, rotuloDelEnvio, type TramoDeEnvio } from "../../avanceCorreoEmbudoModelo";

export type FilaDeEnvio = {
  clave: string;
  posicion: number;
  rotulo: string;
  fecha: string;
  /** Grupos de la prueba de horarios que forman el envío ("A", "B"); vacío si salió entero. */
  grupos: string[];
  recibieron: number | null;
  /** Sin las aperturas automáticas de Apple cuando Mailchimp las separa. */
  abrieron: number | null;
  aperturasConApple: boolean;
  clic: number | null;
  respondieron: number | null;
  rebotes: number | null;
  bajas: number | null;
  quejas: number | null;
};

export type TramoDeAporte = {
  clave: string;
  rotulo: string;
  /** Respuestas que aporta; para "sin envío" y "sin respuesta", personas. */
  valor: number;
  /** Proporción 0–1 sobre la base alcanzable. */
  proporcion: number;
  tipo: "envio" | "sin_envio" | "otro_canal" | "sin_respuesta";
  /** Escalón de la secuencia de datos (0 = el más oscuro), sólo para envíos. */
  tono: number;
};

export type RendimientoPorEnvio = {
  filas: FilaDeEnvio[];
  base: number | null;
  aportes: TramoDeAporte[];
  /** Respuestas que sumaron los recordatorios y su parte del total atribuido. */
  deRecordatorios: { respuestas: number; parte: number | null } | null;
};

/** El canal dicho dentro de una frase: "por teléfono", "sin canal". */
export function enElCanal(canal: string): string {
  if (canal === "Sin canal") return "sin canal registrado";
  if (canal === "Telefónico") return "por teléfono";
  if (canal === "Ficha QR") return "por código QR";
  return `por ${canal.charAt(0).toLocaleLowerCase("es")}${canal.slice(1)}`;
}

const sumar = (a: number | null, b: number | null) => (a == null || b == null ? null : a + b);

export function rendimientoPorEnvio(tramos: readonly TramoDeEnvio[], publico: MonitoreoMailchimpPublico): RendimientoPorEnvio {
  const posiciones = posicionesDeTramos(tramos, publico.actor);
  const porClave = new Map<string, FilaDeEnvio>();
  const filas: FilaDeEnvio[] = [];
  tramos.forEach((t, i) => {
    const e = t.envio;
    const c = t.cifras;
    const clave = e.send_id ? `${e.campana ?? ""}::${e.send_id}` : `mc::${e.campaign_id}`;
    const abrieron = c.aperturas_sin_proxy ?? c.aperturas;
    const conApple = c.aperturas_sin_proxy == null && c.aperturas != null;
    const rebotes = sumar(c.rebotes_duros, c.rebotes_blandos);
    const previa = porClave.get(clave);
    if (previa) {
      previa.recibieron = sumar(previa.recibieron, c.entregados);
      previa.abrieron = sumar(previa.abrieron, abrieron);
      previa.aperturasConApple = previa.aperturasConApple || conApple;
      previa.clic = sumar(previa.clic, c.clics);
      previa.respondieron = sumar(previa.respondieron, c.respuestas);
      previa.rebotes = sumar(previa.rebotes, rebotes);
      previa.bajas = sumar(previa.bajas, c.bajas);
      previa.quejas = sumar(previa.quejas, c.quejas);
      if (e.grupo && !previa.grupos.includes(e.grupo)) previa.grupos.push(e.grupo);
      return;
    }
    const fila: FilaDeEnvio = {
      clave,
      posicion: posiciones[i],
      rotulo: e.rotulo || rotuloDelEnvio({ rotulo: "", grupo: "" }, posiciones[i]),
      fecha: e.enviado_at,
      grupos: e.grupo ? [e.grupo] : [],
      recibieron: c.entregados,
      abrieron,
      aperturasConApple: conApple,
      clic: c.clics,
      respondieron: c.respuestas,
      rebotes,
      bajas: c.bajas,
      quejas: c.quejas,
    };
    porClave.set(clave, fila);
    filas.push(fila);
  });
  filas.sort((a, b) => a.posicion - b.posicion);

  const base = publico.alcanzable != null && publico.alcanzable > 0 ? publico.alcanzable : null;
  const aportes: TramoDeAporte[] = [];
  let atribuidas = 0;
  if (base != null) {
    filas.forEach((f) => {
      const v = f.respondieron ?? 0;
      atribuidas += v;
      if (v > 0) aportes.push({ clave: f.clave, rotulo: f.rotulo, valor: v, proporcion: v / base, tipo: "envio", tono: Math.min(f.posicion - 1, 4) });
    });
    const efectivas = publico.efectivas ?? atribuidas;
    // Las de otro canal van aparte de las de correo sin envío: una llamada no es un envío que falte identificar.
    const deOtros = publico.otros_canales.reduce((s, c) => s + c.n, 0);
    const sinEnvio = Math.max(0, efectivas - atribuidas - deOtros);
    if (sinEnvio > 0) aportes.push({ clave: "sin_envio", rotulo: "Respondieron por correo sin un envío identificado", valor: sinEnvio, proporcion: sinEnvio / base, tipo: "sin_envio", tono: 0 });
    publico.otros_canales.forEach((c) => {
      aportes.push({ clave: `canal::${c.canal}`, rotulo: `Respondieron ${enElCanal(c.canal)}`, valor: c.n, proporcion: c.n / base, tipo: "otro_canal", tono: 0 });
    });
    const resto = Math.max(0, base - Math.max(efectivas, atribuidas));
    if (resto > 0) aportes.push({ clave: "sin_respuesta", rotulo: "Sin respuesta", valor: resto, proporcion: resto / base, tipo: "sin_respuesta", tono: 0 });
  } else {
    atribuidas = filas.reduce((s, f) => s + (f.respondieron ?? 0), 0);
  }
  const recordatorios = filas.filter((f) => f.posicion > 1).reduce((s, f) => s + (f.respondieron ?? 0), 0);
  const deRecordatorios = filas.length > 1 ? { respuestas: recordatorios, parte: atribuidas > 0 ? recordatorios / atribuidas : null } : null;
  return { filas, base, aportes, deRecordatorios };
}
