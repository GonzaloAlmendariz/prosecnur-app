/**
 * Índice de las secciones de la biblioteca: un botón junto al buscador que abre la lista de secciones con cuántas
 * preguntas lista cada una. Elegir una la despliega y lleva la lista hasta ella; desde aquí también se pliegan o se
 * despliegan todas. Usa el menú del editor (`MenuFlotante`), con su teclado.
 */

import { memo, useCallback, useMemo, useRef, useState } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { ChevronsDownUp, ChevronsUpDown, ListTree } from "../../../../../vendor/lucide-react";
import type { RotulosDeBase, Territorio, VariableDeFuente } from "../../modelo/tipos";
import { MenuFlotante, type GrupoDeMenu } from "../MenuFlotante";
import { contextoDeClases } from "./clasesDePregunta";
import { gruposDePreguntas } from "./modeloBiblioteca";
import { useBibliotecaStore } from "./useBibliotecaStore";

/** Marca de cada sección en la lista, para llegar a ella desde el índice. */
export const SECCION_DE_LA_BIBLIOTECA = "data-tablero-bib-seccion";

/** Clave de una sección en el estado de la biblioteca y en su marca. */
export const claveDeSeccion = (id: string): string => id || "sin";

/** Lleva la lista hasta la sección: su cabecera queda arriba del cuerpo de la biblioteca. */
export function irALaSeccion(clave: string): void {
  useBibliotecaStore.getState().desplegar(clave);
  if (typeof document === "undefined") return;
  const destino = [...document.querySelectorAll<HTMLElement>(`[${SECCION_DE_LA_BIBLIOTECA}]`)].find((el) => el.getAttribute(SECCION_DE_LA_BIBLIOTECA) === clave);
  destino?.scrollIntoView({ block: "start" });
}

export type IndiceDeSeccionesProps = {
  variables: readonly VariableDeFuente[];
  excluidas: readonly string[];
  rotulos: RotulosDeBase;
  territorio: Pick<Territorio, "variable" | "nivel"> | null;
  busqueda: string;
};

export const IndiceDeSecciones = memo(function IndiceDeSecciones({ variables, excluidas, rotulos, territorio, busqueda }: IndiceDeSeccionesProps) {
  const clases = useBibliotecaStore((s) => s.clases);
  const plegadas = useBibliotecaStore((s) => s.plegadas);
  const boton = useRef<HTMLButtonElement | null>(null);
  const [lugar, setLugar] = useState<DOMRect | null>(null);
  const grupos = useMemo(
    () => gruposDePreguntas(variables, { excluidas, rotulos, territorio }, busqueda, { clases, contexto: contextoDeClases(variables, territorio) }),
    [variables, excluidas, rotulos, territorio, busqueda, clases],
  );
  const alCerrar = useCallback((devolverFoco: boolean) => {
    setLugar(null);
    if (devolverFoco) boton.current?.focus();
  }, []);
  const claves = grupos.map((g) => claveDeSeccion(g.id));
  const cuantasPlegadas = claves.filter((c) => plegadas[c]).length;
  // Con la búsqueda puesta todas las secciones están abiertas: lo que coincide se ve.
  const buscando = busqueda.trim() !== "";
  const menu: GrupoDeMenu[] = [
    {
      id: "secciones",
      rotulo: "Ir a una sección",
      opciones: grupos.map((g) => ({
        id: claveDeSeccion(g.id),
        texto: `${g.seccion} (${g.preguntas.length})`,
        alElegir: () => window.requestAnimationFrame(() => irALaSeccion(claveDeSeccion(g.id))),
      })),
    },
    {
      id: "plegar",
      opciones: [
        { id: "plegar", texto: "Plegar todas", icono: ChevronsDownUp, deshabilitada: buscando || cuantasPlegadas === claves.length, alElegir: () => useBibliotecaStore.getState().plegarTodas(claves) },
        { id: "desplegar", texto: "Desplegar todas", icono: ChevronsUpDown, deshabilitada: buscando || cuantasPlegadas === 0, alElegir: () => useBibliotecaStore.getState().desplegarTodas() },
      ],
    },
  ];
  return (
    <>
      <PulsoButton
        ref={boton}
        variant="icon"
        size="sm"
        className="tablero-bib-boton-guia tablero-bib-indice"
        aria-label="Secciones"
        title="Secciones"
        aria-haspopup="menu"
        aria-expanded={lugar !== null}
        disabled={grupos.length === 0}
        onClick={() => setLugar(lugar ? null : (boton.current?.getBoundingClientRect() ?? null))}
      >
        <ListTree size={15} aria-hidden="true" />
      </PulsoButton>
      {lugar ? <MenuFlotante lugar={lugar} ariaLabel="Secciones" grupos={menu} alCerrar={alCerrar} /> : null}
    </>
  );
});
