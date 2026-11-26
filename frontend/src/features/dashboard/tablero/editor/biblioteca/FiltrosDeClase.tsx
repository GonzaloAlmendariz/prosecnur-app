/**
 * Filtro de la lista de preguntas por clase: una opción, varias opciones, escala o batería, numérica, territorial y
 * del marco o construidas (`clasesDePregunta.ts`).
 *
 * - `MenuDeClases`: el botón junto al buscador abre la lista de clases, cada una con su ícono, su nombre y cuántas
 *   preguntas tiene. Se pueden marcar varias y la lista de preguntas muestra las de cualquiera de ellas. Solo se
 *   ofrecen las clases que el estudio tiene. Usa el popover del kit con las filas del menú del editor.
 * - `ClasesActivas`: bajo el buscador, una ficha por clase marcada, con su x. Sin filtro no ocupa lugar.
 */

import { memo, useMemo } from "react";
import { ChipSeleccion } from "../../../../../components/ChipSeleccion";
import { Popover } from "../../../../../components/Popover";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Check, CircleDot, Filter, Hash, ListChecks, MapPin, SlidersHorizontal, Variable, type LucideIcon } from "../../../../../vendor/lucide-react";
import type { Territorio, VariableDeFuente } from "../../modelo/tipos";
import { CLASES_DE_PREGUNTA, contextoDeClases, cuentasPorClase, NOMBRE_DE_CLASE, type ClaseDePregunta } from "./clasesDePregunta";
import { useBibliotecaStore } from "./useBibliotecaStore";

export const ICONO_DE_CLASE: Readonly<Record<ClaseDePregunta, LucideIcon>> = {
  unica: CircleDot,
  multiple: ListChecks,
  escala: SlidersHorizontal,
  numerica: Hash,
  territorial: MapPin,
  construida: Variable,
};

export type FiltrosDeClaseProps = {
  variables: readonly VariableDeFuente[];
  excluidas: readonly string[];
  territorio: Pick<Territorio, "variable" | "nivel"> | null;
};

function useCuentas({ variables, excluidas, territorio }: FiltrosDeClaseProps) {
  return useMemo(() => cuentasPorClase(variables, excluidas, contextoDeClases(variables, territorio)), [variables, excluidas, territorio]);
}

const preguntas = (n: number) => (n === 1 ? "1 pregunta" : `${n} preguntas`);

export const MenuDeClases = memo(function MenuDeClases(props: FiltrosDeClaseProps) {
  const clases = useBibliotecaStore((s) => s.clases);
  const cuentas = useCuentas(props);
  const ofrecidas = CLASES_DE_PREGUNTA.filter((c) => cuentas[c] > 0 || clases.includes(c));
  // Con una sola clase en el estudio no hay nada que filtrar.
  if (ofrecidas.length < 2) return null;
  const rotulo = clases.length ? `Clase de pregunta, ${clases.length === 1 ? "1 filtro puesto" : `${clases.length} filtros puestos`}` : "Clase de pregunta";
  return (
    <Popover
      align="end"
      maxWidth={280}
      className="tablero-menu tablero-bib-menu-clases"
      ariaLabel="Clase de pregunta"
      trigger={
        <PulsoButton variant="icon" size="sm" className="tablero-bib-boton-guia" aria-label={rotulo} title="Clase de pregunta" data-activo={clases.length ? "si" : undefined}>
          <Filter size={15} aria-hidden="true" />
        </PulsoButton>
      }
    >
      <div className="tablero-menu-grupo" role="group" aria-label="Clase de pregunta">
        <span className="tablero-menu-rotulo" aria-hidden="true">Clase de pregunta</span>
        {ofrecidas.map((c) => {
          const Icono = ICONO_DE_CLASE[c];
          const activa = clases.includes(c);
          return (
            <button
              key={c}
              type="button"
              className="tablero-menu-opcion tablero-bib-opcion-clase"
              data-clase={c}
              aria-pressed={activa}
              aria-label={`${NOMBRE_DE_CLASE[c]}, ${preguntas(cuentas[c])}`}
              onClick={() => useBibliotecaStore.getState().filtrar(c, !activa)}
            >
              <Icono size={15} aria-hidden="true" />
              <span className="tablero-menu-texto">{NOMBRE_DE_CLASE[c]}</span>
              <span className="tablero-bib-opcion-cuenta">{cuentas[c]}</span>
              <Check size={14} aria-hidden="true" className="tablero-bib-opcion-marca" />
            </button>
          );
        })}
      </div>
    </Popover>
  );
});

export const ClasesActivas = memo(function ClasesActivas(props: FiltrosDeClaseProps) {
  const clases = useBibliotecaStore((s) => s.clases);
  const cuentas = useCuentas(props);
  if (!clases.length) return null;
  return (
    <div className="tablero-bib-clases" role="group" aria-label="Filtros puestos">
      {CLASES_DE_PREGUNTA.filter((c) => clases.includes(c)).map((c) => {
        const Icono = ICONO_DE_CLASE[c];
        const quitar = () => useBibliotecaStore.getState().filtrar(c, false);
        return (
          <ChipSeleccion
            key={c}
            className="tablero-bib-clase"
            data-clase={c}
            etiqueta={NOMBRE_DE_CLASE[c]}
            icono={<Icono size={12} />}
            cifra={cuentas[c]}
            activo
            onAlternar={quitar}
            onQuitar={quitar}
            etiquetaQuitar={`Quitar el filtro ${NOMBRE_DE_CLASE[c]}`}
          />
        );
      })}
    </div>
  );
});
