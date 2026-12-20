/**
 * Preguntas de la biblioteca, agrupadas por sección del cuestionario (prototipo aprobado,
 * `22-v14-maq-despues-biblioteca-variables`). Cada pregunta es una tarjeta (`TarjetaDePregunta`): un clic la elige y la
 * elegida ofrece "Agregar a la página", que añade su bloque con su tipo de partida al final; también se arrastra al
 * lienzo. El encabezado de una sección
 * con varias preguntas añade de una vez las que faltan (`SeccionDePreguntas`).
 *
 * Teclado: Tab llega a cada tarjeta; flecha abajo y arriba, Inicio y Fin recorren las tarjetas sin pasar por los
 * botones de sección; Enter o Espacio eligen la pregunta y Tab lleva a su botón de agregar.
 *
 * Lee del documento solo lo que usa (preguntas excluidas, rótulos, filtros, colores y las preguntas de la página
 * abierta) y lo pasa con la identidad de antes cuando no cambió: mover o retitular un bloque no vuelve a pintar las
 * tarjetas (`SeccionDePreguntas` y `TarjetaDePregunta` van con `memo`).
 */

import { memo, useCallback, useEffect, useMemo, type KeyboardEvent as EventoDeTeclado } from "react";
import { LayoutGrid, X } from "../../../../../vendor/lucide-react";
import { colorDeOpcion } from "../../bloques/colorDeOpcion";
import { useCapasVigentes } from "../../estado/baseVigente";
import { useBasesDeLaVista } from "../../estado/useBases";
import { EVENTOS_QUE_OLVIDAN_RESULTADOS } from "../../estado/useResultados";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { baseActivaDe, useTableroStore } from "../../estado/useTableroStore";
import { contextoDeBloque } from "../../modelo/contratoVista";
import type { NivelTerritorio, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { anadirBloque, anadirSeccion, declararTerritorioSiFalta } from "./accionesBiblioteca";
import { contextoDeClases, NOMBRE_DE_CLASE, preguntasEnOtrasPaginas } from "./clasesDePregunta";
import { olvidarDistribuciones } from "./distribuciones";
import { gruposDePreguntas, preguntasDeLaPagina, rotuloEnBiblioteca, rotulosDistintosEnBiblioteca, type SeccionALaPagina } from "./modeloBiblioteca";
import { claveDeSeccion } from "./IndiceDeSecciones";
import { SeccionDePreguntas } from "./SeccionDePreguntas";
import { useBibliotecaStore } from "./useBibliotecaStore";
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
const EN_NINGUNA: ReadonlyMap<string, string> = new Map();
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

export const BibliotecaPreguntas = memo(BibliotecaPreguntasSinMemo);

function BibliotecaPreguntasSinMemo({ tablero, variables, busqueda, alAnadir, alBorrarBusqueda, alBuscarEnBloques }: BibliotecaPreguntasProps) {
  const { excluidas, rotulos, territorio, base_datos } = useCapasVigentes(tablero);
  // Las capas que lee la lista: el objeto solo cambia si cambia alguna de ellas.
  const capas = useMemo(() => ({ excluidas, rotulos, territorio }), [excluidas, rotulos, territorio]);
  const bases = useBasesDeLaVista(tablero);
  // Las clases que se listan (los filtros de la cabecera) y lo que se lee de la base para reconocerlas.
  const clases = useBibliotecaStore((s) => s.clases);
  const contexto = useMemo(() => contextoDeClases(variables, territorio), [variables, territorio]);
  const filtroDeClase = useMemo(() => ({ clases, contexto }), [clases, contexto]);
  const grupos = useMemo(() => gruposDePreguntas(variables, capas, busqueda, filtroDeClase), [variables, capas, busqueda, filtroDeClase]);
  const activa = useTableroStore(baseActivaDe);
  // La página abierta en Diseño (la recuerda `TableroModulo`): sin ella no se sabe qué preguntas ya están.
  const abierta = useSeleccionStore((s) => s.ultimaPagina);
  const pagina = tablero.paginas.find((p) => p.id === abierta) ?? null;
  const leidasDeLaPagina = useMemo(() => (pagina ? preguntasDeLaPagina(tablero, pagina, activa) : null), [tablero, pagina, activa]);
  // El mismo conjunto mientras la página tenga las mismas preguntas: mover un bloque no lo cambia.
  const claveDeLaPagina = leidasDeLaPagina ? [...leidasDeLaPagina].sort().join("\n") : null;
  const enLaPagina = useMemo(() => leidasDeLaPagina, [claveDeLaPagina]);
  // Lo que ya usan las otras páginas: el mismo mapa mientras no cambie qué pregunta está en qué página.
  const leidasDeOtras = useMemo(() => (pagina ? preguntasEnOtrasPaginas(tablero, pagina, activa, preguntasDeLaPagina) : EN_NINGUNA), [tablero, pagina, activa]);
  const claveDeOtras = [...leidasDeOtras].map(([variable, nombre]) => `${variable}\t${nombre}`).sort().join("\n");
  const enOtrasPaginas = useMemo(() => leidasDeOtras, [claveDeOtras]);
  const buscado = busqueda.trim();

  // El color de cada opción es el que tendrá en sus gráficos (colores por lista).
  const contextoDeColor = useMemo(
    () => contextoDeBloque({ tablero, filtro: SIN_FILTRO, modo: "editor", movimientoReducido: true, pagina: pagina ?? undefined, bases }),
    [tablero, pagina, bases],
  );
  const { listas, paletas } = contextoDeColor;
  const colorDe = useCallback((variable: string, codigo: string | null) => colorDeOpcion({ listas, paletas }, variable, codigo), [listas, paletas]);
  const distintos = useMemo(() => rotulosDistintosEnBiblioteca(variables, capas), [variables, capas]);
  const rotuloDe = useCallback((v: VariableDeFuente) => distintos.get(v.variable) ?? rotuloEnBiblioteca(v, rotulos), [distintos, rotulos]);
  const paginaId = pagina?.id ?? null;
  const alAnadirSeccion = useCallback((s: SeccionALaPagina) => void (paginaId && anadirSeccion(paginaId, s)), [paginaId]);
  // La pregunta territorial del estudio añade su mapa; otra pregunta territorial queda declarada si el estudio no
  // tenía ninguna, y la tarjeta lleva a Datos, Territorio.
  const alMapa = useCallback(
    (v: VariableDeFuente, nivel: NivelTerritorio, declarada: boolean) => {
      if (!paginaId) return;
      if (declarada) anadirBloque(paginaId, "mapa_cobertura");
      else declararTerritorioSiFalta(paginaId, v.variable, nivel);
    },
    [paginaId],
  );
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
    const conClase = clases.length > 0;
    const quitarFiltro = { rotulo: clases.length === 1 ? "Quitar filtro" : "Quitar filtros", icono: <X size={14} aria-hidden="true" />, alIr: () => useBibliotecaStore.getState().quitarFiltros() };
    if (buscado) {
      return (
        <VacioDeBusqueda
          titulo={`Ninguna pregunta coincide con "${buscado}"`}
          descripcion={conClase ? `Filtro puesto: ${clases.map((c) => NOMBRE_DE_CLASE[c]).join(", ")}.` : "La búsqueda mira el rótulo, el enunciado, el código y la sección."}
          alBorrar={alBorrarBusqueda}
          otra={conClase ? quitarFiltro : { rotulo: "Buscar en Bloques", icono: <LayoutGrid size={14} aria-hidden="true" />, alIr: alBuscarEnBloques }}
        />
      );
    }
    return conClase ? (
      <VacioDeBusqueda titulo="Ninguna pregunta de esa clase" descripcion="Las preguntas excluidas en Datos no se listan." otra={quitarFiltro} />
    ) : (
      <VacioDeBusqueda titulo="El estudio no tiene preguntas para el tablero" descripcion="Las preguntas excluidas se revisan en Datos." />
    );
  }
  return (
    // Las flechas recorren las tarjetas desde el contenedor; cada tarjeta sigue siendo su propio botón.
    <div className="tablero-bib-grupos" data-qa-geometry-group="tablero/biblioteca/secciones" data-qa-geometry-contract="intrinsic" onKeyDown={recorrerTarjetas}>
      {grupos.map((g) => (
        <SeccionDePreguntas
          key={claveDeSeccion(g.id)}
          grupo={g}
          variables={variables}
          capas={capas}
          filtro={filtroDeClase}
          busqueda={busqueda}
          base={bases.varias ? base_datos : null}
          rotuloDe={rotuloDe}
          esFiltro={esFiltro}
          enLaPagina={enLaPagina}
          enOtrasPaginas={enOtrasPaginas}
          colorDe={colorDe}
          alAnadir={alAnadir}
          alAnadirSeccion={alAnadirSeccion}
          alMapa={paginaId ? alMapa : undefined}
        />
      ))}
    </div>
  );
}
