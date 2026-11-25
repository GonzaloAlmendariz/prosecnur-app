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
import type { DatosDelEstudio } from "./maquetas/comun";

/**
 * Casos, ámbito y periodo del estudio. `casos` manda si quien monta los conoce (la fuente en la app); si no,
 * los de la ficha. El periodo es la fila "Trabajo de campo" de la ficha, si el estudio lo declara.
 *
 * El ámbito solo sale de lo que la ficha del estudio declara. No se deduce del territorio de un mapa: ese territorio
 * es el de una pregunta (el lugar de nacimiento da "25 departamentos" en un estudio de una facultad), no el del
 * estudio. La ficha todavía no declara un ámbito: la portada no lo afirma.
 */
export function datosDelEstudio(ficha: CargaDeBloque, casos: number | null = null): DatosDelEstudio {
  const f = ficha.estado === "listo" ? ficha.resultado?.ficha ?? null : null;
  const periodo = f ? filasDeLaFicha(f).find(([k]) => k === "Trabajo de campo")?.[1] ?? null : null;
  return { casos: casos ?? f?.casos ?? null, ambito: null, periodo };
}
