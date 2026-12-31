// Cifras en tarjeta del kit (2 nov 2026, pasada de diseño de Material): una fila de
// cifras que resumen una sección, cada una en su tarjeta con rótulo en versalitas,
// el valor en el rol `kpi`, «de N» subordinado y, si hace falta, una barra de avance.
//
// No había una compartida: cada módulo tenía la suya (`KpiCard` en Dashboard,
// `CifraMotor` en Cálculo de muestra, `Metric` en aulas). `CifrasPestana` de
// Analítica es otra cosa —chips compactos para la cabecera de una pestaña— y se
// queda allí. Las del resto de módulos pueden converger aquí cuando se toquen.

import type { CSSProperties, ReactNode } from "react";

import { BarraDeAvance } from "./BarraDeAvance";
import { Termino } from "./Termino";
import "./cifras-en-tarjeta.css";

export type CifraEnTarjeta = {
  id: string;
  rotulo: string;
  valor: ReactNode;
  /** El total contra el que se lee el valor: se pinta «de N», subordinado. */
  de?: number;
  nota?: ReactNode;
  avance?: { valor: number; total: number; etiqueta: string };
  /** `aviso`: lo pendiente que bloquea; `listo`: lo cumplido. */
  tono?: "aviso" | "listo";
};

export function CifrasEnTarjeta({ cifras, grupo }: {
  cifras: readonly CifraEnTarjeta[];
  /** C1: nombre del grupo geométrico. Las tarjetas son pares y comparten marco (`equal`). */
  grupo?: string;
}) {
  return (
    <dl
      className="pulso-cifras-tarjeta"
      // En angosto, 4 cifras van en 2 por fila; 3 o menos caben en una (con 2 por fila, la tercera dejaba un hueco).
      style={{
        "--pulso-cifras-columnas": String(cifras.length),
        "--pulso-cifras-columnas-angosto": String(cifras.length === 4 ? 2 : Math.min(cifras.length, 3)),
      } as CSSProperties}
      data-qa-geometry-group={grupo}
      data-qa-geometry-contract={grupo ? "equal" : undefined}
    >
      {cifras.map((c) => (
        <div key={c.id} className="pulso-cifra-tarjeta" data-tono={c.tono}>
          <dt><Termino>{c.rotulo}</Termino></dt>
          <dd>
            {c.valor}
            {c.de !== undefined ? <small> de {c.de.toLocaleString("es-PE")}</small> : null}
          </dd>
          {/* Dentro de la lista de definiciones todo es dt o dd: la barra y la nota describen la misma cifra. */}
          {c.avance ? (
            <dd className="pulso-cifra-tarjeta-avance">
              <BarraDeAvance {...c.avance} />
            </dd>
          ) : null}
          {c.nota ? <dd className="pulso-cifra-tarjeta-nota">{c.nota}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
