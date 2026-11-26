/**
 * Preguntas de la biblioteca, agrupadas por sección del cuestionario (prototipo aprobado,
 * `22-v14-maq-despues-biblioteca-variables`). Cada pregunta es una tarjeta (`TarjetaDePregunta`): la tarjeta entera
 * añade su bloque con su tipo de partida al final de la página y se arrastra al lienzo. El encabezado de una sección
 * con varias preguntas añade de una vez las que faltan (`SeccionDePreguntas`).
 *
 * Teclado: Tab llega a cada tarjeta; flecha abajo y arriba, Inicio y Fin recorren las tarjetas sin pasar por los
 * botones de sección; Enter o Espacio añaden la pregunta.
 */

import { useCallback, useEffect, useMemo, type KeyboardEvent as EventoDeTeclado } from "react";
import { LayoutGrid } from "../../../../../vendor/lucide-react";
import { colorDeOpcion } from "../../bloques/colorDeOpcion";
import { tieneVista } from "../../bloques/registro";
import { useCapasVigentes } from "../../estado/baseVigente";
import { useBasesDeLaVista } from "../../estado/useBases";
import { EVENTOS_QUE_OLVIDAN_RESULTADOS } from "../../estado/useResultados";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { baseActivaDe, useTableroStore } from "../../estado/useTableroStore";
import { contextoDeBloque } from "../../modelo/contratoVista";
import type { Tablero, VariableDeFuente } from "../../modelo/tipos";
import { anadirSeccion } from "./accionesBiblioteca";
import { olvidarDistribuciones } from "./distribuciones";
import { gruposDePreguntas, preguntasDeLaPagina, rotuloEnBiblioteca, rotulosDistintosEnBiblioteca, seccionALaPagina } from "./modeloBiblioteca";
import { SeccionDePreguntas } from "./SeccionDePreguntas";
import { VacioDeBusqueda } from "./VacioDeBusqueda";
import "./seccionEntera.css";

export type BibliotecaPreguntasProps = {
  tablero: Tablero;
  variables: readonly VariableDeFuente[];
  busqueda: string;
  alAnadir: (v: VariableDeFuente) => void;
  alBorrarBusqueda: () => void;
  alBuscarEnBloques: () => void;
};

const SIN_FILTRO: readonly never[] = [];
const TECLAS = new Set(["ArrowDown", "ArrowUp", "Home", "End"]);

/** Flechas, Inicio y Fin llevan el foco de una tarjeta a otra, también entre secciones. */
function recorrerTarjetas(e: EventoDeTeclado<HTMLDivElement>): void {
  if (!TECLAS.has(e.key) || e.altKey || e.metaKey || e.ctrlKey) return;
  const actual = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>(".tablero-bib-pregunta-accion") : null;
  if (!actual) return;
  const todas = [...e.currentTarget.querySelectorAll<HTMLElement>(".tablero-bib-pregunta-accion")];
  const i = todas.indexOf(actual);
  const destino = e.key === "Home" ? 0 : e.key === "End" ? todas.length - 1 : i + (e.key === "ArrowDown" ? 1 : -1);
  const siguiente = todas[Math.max(0, Math.min(todas.length - 1, destino))];
  if (!siguiente || siguiente === actual) return;
  e.preventDefault();
  siguiente.focus();
}

export function BibliotecaPreguntas({ tablero, variables, busqueda, alAnadir, alBorrarBusqueda, alBuscarEnBloques }: BibliotecaPreguntasProps) {
  const capas = useCapasVigentes(tablero);
  const bases = useBasesDeLaVista(tablero);
  const grupos = useMemo(() => gruposDePreguntas(variables, capas, busqueda), [variables, capas, busqueda]);
  const activa = useTableroStore(baseActivaDe);
  // La página abierta en Diseño (la recuerda `TableroModulo`): sin ella no se sabe qué preguntas ya están.
  const abierta = useSeleccionStore((s) => s.ultimaPagina);
  const pagina = tablero.paginas.find((p) => p.id === abierta) ?? null;
  const enLaPagina = useMemo(() => (pagina ? preguntasDeLaPagina(tablero, pagina, activa) : null), [tablero, pagina, activa]);
  const buscado = busqueda.trim();

  // El color de cada opción es el que tendrá en sus gráficos (colores por lista).
  const contexto = useMemo(
    () => contextoDeBloque({ tablero, filtro: SIN_FILTRO, modo: "editor", movimientoReducido: true, pagina: pagina ?? undefined, bases }),
    [tablero, pagina, bases],
  );
  const colorDe = useCallback((variable: string, codigo: string | null) => colorDeOpcion(contexto, variable, codigo), [contexto]);
  const distintos = useMemo(() => rotulosDistintosEnBiblioteca(variables, capas), [variables, capas]);
  const rotuloDe = useCallback((v: VariableDeFuente) => distintos.get(v.variable) ?? rotuloEnBiblioteca(v, capas.rotulos), [distintos, capas.rotulos]);
  const filtros = tablero.cortes.variables;
  const esFiltro = useCallback((variable: string) => filtros.includes(variable), [filtros]);

  // Otra base activa, otra configuración de Analítica u otra codificación: las distribuciones leídas ya no valen.
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    for (const evento of EVENTOS_QUE_OLVIDAN_RESULTADOS) window.addEventListener(evento, olvidarDistribuciones);
    return () => {
      for (const evento of EVENTOS_QUE_OLVIDAN_RESULTADOS) window.removeEventListener(evento, olvidarDistribuciones);
    };
  }, []);

  if (!grupos.length) {
    return buscado ? (
      <VacioDeBusqueda
        titulo={`Ninguna pregunta coincide con "${buscado}"`}
        descripcion="La búsqueda mira el enunciado, la sección y el tipo."
        alBorrar={alBorrarBusqueda}
        otra={{ rotulo: "Buscar en Bloques", icono: <LayoutGrid size={14} aria-hidden="true" />, alIr: alBuscarEnBloques }}
      />
    ) : (
      <VacioDeBusqueda titulo="El estudio no tiene preguntas para el tablero" descripcion="Revisa las preguntas excluidas en Datos." />
    );
  }
  return (
    // Las flechas recorren las tarjetas desde el contenedor; cada tarjeta sigue siendo su propio botón.
    <div className="tablero-bib-grupos" data-qa-geometry-group="tablero/biblioteca/secciones" data-qa-geometry-contract="intrinsic" onKeyDown={recorrerTarjetas}>
      {grupos.map((g) => (
        <SeccionDePreguntas
          key={g.id || "sin"}
          grupo={g}
          seccion={enLaPagina ? seccionALaPagina(g, variables, capas, busqueda, enLaPagina, tieneVista) : null}
          buscando={buscado !== ""}
          base={bases.varias ? capas.base_datos : null}
          rotuloDe={rotuloDe}
          esFiltro={esFiltro}
          enLaPagina={enLaPagina}
          colorDe={colorDe}
          alAnadir={alAnadir}
          alAnadirSeccion={(s) => pagina && anadirSeccion(pagina.id, s)}
        />
      ))}
    </div>
  );
}
