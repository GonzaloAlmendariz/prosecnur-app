// Formularios de Kobo para el enlace personal (ADR 0150): una lista para elegir
// y, si no hay qué elegir, la causa y dónde se arregla.

import type { PerfilDeKobo } from "../../../../api/mailContactos";

export type OpcionDeFormulario = { uid: string; perfil: string; rotulo: string };

export type OpcionesDeFormularios = {
  opciones: OpcionDeFormulario[];
  /** Por qué no hay formularios que elegir; vacío si los hay. */
  aviso: string;
  /** La cuenta está conectada y no respondió: el aviso va con el botón que abre Cuentas conectadas. */
  sinRespuesta: boolean;
};

/**
 * Un formulario por opción, con la cuenta entre paréntesis solo si hay más de
 * una conectada. El elegido se conserva aunque la cuenta ya no lo liste, para
 * no perderlo en silencio.
 */
export function opcionesDeFormularios(perfiles: readonly PerfilDeKobo[], elegido = ""): OpcionesDeFormularios {
  const conectados = perfiles.filter((p) => p.connected);
  const variasCuentas = conectados.length > 1;
  const opciones: OpcionDeFormulario[] = conectados.flatMap((p) => p.formularios.map((f) => ({
    uid: f.uid,
    perfil: p.perfil,
    rotulo: variasCuentas ? `${f.nombre || f.uid} (${p.alias})` : f.nombre || f.uid,
  })));
  if (elegido && !opciones.some((o) => o.uid === elegido)) {
    opciones.unshift({ uid: elegido, perfil: "", rotulo: `Formulario ${elegido}` });
  }
  let aviso = "";
  if (!conectados.length) aviso = "Falta conectar Kobo: se agrega en Ajustes, Cuentas conectadas.";
  else if (conectados.every((p) => p.error)) aviso = "Kobo no respondió con la conexión guardada: revísala en Ajustes, Cuentas conectadas.";
  else if (!opciones.length) aviso = "Ninguna cuenta de Kobo conectada tiene formularios publicados.";
  // La cuenta conectada que no responde se revisa en Ajustes: el aviso va con el botón que la abre.
  return { opciones, aviso, sinRespuesta: conectados.length > 0 && conectados.every((p) => p.error) };
}
