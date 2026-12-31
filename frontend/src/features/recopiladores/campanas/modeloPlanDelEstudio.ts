// modeloPlanDelEstudio.ts — el plan del estudio por público, sin React.
//
// De la lectura `GET campaigns/conjunto` salen: los hitos de cada público en una línea de tiempo común (un envío
// del plan o un envío de Mailchimp armado fuera del plan), el rango de fechas con sus semanas y la marca de hoy, y
// el resumen de lo que salió y lo que sigue. Un hito sin fecha no se ubica en la línea: se cuenta aparte.
//
// Fecha del hito: la del envío real si Mailchimp lo envió; si no, la prevista en el plan.
// "Fecha pasada": un envío del plan que no salió y cuya fecha prevista ya pasó. Sin lectura de Mailchimp no se
// puede saber si salió, y el texto lo dice así en vez de darlo por atrasado.

import type { PreparacionDeCampana } from "../../../api/materialPreparacion";
import type { EnvioDelPlan, PlanDelEstudio, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { leerFecha } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";

export type TonoDeHito = "enviado" | "listo" | "previsto" | "pasado" | "sin_conciliar" | "fuera";

export type Hito = {
  clave: string;
  /** AAAA-MM-DD del día en que se ubica. */
  dia: string;
  tono: TonoDeHito;
  /** Rótulo de la marca: "I" la invitación, "R1", "R2" los recordatorios; "1", "2" las rondas fuera del plan. */
  marca: string;
  /** El nombre del envío ("Recordatorio 1") o, fuera del plan, su título en Mailchimp. */
  nombre: string;
  /** La frase completa para el lector de pantalla y el globo: envío, campaña, estado y cuántos recibió. */
  rotulo: string;
  campanaId: string;
};

export type FilaDelPublico = {
  publico: string;
  hitos: Hito[];
  sinFecha: number;
  salieron: number;
  total: number;
  /** Rondas que Mailchimp envió fuera del plan de la app. */
  rondas: number;
  /** Hay rondas fuera de la app y ningún envío del plan registrado: el plan no se puede seguir envío por envío. */
  planSinConciliar: boolean;
  siguiente: { rotulo: string; dia: string } | null;
};

export type Rango = { desde: string; hasta: string; dias: number };

const dia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** El día local (AAAA-MM-DD) de una fecha ISO con o sin hora; "" si no se lee. */
export function diaDe(valor: string): string {
  if (!valor) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const f = leerFecha(valor);
  return f ? dia(f) : "";
}

function diasEntre(a: string, b: string): number {
  const fa = leerFecha(a);
  const fb = leerFecha(b);
  if (!fa || !fb) return 0;
  return Math.round((fb.getTime() - fa.getTime()) / 86_400_000);
}

function sumarDias(d: string, n: number): string {
  const f = leerFecha(d);
  if (!f) return d;
  return dia(new Date(f.getFullYear(), f.getMonth(), f.getDate() + n));
}

function marcaDe(e: EnvioDelPlan): string {
  const marca = e.kind === "invitacion" ? "I" : `R${Math.max(1, e.posicion - 1)}`;
  return e.ronda && e.ronda > 1 ? `Ronda ${e.ronda}, ${marca}` : marca;
}

/** "Invitación" o, desde la segunda ronda del público, "Invitación de la ronda 2". */
export function nombreDelEnvio(e: Pick<EnvioDelPlan, "label" | "ronda">): string {
  return e.ronda && e.ronda > 1 ? `${e.label} de la ronda ${e.ronda}` : e.label;
}

function tonoDe(e: EnvioDelPlan, hoy: string, conRondas: boolean): TonoDeHito {
  if (e.estado === "enviado") return "enviado";
  // Con rondas enviadas fuera de la app el plan no se puede conciliar envío por envío: no se da por incumplido.
  if (e.fecha && e.fecha < hoy) return conRondas ? "sin_conciliar" : "pasado";
  return e.estado === "borrador" || e.estado === "exportado" ? "listo" : "previsto";
}

const ROTULO_DE_ESTADO: Record<TonoDeHito, string> = {
  enviado: "enviado",
  listo: "listo para enviar",
  previsto: "previsto",
  pasado: "fecha pasada sin envío registrado",
  sin_conciliar: "fecha pasada; lo enviado se armó en Mailchimp fuera de la app",
  fuera: "ronda enviada en Mailchimp fuera de la app",
};

const conteo = (n: number | null) => (n === null ? "" : ` a ${formatoConteo(n)} ${n === 1 ? "persona" : "personas"}`);

/** Los hitos de un público y su resumen. */
export function filaDelPublico(p: PublicoDelPlan, hoy: string): FilaDelPublico {
  const hitos: Hito[] = [];
  let sinFecha = 0;
  const conRondas = p.fueraDelPlan.length > 0;
  for (const e of p.envios) {
    const tono = tonoDe(e, hoy, conRondas);
    const d = tono === "enviado" ? diaDe(e.enviadoAt) || e.fecha : e.fecha;
    if (!d) { sinFecha += 1; continue; }
    const grupos = e.grupos > 1 ? ` (${e.grupos} grupos)` : "";
    hitos.push({
      clave: `${e.campanaId}/${e.sendId}`,
      dia: d,
      tono,
      marca: marcaDe(e),
      nombre: nombreDelEnvio(e),
      rotulo: `${e.label} de ${e.campana}: ${ROTULO_DE_ESTADO[tono]}${tono === "enviado" ? conteo(e.enviados) + grupos : ""}${
        e.conciliadoPor === "orden" ? "; ronda de Mailchimp emparejada por fecha, sin registro de la app" : ""}`,
      campanaId: e.campanaId,
    });
  }
  // Las rondas que ocuparon envíos del plan ya están contadas: las que sobran siguen su numeración.
  const ocupadas = p.envios.filter((e) => e.conciliadoPor === "orden").length;
  p.fueraDelPlan.forEach((r, j) => {
    const i = ocupadas + j;
    const campanas = r.campanas > 1 ? `, ${formatoConteo(r.campanas)} campañas` : "";
    hitos.push({
      clave: `mc/${r.dia}`,
      dia: r.dia,
      tono: "fuera",
      marca: String(i + 1),
      nombre: `Ronda ${i + 1} en Mailchimp`,
      rotulo: `Ronda ${i + 1}: ${ROTULO_DE_ESTADO.fuera}${conteo(r.enviados)}${campanas}${r.titulos.length ? ` (${r.titulos.slice(0, 3).map((t) => `"${t}"`).join(", ")}${r.titulos.length > 3 ? " y otras" : ""})` : ""}`,
      campanaId: r.campanaId,
    });
  });
  hitos.sort((a, b) => a.dia.localeCompare(b.dia) || a.marca.localeCompare(b.marca));

  const pendientes = p.envios
    .filter((e) => e.estado !== "enviado" && e.fecha && e.fecha >= hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  // Con rondas armadas fuera de la app y ningún envío del plan registrado, el plan no sigue lo que pasa: no se
  // anuncia un "siguiente" que no se va a enviar desde aquí.
  const planSinConciliar = conRondas && !p.envios.some((e) => e.estado === "enviado");
  const sig = planSinConciliar ? null : pendientes[0] ?? null;
  return {
    publico: p.publico,
    hitos,
    sinFecha,
    salieron: p.envios.filter((e) => e.estado === "enviado").length,
    total: p.envios.length,
    rondas: p.fueraDelPlan.length,
    planSinConciliar,
    siguiente: sig ? { rotulo: nombreDelEnvio(sig), dia: sig.fecha } : null,
  };
}

/**
 * El rango de la línea: del lunes de la semana del primer hito al domingo de la del último. Hoy entra si cae a
 * menos de 30 días del plan; un estudio cerrado hace meses no estira la línea hasta hoy.
 */
export function rangoDelPlan(filas: readonly FilaDelPublico[], hoy: string): Rango | null {
  const dias = filas.flatMap((f) => f.hitos.map((h) => h.dia)).sort();
  if (!dias.length) return null;
  let desde = dias[0];
  let hasta = dias[dias.length - 1];
  if (diasEntre(hasta, hoy) <= 30 && diasEntre(hoy, desde) <= 30) {
    if (hoy < desde) desde = hoy;
    if (hoy > hasta) hasta = hoy;
  }
  const f0 = leerFecha(desde);
  const f1 = leerFecha(hasta);
  if (!f0 || !f1) return null;
  desde = sumarDias(desde, -((f0.getDay() + 6) % 7));
  hasta = sumarDias(hasta, 6 - ((f1.getDay() + 6) % 7));
  return { desde, hasta, dias: diasEntre(desde, hasta) + 1 };
}

/** Dónde cae un día en la línea, en % del ancho (el centro del día). */
export function posicionEn(rango: Rango, d: string): number {
  return ((diasEntre(rango.desde, d) + 0.5) / rango.dias) * 100;
}

/** Los lunes del rango, para las marcas de semana. */
export function lunesDelRango(rango: Rango): string[] {
  const out: string[] = [];
  for (let d = rango.desde; d <= rango.hasta; d = sumarDias(d, 7)) out.push(d);
  return out;
}

/** La base del corte ya se generó; el campo del corte terminó y falta generarla; o todavía corre. */
const TONO_DEL_CORTE: Readonly<Record<string, TonoDeHito>> = { generada: "enviado", lista: "pasado", esperando_monitoreo: "pasado" };
const ROTULO_DEL_CORTE: Readonly<Record<string, string>> = {
  generada: "base de supervisión generada", lista: "base de supervisión por generar", esperando_monitoreo: "faltan sus casos en Monitoreo",
};

/** Una fila por campaña telefónica con cortes de supervisión, ubicados en el día en que cierran. */
export function filasDeCortes(preparaciones: readonly PreparacionDeCampana[], nombreDe: (id: string) => string): FilaDelPublico[] {
  return preparaciones.filter((p) => p.fechas.length).map((p) => ({
    publico: nombreDe(p.id),
    hitos: p.fechas.map((f) => ({
      clave: `${p.id}/${f.id}`,
      dia: f.dia,
      tono: TONO_DEL_CORTE[f.estado] ?? "previsto",
      marca: f.nombre,
      nombre: f.nombre,
      rotulo: `${f.nombre}: ${ROTULO_DEL_CORTE[f.estado] ?? "cierre del corte"}`,
      campanaId: p.id,
    })),
    sinFecha: 0, salieron: 0, total: 0, rondas: 0, planSinConciliar: false, siguiente: null,
  }));
}

export type ResumenDelPlan = {
  salieron: number;
  total: number;
  pasados: number;
  /** Rondas fuera del plan, en todo el estudio. */
  fuera: number;
  siguiente: { publico: string; rotulo: string; dia: string } | null;
};

export function resumenDelPlan(filas: readonly FilaDelPublico[]): ResumenDelPlan {
  const siguientes = filas
    .filter((f) => f.siguiente)
    .map((f) => ({ publico: f.publico, rotulo: f.siguiente!.rotulo, dia: f.siguiente!.dia }))
    .sort((a, b) => a.dia.localeCompare(b.dia));
  return {
    salieron: filas.reduce((n, f) => n + f.salieron, 0),
    total: filas.reduce((n, f) => n + f.total, 0),
    pasados: filas.reduce((n, f) => n + f.hitos.filter((h) => h.tono === "pasado").length, 0),
    fuera: filas.reduce((n, f) => n + f.hitos.filter((h) => h.tono === "fuera").length, 0),
    siguiente: siguientes[0] ?? null,
  };
}

/** El plan entero, listo para pintar: los envíos de cada público y, debajo, los cortes de supervisión. */
export function modeloDelPlan(plan: PlanDelEstudio | null, hoy: string = plan?.hoy ?? "", cortes: readonly FilaDelPublico[] = []) {
  const envios = (plan?.publicos ?? []).map((p) => filaDelPublico(p, hoy));
  const filas = [...envios, ...cortes];
  return { filas, rango: rangoDelPlan(filas, hoy), resumen: resumenDelPlan(envios) };
}
