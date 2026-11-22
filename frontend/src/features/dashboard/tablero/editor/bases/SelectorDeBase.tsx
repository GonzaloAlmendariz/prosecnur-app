/**
 * Desplegable de bases del estudio (contrato E3, sección 15): el mismo desplegable de los roles del gráfico
 * (`SelectorDePregunta`), con cada base por su rótulo y sus casos. Una base que el estudio ya no tiene sale
 * apagada y lo dice.
 */

import { useEffect } from "react";
import { useBasesDelEstudio } from "../../estado/useBases";
import { useTableroStore } from "../../estado/useTableroStore";
import type { OpcionDePregunta } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { opcionesDeBases } from "./modeloDeBases";

export type SelectorDeBaseProps = {
  valor: string | undefined;
  alElegir: (base: string) => void;
  /** Nombre accesible: "Base de la página", "Base del gráfico". */
  etiqueta: string;
  /** Con texto, el disparador es un botón ("Cambiar"); sin él, un campo con el rótulo de la base elegida. */
  boton?: string;
  /** Opciones que van antes de las bases ("La de la página"). */
  antes?: readonly OpcionDePregunta[];
  /** Bases que no se ofrecen (las que el bloque ya compara). */
  sin?: readonly string[];
  disabled?: boolean;
};

export function SelectorDeBase({ valor, alElegir, etiqueta, boton, antes = [], sin = [], disabled }: SelectorDeBaseProps) {
  const bases = useBasesDelEstudio();
  const fuente = useTableroStore((s) => s.fuente);
  // Los casos de cada base se leen la primera vez que se muestra el desplegable de bases.
  const nombres = bases.lista.filter((b) => !b.faltante).map((b) => b.base_datos).join("\u0001");
  useEffect(() => {
    if (nombres) void useTableroStore.getState().asegurarBases(nombres.split("\u0001"));
  }, [nombres]);
  const opciones = [...antes, ...opcionesDeBases(bases.lista.filter((b) => !sin.includes(b.base_datos)), fuente)];
  return (
    <SelectorDePregunta
      valor={valor}
      opciones={opciones}
      alElegir={alElegir}
      ariaLabel={etiqueta}
      placeholder="Elegir una base"
      vacio="El estudio no tiene otra base"
      boton={boton}
      disabled={disabled}
    />
  );
}
