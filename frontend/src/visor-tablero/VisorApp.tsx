/**
 * Visor de humo del tablero publicado (plan de construcción, E1). Lee
 * `tablero.json` y los datos del paquete, y pinta una página con
 * `PaginaRender` y su barra de filtros. Las pestañas de página, la cabecera
 * completa y el resto del lector llegan en la etapa E8.
 *
 * Lee la página y el filtro de su propia dirección (`?pagina=p1&filtro=E2_sex:1`,
 * ADR 0151 §9) y la reescribe al filtrar, sin enrutador.
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { ColumnasDeRejilla, FiltroActivo, OrigenDeResultados, Resaltado } from "../features/dashboard/tablero/modelo/contratoVista";
import { columnasPorAncho } from "../features/dashboard/tablero/modelo/rejilla";
import type { Filtro, Pagina } from "../features/dashboard/tablero/modelo/tipos";
import { BarraFiltros, type FiltroDeLaBarra } from "../features/dashboard/tablero/vista/BarraFiltros";
import { PaginaRender, paginaLista, useCargasDeOrigen } from "../features/dashboard/tablero/vista/PaginaRender";
import { etiquetasDeCategorias } from "../features/dashboard/tablero/modelo/contratoVista";
import { abrirPaquete, filtrosDeLaBarra, lectorDelPaquete, origenDelPaquete, type PaqueteAbierto } from "./origenPaquete";

/** Página y filtro de la dirección del visor. */
export function leerDireccion(busqueda: string): { pagina: string | null; filtro: Filtro[] } {
  const q = new URLSearchParams(busqueda);
  const filtro = (q.get("filtro") ?? "")
    .split(",")
    .map((par) => par.split(":"))
    .filter((p): p is [string, string] => p.length === 2 && p[0] !== "" && p[1] !== "")
    .slice(0, 2)
    .map(([variable, codigo]) => ({ variable, codigo }));
  return { pagina: q.get("pagina"), filtro };
}

/** Dirección con la página y el filtro, sin otros parámetros. */
export function escribirDireccion(pagina: string, filtro: FiltroActivo): string {
  const q = new URLSearchParams();
  q.set("pagina", pagina);
  if (filtro.length) q.set("filtro", filtro.map((f) => `${f.variable}:${f.codigo}`).join(","));
  return `?${q.toString()}`;
}

function useMovimientoReducido(): boolean {
  const consulta = "(prefers-reduced-motion: reduce)";
  const [reducido, setReducido] = useState(() => window.matchMedia?.(consulta).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.(consulta);
    if (!m) return;
    const cambio = () => setReducido(m.matches);
    m.addEventListener("change", cambio);
    return () => m.removeEventListener("change", cambio);
  }, []);
  return reducido;
}

function useColumnas(): [RefObject<HTMLDivElement>, ColumnasDeRejilla] {
  const ref = useRef<HTMLDivElement>(null);
  const [columnas, setColumnas] = useState<ColumnasDeRejilla>(12);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setColumnas(columnasPorAncho(el.clientWidth));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, columnas];
}

type Apertura = { estado: "abriendo" } | { estado: "error"; mensaje: string } | { estado: "listo"; paquete: PaqueteAbierto; origen: OrigenDeResultados };

export function VisorApp({ base = document.baseURI }: { base?: string }) {
  const [apertura, setApertura] = useState<Apertura>({ estado: "abriendo" });
  useEffect(() => {
    const leer = lectorDelPaquete(base);
    abrirPaquete(leer)
      .then((paquete) => setApertura({ estado: "listo", paquete, origen: origenDelPaquete(leer, paquete.tablero) }))
      .catch((e: unknown) => setApertura({ estado: "error", mensaje: e instanceof Error ? e.message : "No se pudo abrir el tablero." }));
  }, [base]);
  if (apertura.estado === "abriendo") return <p className="visor-aviso" aria-busy="true">Abriendo el tablero</p>;
  if (apertura.estado === "error") {
    return (
      <p className="visor-aviso" role="alert">
        No se pudo abrir el tablero. {apertura.mensaje}
      </p>
    );
  }
  return <Lector paquete={apertura.paquete} origen={apertura.origen} />;
}

function Lector({ paquete, origen }: { paquete: PaqueteAbierto; origen: OrigenDeResultados }) {
  const { tablero } = paquete;
  const inicial = useMemo(() => leerDireccion(window.location.search), []);
  const pagina: Pagina | undefined = tablero.paginas.find((p) => p.id === inicial.pagina) ?? tablero.paginas[0];
  const declarados = tablero.cortes.variables;
  const [filtro, setFiltro] = useState<FiltroActivo>(() =>
    inicial.filtro.filter((f) => declarados.includes(f.variable)).slice(0, tablero.cortes.cruzar_dos ? 2 : 1),
  );
  const [resaltado, setResaltado] = useState<Resaltado>(null);
  const [barra, setBarra] = useState<FiltroDeLaBarra[]>([]);
  const [contenedor, columnas] = useColumnas();
  const reducido = useMovimientoReducido();

  useEffect(() => {
    if (!pagina) return;
    const control = new AbortController();
    origen
      .resultadosDePagina(pagina, [], control.signal)
      .then((sinFiltro) => {
        if (!control.signal.aborted) setBarra(filtrosDeLaBarra(paquete, sinFiltro, pagina));
      })
      .catch(() => {
        if (!control.signal.aborted) setBarra(filtrosDeLaBarra(paquete, {}, pagina));
      });
    return () => control.abort();
  }, [origen, paquete, pagina]);

  useEffect(() => {
    if (pagina) window.history.replaceState(null, "", escribirDireccion(pagina.id, filtro));
  }, [pagina, filtro]);

  const paginaVacia: Pagina = useMemo(() => ({ id: "", nombre: "", icono: "", filtro: null, bloques: [] }), []);
  const cargas = useCargasDeOrigen(origen, pagina ?? paginaVacia, filtro);
  const categorias = useMemo(() => etiquetasDeCategorias(barra), [barra]);

  if (!pagina) return <p className="visor-aviso">El tablero no tiene páginas.</p>;
  return (
    <div className="tb-tablero visor" ref={contenedor} data-visor-estado={paginaLista(pagina, cargas) ? "listo" : "cargando"}>
      <header className="visor-cabecera">
        <h1>{tablero.identidad.titulo || pagina.nombre}</h1>
        {tablero.identidad.subtitulo ? <p>{tablero.identidad.subtitulo}</p> : null}
      </header>
      <BarraFiltros filtros={barra} activo={filtro} cruzarDos={tablero.cortes.cruzar_dos} alCambiar={setFiltro} proteccion={tablero.proteccion} minimo={tablero.minimo_casos.suprimir} />
      <main className="visor-pagina" aria-label={pagina.nombre}>
        <PaginaRender
          tablero={tablero}
          pagina={pagina}
          cargas={cargas}
          filtro={filtro}
          columnas={columnas}
          modo="lector"
          movimientoReducido={reducido}
          resaltado={resaltado}
          alResaltar={setResaltado}
          alCambiarFiltro={setFiltro}
          categorias={categorias}
        />
      </main>
    </div>
  );
}
