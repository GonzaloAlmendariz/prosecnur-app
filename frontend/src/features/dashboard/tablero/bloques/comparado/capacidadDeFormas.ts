/**
 * Capacidad de las formas comparadas ("Comparar por") y de su reparto entre gráfico y tabla, para quien pregunta desde
 * el editor: la lista "Forma" y el control de reparto. Es la otra mitad de la tabla de capacidad por tipo
 * (`modelo/capacidadDeTipos.ts`).
 *
 * No trae ningún límite propio. Lee la regla de `escenas/formaComparada.ts` (`automatica`, `verComo`, `causaDe`) y la
 * de `reparto/reparto.ts` (`motivoSinReparto`), sin copiarlas: la frase que devuelve es la misma que escriben ellas
 * ("Hasta 4 grupos.", "No caben en este ancho.").
 *
 * Archivo puro.
 */

import { automatica, causaDe, verComo, type ContextoDeForma, type FormaDeComparar, type FormaDibujada, type TipoDeComparar } from "../../escenas/formaComparada";
import { motivoSinReparto, type Reparto } from "./reparto/reparto";

export type CapacidadDeForma = { cabe: boolean; causa: string | null };

// El mapa de calor derecho y el girado son la misma forma para quien pregunta: la regla elige la orientación.
const sinGiro = (f: FormaDeComparar | null) => (f === "calorGirado" ? "calor" : f);

/**
 * ¿La forma se puede en este gráfico y en este lugar? `causa` es la frase de la regla; una forma que el tipo no ofrece
 * dice que no es suya. La forma automática de un lugar siempre cabe: es la que la regla eligió.
 */
export function capacidadDeForma(forma: FormaDeComparar, contexto: ContextoDeForma): CapacidadDeForma {
  const auto = automatica(contexto);
  if (auto.forma !== null && sinGiro(auto.forma) === sinGiro(forma)) return { cabe: true, causa: null };
  const ofrecida = verComo(contexto).find((o) => sinGiro(o.forma) === sinGiro(forma));
  if (!ofrecida) return { cabe: false, causa: auto.forma === null && auto.causa ? auto.causa : "Este gráfico no se compara en esa forma." };
  return { cabe: ofrecida.causa === null, causa: ofrecida.causa };
}

/** La lista "Forma" de un gráfico comparado: cada forma que su tipo ofrece, con la causa por la que se apaga (o `null`). */
export function ofertaDeFormas(contexto: ContextoDeForma): { forma: FormaDeComparar; nombre: string; causa: string | null; automatica: boolean }[] {
  return verComo(contexto).map((o) => ({ forma: o.forma, nombre: o.nombre, causa: o.causa, automatica: o.auto }));
}

/** La misma causa de `formaComparada.ts`, para quien ya sabe qué forma de la lista pregunta. */
export const causaDeLaForma = causaDe;

/**
 * ¿El gráfico comparado admite ese reparto entre gráfico y tabla? "Gráfico" siempre; "Ambos" y "Tabla", solo donde la
 * forma tiene tabla al lado (`motivoSinReparto`).
 */
export function capacidadDeReparto(reparto: Reparto, forma: FormaDibujada | null | undefined, tipo: TipoDeComparar | null | undefined, nombresDeGrupos: readonly string[] = []): CapacidadDeForma {
  if (reparto === "grafico") return { cabe: true, causa: null };
  const causa = motivoSinReparto(forma, tipo, nombresDeGrupos);
  return { cabe: causa === null, causa };
}
