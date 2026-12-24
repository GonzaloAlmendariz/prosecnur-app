// Aviso de una fila de la Estructura (C22, 2026-10-17). Desde la auditoría F15 (2026-12-09) es un ícono en su propia
// columna, al final del texto: el punto de 7 px sobre el ícono de tipo no se distinguía. El detalle va en el tooltip y
// en el nombre accesible, y la ficha de la pregunta lo explica arriba. Rojo si hay algún error, ámbar si solo hay
// advertencias y gris si es lo que falta en la pregunta abierta.

import { AlertTriangle, Circle, CircleAlert } from "../../../vendor/lucide-react";

/** Aviso de una fila tal como lo arma la página desde los diagnósticos (contrato con la ficha: no cambiar). */
export type AvisoFila = { nivel: "error" | "warn" | "pendiente"; titulo: string };

export function resumenAvisos(avisos: readonly AvisoFila[]): { nivel: AvisoFila["nivel"]; texto: string } {
  const nivel = avisos.some((a) => a.nivel === "error") ? "error" : avisos.some((a) => a.nivel === "warn") ? "warn" : "pendiente";
  const [uno, varios] = nivel === "pendiente" ? ["pendiente", "pendientes"] : ["aviso", "avisos"];
  const cab = avisos.length === 1 ? `1 ${uno}` : `${avisos.length} ${varios}`;
  return { nivel, texto: `${cab}: ${avisos.map((a) => a.titulo).join(", ")}` };
}

export function PuntoAviso({ avisos }: { avisos: readonly AvisoFila[] }) {
  const { nivel, texto } = resumenAvisos(avisos);
  const Icono = nivel === "error" ? CircleAlert : nivel === "warn" ? AlertTriangle : Circle;
  return (
    <span className={`xfe-aviso is-${nivel}`} role="img" aria-label={texto} title={texto} data-aviso={nivel}>
      <Icono size={14} strokeWidth={2.2} aria-hidden="true" />
    </span>
  );
}
