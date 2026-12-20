/**
 * Una lámina con sus cifras de R: pide las de su paso (`useCargasDeLamina`) y la dibuja
 * con `vista/Lamina`. La usan la tira, el escenario, la galería, el creador de recorridos y
 * la presentación.
 */

import { useEffect } from "react";

import type { EstiloRecorrido, Paso, Recorrido } from "../modelo/tipos";
import { Lamina, type ModoDeLamina } from "../vista/Lamina";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { useCargasDeLamina } from "./useCargasDeLamina";

export type LaminaConCifrasProps = {
  recorrido: Recorrido;
  paso: Paso;
  indice: number;
  modo: ModoDeLamina;
  estilo?: EstiloRecorrido;
  className?: string;
  /** Avisa si la lámina espera cifras (la readiness de la vista). */
  alCalcular?: (calculando: boolean) => void;
  /** Construcción por partes al presentar: se ve hasta esta parte. */
  hasta?: number;
  /** Sin movimiento (la copia para imprimir: una cifra a medio contar no se imprime). */
  sinMovimiento?: boolean;
  /** En el editor: una llamada se soltó en otro lugar. */
  alMoverAnotacion?: (id: string, dx: number, dy: number) => void;
};

export function LaminaConCifras({ recorrido, paso, indice, modo, estilo, className, alCalcular, hasta, sinMovimiento, alMoverAnotacion }: LaminaConCifrasProps) {
  const c = useContextoDeRecorridos();
  const { cargas, calculando } = useCargasDeLamina(c.tablero, c.guardado, paso, c.ficha, c.rotulo);
  useEffect(() => {
    alCalcular?.(calculando);
  }, [alCalcular, calculando]);
  return (
    <Lamina
      tablero={c.tablero}
      recorrido={recorrido}
      paso={paso}
      indice={indice}
      cargas={cargas}
      estudio={c.estudio}
      modo={modo}
      estilo={estilo}
      movimientoReducido={c.movimientoReducido || sinMovimiento === true}
      categorias={c.categorias}
      imagenes={c.imagenes}
      geo={c.geo}
      errorDeGeo={c.errorDeGeo}
      listas={c.listas}
      enunciados={c.enunciados}
      hasta={hasta}
      alMoverAnotacion={alMoverAnotacion}
      className={className}
    />
  );
}
