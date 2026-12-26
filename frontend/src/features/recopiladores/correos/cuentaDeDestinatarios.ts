// Rótulos de la cuenta de destinatarios (motor: collection_mail_cuenta.R): los mismos en Contactos, Reglas, la carga y la
// ficha de una persona.

import { RENGLONES, type CuentaDeDestinatarios, type Renglon } from "../../../api/mailDestinatarios";

export const ROTULO_DEL_RENGLON: Record<Renglon, string> = {
  reciben: "Recibe",
  sin_correo: "Sin correo",
  correo_invalido: "Correo inválido",
  repetidos: "Repetido en otra fila",
  no_contactar: "No contactar",
  sin_decidir: "En dos públicos, sin elegir",
  otro_publico: "Recibe por otro público",
  rechazo: "Rechazó participar",
  ya_respondio: "Ya respondió",
  control: "Grupo de control",
};

/** De dónde sale cada motivo, para la ficha. */
export const CAUSA_DEL_RENGLON: Partial<Record<Renglon, string>> = {
  sin_decidir: "Está en la lista de otro público y falta elegir qué encuesta recibe. Se elige al subir los contactos.",
  otro_publico: "Está en la lista de otro público y se eligió que reciba esa encuesta.",
  rechazo: "Tiene un rechazo registrado en las llamadas o en la encuesta.",
  ya_respondio: "Respondió en una ronda anterior de este público.",
  control: "Salió en el grupo de control, que no recibe ningún envío.",
};

export type MotivoFuera = { id: Exclude<Renglon, "reciben">; rotulo: string; personas: number };

/** Los motivos que tienen a alguien, en el orden en que el motor los reparte. */
export function motivosFuera(cuenta: CuentaDeDestinatarios): MotivoFuera[] {
  return RENGLONES.flatMap((id) => (id === "reciben" || cuenta[id] === 0 ? [] : [{ id, rotulo: ROTULO_DEL_RENGLON[id], personas: cuenta[id] }]));
}

export const quedanFuera = (cuenta: CuentaDeDestinatarios) => cuenta.importados - cuenta.reciben;
