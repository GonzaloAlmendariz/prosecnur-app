/**
 * Lo que la portada y la metodología de una lámina dicen del estudio (casos, ámbito y
 * periodo de campo), a partir de la ficha técnica que publica el motor. Lo comparten la
 * app (`recorridos/useFichaDelEstudio.ts`, con la ficha de R) y el visor publicado (con la
 * ficha del paquete).
 *
 * Archivo puro: sin React, sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { filasDeLaFicha } from "../bloques/FichaTecnica";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { formatoEntero } from "../modelo/formato";
import type { Territorio } from "../modelo/tipos";
import type { DatosDelEstudio } from "./maquetas/comun";

const NIVELES: Record<string, [string, string]> = {
  departamento: ["departamento", "departamentos"],
  provincia: ["provincia", "provincias"],
  distrito: ["distrito", "distritos"],
};

/** "6 distritos": las áreas del territorio declarado en el documento. */
export function ambitoDelTerritorio(territorio: Territorio | null): string | null {
  if (!territorio || !territorio.ambitos.length) return null;
  const [uno, varios] = NIVELES[territorio.nivel] ?? ["área", "áreas"];
  const n = territorio.ambitos.length;
  return `${formatoEntero(n)} ${n === 1 ? uno : varios}`;
}

/**
 * Casos, ámbito y periodo del estudio. `casos` manda si quien monta los conoce (la fuente en la app); si no,
 * los de la ficha. El periodo es la fila "Trabajo de campo" de la ficha, si el estudio lo declara.
 */
export function datosDelEstudio(ficha: CargaDeBloque, territorio: Territorio | null, casos: number | null = null): DatosDelEstudio {
  const f = ficha.estado === "listo" ? ficha.resultado?.ficha ?? null : null;
  const periodo = f ? filasDeLaFicha(f).find(([k]) => k === "Trabajo de campo")?.[1] ?? null : null;
  return { casos: casos ?? f?.casos ?? null, ambito: ambitoDelTerritorio(territorio), periodo };
}
