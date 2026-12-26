// La lectura de la lista de diferencias. Recorre todas las tablas del archivo: si la hoja ya las trae todas, el motor
// las tiene calculadas y la lista se pide sola para señalar las preguntas; con un archivo más largo se pide al abrirla.
// Mientras la hoja se relee o un ajuste espera a guardarse no se pide nada.

import { useMemo, useState } from "react";

import { apiAnaliticaCrucesDiferencias, type DiferenciasDeCruces } from "../../../api/analiticaCrucesDiferencias";
import { useBaseDelCalculo } from "../ponderacion/useBaseDelCalculo";
import { useConfigGuardada } from "../tablas/useConfigGuardada";
import { useLecturaPorBase, type Lectura } from "../tablas/useLecturaPorBase";
import { useDiferenciasStore } from "./diferenciasStore";
import type { VistaPreviaDeCruces } from "./useVistaPreviaDeCruces";

export type DiferenciasDeLaVista = {
  /** Se ve la lista y no la tabla de una pregunta. */
  abierta: boolean;
  lectura: Lectura<DiferenciasDeCruces>;
  /** Las preguntas con alguna diferencia; `undefined` mientras no se sabe. */
  marcadas: ReadonlySet<string> | undefined;
};

export function useDiferenciasDeCruces(vista: VistaPreviaDeCruces): DiferenciasDeLaVista {
  const base = useBaseDelCalculo();
  const { version, pendiente } = useConfigGuardada();
  const abierta = useDiferenciasStore((s) => s.lectura === "diferencias");
  const preview = vista.hoja.fase === "lista" && !pendiente ? vista.hoja.datos : null;
  const disponible = preview !== null && preview.opciones.significancia && preview.tablas.length > 0;
  const clave = disponible && version !== null ? JSON.stringify([base, version]) : null;
  // Una lista ya pedida se conserva al volver a la tabla.
  const [pedida, setPedida] = useState<string | null>(null);
  if (clave && abierta && pedida !== clave) setPedida(clave);
  const seLee = clave !== null && (abierta || pedida === clave || !preview?.recortado);
  const lectura = useLecturaPorBase(apiAnaliticaCrucesDiferencias, seLee ? clave : null);
  const datos = lectura.fase === "lista" ? lectura.datos : null;
  const marcadas = useMemo(() => (datos ? new Set(datos.preguntas) : undefined), [datos]);
  return { abierta: abierta && (preview?.tablas.length ?? 0) > 0, lectura, marcadas };
}
