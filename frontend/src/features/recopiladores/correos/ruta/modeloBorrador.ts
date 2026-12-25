// Lo que dice cada borrador de Envío por Mailchimp: su estado, la diferencia con el correo de hoy y los motivos por los
// que la lista y quienes recibirían no coinciden. Puro.

import type { DestinatariosDelEnvio, DiferenciaDelBorrador, GrupoDeDiferencia, MotivoDeDiferencia } from "../../../../api/mailchimpBorradores";
import type { EnvioDeLaRuta } from "../../../../api/mailchimpRuta";
import type { ChromeStatusTone } from "../../../../components/ModuleCommandBar";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { yaSalio } from "../estadoDelEnvio";
import { rotuloDelBorrador } from "./modeloRuta";

export type EstadoDelBorrador = "sin-borrador" | "al-dia" | "desactualizado" | "repetido" | "programado" | "salio" | "borrado" | "sin-lectura";

export function estadoDelBorrador(s: EnvioDeLaRuta): EstadoDelBorrador {
  const b = s.borrador;
  const salio = yaSalio(s);
  if (!b) return salio ? "salio" : "sin-borrador";
  const mc = b.mailchimp?.estado ?? null;
  if (mc === "borrado" && !salio) return "borrado";
  // Un segundo borrador se puede enviar aunque el vigente ya haya salido.
  if (b.anteriores.length) return "repetido";
  if (salio) return "salio";
  if (b.diferencias.length || b.otra_etiqueta) return "desactualizado";
  if (mc === "schedule") return "programado";
  return mc === "save" || mc === "paused" ? "al-dia" : "sin-lectura";
}

export function chipDelBorrador(s: EnvioDeLaRuta): { label: string; tone: ChromeStatusTone } {
  const estado = estadoDelBorrador(s);
  if (estado === "repetido") return { label: `${formatoConteo((s.borrador?.anteriores.length ?? 0) + 1)} borradores`, tone: "danger" };
  if (estado === "desactualizado") return { label: s.borrador?.mailchimp?.estado === "schedule" ? "Programado y desactualizado" : "Borrador desactualizado", tone: "warn" };
  if (estado === "al-dia") return { label: "Borrador al día", tone: "info" };
  return { label: rotuloDelBorrador(s), tone: estado === "salio" ? "success" : estado === "borrado" ? "warn" : estado === "programado" ? "info" : "neutral" };
}

const CAMPO: Record<DiferenciaDelBorrador["campo"], string> = {
  asunto: "Asunto", avance: "Texto de vista previa", remitente: "Remitente", respuesta: "Correo de respuesta", texto: "Texto", formato: "Diseño",
};

export function diferenciaEnPalabras(d: DiferenciaDelBorrador): { campo: string; antes: string; ahora: string } {
  if (d.campo === "texto") {
    const n = d.cantidad ?? 1;
    return { campo: CAMPO.texto, antes: "", ahora: `${formatoConteo(n)} ${n === 1 ? "párrafo cambió" : "párrafos cambiaron"} después de crear el borrador` };
  }
  if (d.campo === "formato") return { campo: CAMPO.formato, antes: "", ahora: "Cambió después de crear el borrador" };
  return { campo: CAMPO[d.campo], antes: d.antes, ahora: d.ahora || "Sin texto" };
}

/** Hay personas que no deben recibir o que no recibirían: se muestra antes de crear el borrador. */
export function hayDiferencia(d: DestinatariosDelEnvio): boolean {
  return d.de_mas.length > 0 || d.de_menos.some((g) => g.motivo === "sin_etiqueta");
}

export const personasDe = (grupos: readonly GrupoDeDiferencia[]) => grupos.reduce((suma, g) => suma + g.personas, 0);

const MOTIVO: Record<MotivoDeDiferencia, string> = {
  respondio: "Ya respondieron",
  control: "Grupo de control",
  otro_publico: "Reciben la encuesta de otro público",
  rechazo: "Rechazaron participar",
  no_contactar: "No contactar",
  fuera_de_lista: "Fuera de la lista",
  sin_etiqueta: "Sin la etiqueta del público",
  excluidos: "Con una etiqueta que el envío excluye",
};

export type FilaDeMotivo = { id: MotivoDeDiferencia; motivo: string; personas: number; recibirian: boolean; correccion: string; correos: string[] };

/** Una fila por motivo, con lo que hace la corrección en Mailchimp. */
export function filasDeMotivos(d: DestinatariosDelEnvio): FilaDeMotivo[] {
  const correccion = (m: MotivoDeDiferencia) => {
    if (m === "respondio") return "Agregar la etiqueta de quien respondió";
    if (m === "control") return "Agregar la etiqueta del grupo de control";
    if (m === "sin_etiqueta") return "Volver a cargar los contactos";
    if (m === "excluidos") return "Ninguna";
    return "Quitar la etiqueta de este envío";
  };
  const fila = (recibirian: boolean) => (g: GrupoDeDiferencia): FilaDeMotivo => ({
    id: g.motivo, motivo: MOTIVO[g.motivo] ?? g.motivo, personas: g.personas, recibirian, correccion: correccion(g.motivo), correos: g.correos,
  });
  return [...d.de_mas.map(fila(true)), ...d.de_menos.map(fila(false))];
}
