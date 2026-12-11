// Los cuatro pasos de un corte de supervisión, a la vista y en orden: las fechas (Material), los casos (Monitoreo,
// con "Nueva ronda" sobre ese corte), la base del supervisor (Material) y los resultados (Monitoreo los lee). Cada
// paso dice si está hecho, si toca ahora o si viene después, y lleva su acción cuando la tiene.
//
// Contrato de Superficie: miembro del detalle del corte (intrinsic); una fila por paso, sin scroll propio.

import type { ReactNode } from "react";
import { Check } from "../../../vendor/lucide-react";
import { serializarDireccion } from "../../../lib/navegacion/direccion";

export type EstadoDelPaso = "hecho" | "ahora" | "despues";

export type PasoDelCorte = {
  titulo: string;
  estado: EstadoDelPaso;
  /** Lo que pasó o lo que falta, en una línea. */
  detalle: string;
  accion?: ReactNode;
};

const ROTULO_DEL_ESTADO: Readonly<Record<EstadoDelPaso, string>> = { hecho: "Hecho", ahora: "Ahora", despues: "Después" };

/**
 * Monitoreo con "Nueva ronda" abierto sobre este corte. En el multiactor (la campaña es de un público) la
 * supervisión vive en Control › Calidad; en el telefónico, en Control › Supervisión.
 */
// Monitoreo lee ese `foco` en telefonico/control/corteDelFoco.ts.
export function direccionElegirCasos(campaignId: string, corteId: string, publico: string | null): string {
  const foco = `corte:${campaignId}:${corteId}`;
  return publico
    ? serializarDireccion({ modulo: "monitoreo", modo: "acreditacion", seccion: "control", pestana: "calidad", panel: "supervision", foco })
    : serializarDireccion({ modulo: "monitoreo", modo: "telefonico", seccion: "control", pestana: "supervision", panel: "nueva-ronda", foco });
}

export function PasosDelCorte({ pasos }: { pasos: readonly PasoDelCorte[] }) {
  return (
    <ol className="rec-sup-pasos" aria-label="Pasos del corte" data-qa-geometry-member>
      {pasos.map((paso, i) => (
        <li key={paso.titulo} className={`rec-sup-paso is-${paso.estado}`} aria-current={paso.estado === "ahora" ? "step" : undefined}>
          <span className="rec-sup-paso-numero" aria-hidden>{paso.estado === "hecho" ? <Check size={13} /> : i + 1}</span>
          <div className="rec-sup-paso-texto">
            <b>{paso.titulo}<span className="pulso-sr-only">, {ROTULO_DEL_ESTADO[paso.estado]}</span></b>
            <span>{paso.detalle}</span>
          </div>
          {paso.accion ? <div className="rec-sup-paso-accion">{paso.accion}</div> : null}
        </li>
      ))}
    </ol>
  );
}
