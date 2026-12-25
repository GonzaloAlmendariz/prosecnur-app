// Accesos › Canales: la fila del formulario con que se arman los enlaces y el estado de la comprobación del canal.
// Sin comprobar nada en esta sesión, los enlaces ya preparados y la última lectura de Monitoreo son hechos: se dicen.

import type { CollectionStatePayload } from "../../../api/recopiladores";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import { fechaConHora } from "../../../lib/formatoFecha";

export type FilaDeFormulario = {
  id: string;
  nombre: string;
  plataforma: string;
  listos: string;
  ultimaLectura: string;
  estado: { rotulo: string; tono: ChromeStatusTone };
};

const PLATAFORMA: Readonly<Record<string, string>> = { kobo: "Kobo", surveymonkey: "SurveyMonkey", manual: "Enlaces a mano" };
const miles = (n: number) => n.toLocaleString("es-PE");

export function estadoDelFormulario(total: number, conAcceso: number): FilaDeFormulario["estado"] {
  if (!conAcceso) return { rotulo: "Sin enlaces", tono: "neutral" };
  const faltan = total - conAcceso;
  if (faltan <= 0) return { rotulo: "Listo", tono: "success" };
  return { rotulo: faltan === 1 ? "Falta 1 enlace" : `Faltan ${miles(faltan)} enlaces`, tono: "warn" };
}

export function filaDeFormulario(payload: CollectionStatePayload | null, total: number, conAcceso: number): FilaDeFormulario | null {
  const f = payload?.formulario_de_captura;
  if (!payload?.state.deployment || !f) return null;
  return {
    id: f.id || f.proveedor,
    nombre: f.nombre || f.id || "Sin nombre",
    plataforma: PLATAFORMA[f.proveedor] ?? f.proveedor,
    listos: `${miles(conAcceso)} de ${miles(total)} ${total === 1 ? "titular" : "titulares"}`,
    ultimaLectura: fechaConHora(f.ultima_lectura) || (f.proveedor === "manual" ? "No se lee" : "Sin lectura en Monitoreo"),
    estado: estadoDelFormulario(total, conAcceso),
  };
}

export type HechosDelCanal = { plataforma?: string; pulso?: string; version?: string };

/** Lo que ya consta de cada comprobación, para no decir "Sin comprobar" con los enlaces repartidos. */
export function hechosDelCanal(payload: CollectionStatePayload | null, total: number, conAcceso: number): HechosDelCanal {
  const lectura = fechaConHora(payload?.formulario_de_captura?.ultima_lectura ?? "");
  const estado = payload?.state.deployment?.status;
  return {
    ...(lectura ? { plataforma: `Leído el ${lectura}` } : {}),
    ...(total > 0 && conAcceso >= total ? { pulso: `${miles(conAcceso)} de ${miles(total)} titulares con enlace` } : {}),
    ...(estado === "handed_off" ? { version: "Entregado a Monitoreo" } : estado === "prepared" ? { version: "Preparado" } : {}),
  };
}
