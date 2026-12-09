// Los tres pasos de la aprobación del cliente, en el orden en que se hacen (capítulo 02 de la guía, "Los hitos de
// la aprobación"): se le manda el HTML, se le manda un correo de prueba y el cliente aprueba. "Observado" no es un
// paso: es una vuelta atrás, y deja el paso de aprobar pendiente hasta que haya una aprobación posterior.

import type { HitoDeAprobacion, TipoDeHito } from "../../../api/materialCorreoAprobacion";

export type PasoDeAprobacion = {
  tipo: Exclude<TipoDeHito, "observado">;
  rotulo: string;
  estado: "hecho" | "siguiente" | "pendiente";
  /** La fecha del último hito de ese tipo, si lo hay. */
  fecha: string | null;
};

const PASOS: readonly { tipo: PasoDeAprobacion["tipo"]; rotulo: string }[] = [
  { tipo: "html_enviado", rotulo: "HTML al cliente" },
  { tipo: "prueba_cliente", rotulo: "Correo de prueba" },
  { tipo: "aprobado", rotulo: "Aprobado" },
];

const ultima = (eventos: readonly HitoDeAprobacion[], tipo: TipoDeHito) =>
  eventos.filter((e) => e.tipo === tipo).map((e) => e.fecha).sort().at(-1) ?? null;

export function pasosDeLaAprobacion(eventos: readonly HitoDeAprobacion[]): PasoDeAprobacion[] {
  const observado = ultima(eventos, "observado");
  let siguienteAsignado = false;
  return PASOS.map(({ tipo, rotulo }) => {
    const fecha = ultima(eventos, tipo);
    // Una observación posterior a la última aprobación la deja sin efecto.
    const hecho = Boolean(fecha) && !(tipo === "aprobado" && observado && fecha && observado > fecha);
    if (hecho) return { tipo, rotulo, estado: "hecho", fecha };
    const estado = siguienteAsignado ? "pendiente" : "siguiente";
    siguienteAsignado = true;
    return { tipo, rotulo, estado, fecha: null };
  });
}

/** El hito que conviene anotar ahora: el primer paso sin hacer; con el correo aprobado, lo que puede venir es una
 *  observación del cliente. */
export function siguienteHito(eventos: readonly HitoDeAprobacion[]): TipoDeHito {
  return pasosDeLaAprobacion(eventos).find((p) => p.estado === "siguiente")?.tipo ?? "observado";
}
