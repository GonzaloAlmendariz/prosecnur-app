/**
 * Visor del tablero publicado (plan de construcción, E1 y E8). Lee
 * `tablero.json`, `indice.json` y los datos del paquete, servido o abierto desde
 * el disco (`origenPaquete.ts`), y pinta la página con `PaginaRender`.
 *
 * La envoltura que ve el lector (cabecera con logos y casos, pestañas de página, entrada a los recorridos y
 * franja de los filtros) es la misma que la de la Vista previa de la app: sale de `tablero/envoltura/`, con su
 * única hoja de estilos (contrato `envolturaUnica.contract.test.ts`). El visor no declara una envoltura propia.
 * El recorrido abierto ocupa el lugar de la página (`RecorridoDelVisor`, etapa E7).
 *
 * Lee la página y el filtro de su propia dirección (`?pagina=p1&filtro=E2_sex:1`,
 * ADR 0151 §9) y la reescribe al filtrar o cambiar de página, sin enrutador. Un
 * recorrido abierto suma `recorrido`, `escena` y, al presentar, `presentar=1`.
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { ColumnasDeRejilla, FiltroActivo, Resaltado } from "../features/dashboard/tablero/modelo/contratoVista";
import type { OrigenDeEscenas } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { baseDePagina, basePredeterminada, basesDeLosMapas, capasDe, rotulosDelBloque } from "../features/dashboard/tablero/modelo/bases";
import { columnasPorAncho } from "../features/dashboard/tablero/modelo/rejilla";
import type { Bloque, Filtro, Pagina } from "../features/dashboard/tablero/modelo/tipos";
import type { FiltroDeLaBarra } from "../features/dashboard/tablero/vista/BarraFiltros";
import { BarraFiltros } from "../features/dashboard/tablero/vista/BarraFiltros";
import { filtroPermitido } from "../features/dashboard/tablero/modelo/filtroConVarias";
import { fichasDeFiltros, FichasDeFiltros } from "../features/dashboard/tablero/envoltura/FichasDeFiltros";
import { PaginaRender, paginaLista, useCargasDeOrigen } from "../features/dashboard/tablero/vista/PaginaRender";
import { etiquetasDeCategorias } from "../features/dashboard/tablero/modelo/contratoVista";
import {
  abrirPaquete,
  basesDelPaquete,
  filtrosDeLaBarra,
  geoDelPaquete,
  imagenesDelPaquete,
  abiertoDesdeElDisco,
  lectorDelPaquete,
  origenDelPaquete,
  paginaConTerritorio,
  recursosDelDisco,
  recursosIncrustados,
  rutaDeGeo,
  type LectorDeArchivos,
  type PaqueteAbierto,
} from "./origenPaquete";
import { AccionesDelTablero } from "../features/dashboard/tablero/envoltura/AccionesDelTablero";
import { BuscarEnElTablero, conBuscar } from "../features/dashboard/tablero/envoltura/BuscarEnElTablero";
import { CabeceraDelTablero } from "../features/dashboard/tablero/envoltura/CabeceraDelTablero";
import { EntradaDeRecorridos } from "../features/dashboard/tablero/envoltura/EntradaDeRecorridos";
import { PestanasDelTablero } from "../features/dashboard/tablero/envoltura/PestanasDelTablero";
import type { GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import { tituloDelBloque } from "../features/dashboard/tablero/bloques/BloqueMarco";
import { enunciadoGuardado } from "../features/dashboard/tablero/bloques/partes";
import { esEnunciado, rotuloCorto } from "../features/dashboard/tablero/modelo/rotulos";
import { casosDelEstudioEnLaPagina } from "../features/dashboard/tablero/lector/publicado/casosDelLector";
import { fuentesDelConteo, textoDeCasosDelVisor, useCasosConFiltro, type CasosConFiltro } from "./casosConFiltroDelPaquete";
import { FichaDelResaltado } from "../features/dashboard/tablero/lector/publicado/FichaDelResaltado";
import { BotonPantallaCompleta } from "../features/dashboard/tablero/lector/publicado/PantallaCompleta";
import {
  accionDelClic,
  alternarFijado,
  fijadoTrasFiltrar,
  filtrosDeLaPagina,
  resaltadosDeLaPagina,
  textoDelResaltado,
  type Fijado,
} from "../features/dashboard/tablero/lector/publicado/Resaltado";
import { useClicDelLector } from "../features/dashboard/tablero/lector/publicado/useClicDelLector";
import { leerPermisos } from "../features/dashboard/tablero/lector/publicado/permisosDelLector";
import { atributosDeTema } from "../features/dashboard/tablero/lector/publicado/temaDelTablero";
import { casosDeLaBase, casosDelEstado, textoDelCampo } from "./estudioDelPaquete";
import { RecorridoDelVisor } from "./RecorridoDelVisor";
import { SalaDesdeLaPagina } from "./SalaDesdeLaPagina";
import { leerCompararDeDireccion, useCompararDelPaquete } from "./compararDelPaquete";
import { CompararPor } from "../features/dashboard/tablero/vista/CompararPor";
import { crearRecuerdoDeLaSala } from "./vivoDelPaquete";
import { bloqueParaLaSala, escenaDelBloque, type EscenaDeLaSala, type SalidaALaSala } from "../features/dashboard/tablero/vista/salaDesdeLaPagina";
import { useSalaSobreLaPagina } from "../features/dashboard/tablero/vista/useSalaSobreLaPagina";
import { VueltaALaEscena } from "../features/dashboard/tablero/vista/VueltaALaEscena";
import { escribirRecorridoEnDireccion, leerRecorridoDeDireccion, resolverRecorrido, type DireccionDelRecorrido } from "./recorridosDelVisor";

/** Id del panel de la página, que las pestañas controlan. */
export const ID_PANEL_DEL_VISOR = "visor-pagina";

/** Id de la pestaña de una página. */
export const idDePestana = (pagina: string) => `visor-pestana-${pagina}`;

/** Página, filtro y recorrido abierto de la dirección del visor. */
export function leerDireccion(busqueda: string): { pagina: string | null; filtro: Filtro[]; recorrido: DireccionDelRecorrido | null } {
  const q = new URLSearchParams(busqueda);
  const filtro = (q.get("filtro") ?? "")
    .split(",")
    .map((par) => par.split(":"))
    .filter((p): p is [string, string] => p.length === 2 && p[0] !== "" && p[1] !== "")
    .map(([variable, codigo]) => ({ variable, codigo }));
  // Varias opciones de un filtro llegan como pares repetidos; el tope de dos cuenta preguntas (`primerosFiltros`).
  return { pagina: q.get("pagina"), filtro, recorrido: leerRecorridoDeDireccion(busqueda) };
}

/**
 * Reescribe la dirección del visor sin recargar. Un navegador que no deja cambiarla en un documento abierto desde el
 * disco lanza un error: entonces la página, el filtro y el recorrido siguen en memoria y el visor sigue igual.
 */
export function reescribirDireccion(direccion: string, historial: Pick<History, "replaceState"> = window.history): void {
  try {
    historial.replaceState(null, "", direccion);
  } catch {
    // Sin dirección escrita solo se pierde el enlace a la vista actual; "Vistas guardadas" lo arma desde el estado.
  }
}

/** Dirección con la página, el filtro, la pregunta de "Comparar por" y, si hay uno abierto, el recorrido; sin otros parámetros. */
export function escribirDireccion(pagina: string, filtro: FiltroActivo, recorrido: DireccionDelRecorrido | null = null, comparar: string | null = null): string {
  const q = new URLSearchParams();
  q.set("pagina", pagina);
  if (filtro.length) q.set("filtro", filtro.map((f) => `${f.variable}:${f.codigo}`).join(","));
  if (comparar) q.set("comparar", comparar);
  escribirRecorridoEnDireccion(q, recorrido);
  return `?${q.toString()}`;
}

/**
 * Dirección del documento sin consulta ni ancla. Abierto desde el disco `location.origin` vale "null", así que el
 * enlace de una vista guardada se arma desde `href`.
 */
export function direccionSinConsulta(href: string): string {
  return href.replace(/[?#].*$/, "");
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

function useColumnas(): [RefObject<HTMLElement>, ColumnasDeRejilla] {
  const ref = useRef<HTMLElement>(null);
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

type Apertura =
  | { estado: "abriendo" }
  | { estado: "error"; mensaje: string }
  | { estado: "listo"; paquete: PaqueteAbierto; origen: OrigenDeEscenas; leer: LectorDeArchivos };

export function VisorApp({ base = document.baseURI }: { base?: string }) {
  const [apertura, setApertura] = useState<Apertura>({ estado: "abriendo" });
  useEffect(() => {
    const leer = lectorDelPaquete(base);
    abrirPaquete(leer)
      .then(async (abierto) => {
        // Las imágenes: las incrustadas del archivo HTML único o, desde el disco, sus copias `.js` (con data URI).
        const incrustadas = recursosIncrustados(document) ?? (abiertoDesdeElDisco(base) ? await recursosDelDisco(abierto.indice, base) : null);
        const paquete: PaqueteAbierto = { ...abierto, incrustadas };
        setApertura({ estado: "listo", paquete, origen: origenDelPaquete(leer, paquete.tablero), leer });
      })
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
  return <Lector paquete={apertura.paquete} origen={apertura.origen} leer={apertura.leer} />;
}

/**
 * Rótulo corto de una pregunta en el visor (ficha del resaltado, pie de una imagen): el del documento, el de la
 * barra de filtros o, si no es un filtro, el recorte del enunciado que un bloque de esa pregunta guardó (o su
 * título), como "Distrito" en "Resaltado: Distrito, Ate (Vitarte)" del prototipo.
 */
export function rotuloEnElVisor(rotulos: Readonly<Record<string, string>>, barra: readonly FiltroDeLaBarra[], pagina: Pagina | undefined, variable: string): string {
  const propio = rotulos[variable] ?? barra.find((f) => f.variable === variable)?.rotulo;
  if (propio) return esEnunciado(propio) ? rotuloCorto(propio) : propio;
  for (const b of pagina?.bloques ?? []) {
    if (!b.consulta?.variables.includes(variable)) continue;
    const enunciado = enunciadoGuardado(b, variable) ?? (b.consulta.variables.length === 1 ? (typeof b.aspecto.titulo === "string" ? b.aspecto.titulo : null) : null);
    if (enunciado?.trim()) return rotuloCorto(enunciado);
  }
  return "Pregunta";
}

function Lector({ paquete, origen, leer }: { paquete: PaqueteAbierto; origen: OrigenDeEscenas; leer: LectorDeArchivos }) {
  const { tablero } = paquete;
  const inicial = useMemo(() => leerDireccion(window.location.search), []);
  const [paginaId, setPaginaId] = useState<string | null>(inicial.pagina);
  const pagina: Pagina | undefined = tablero.paginas.find((p) => p.id === paginaId) ?? tablero.paginas[0];
  const imagenes = useMemo(() => imagenesDelPaquete(paquete.indice, paquete.incrustadas ?? null), [paquete.indice, paquete.incrustadas]);
  const declarados = tablero.cortes.variables;
  // La dirección puede traer varias opciones de un filtro (`filtro=dep:07,dep:15`): se respeta el tope de filtros y el de
  // opciones a la vez que trae el paquete; lo que pasa de ahí no tiene estado calculado y se descarta.
  const [filtro, setFiltro] = useState<FiltroActivo>(() =>
    filtroPermitido(inicial.filtro, declarados, {
      cruzarDos: tablero.cortes.cruzar_dos,
      estricta: tablero.proteccion === "estricta",
      topes: paquete.indice?.resumen.opciones_a_la_vez ?? {},
    }),
  );
  const [puntero, setPuntero] = useState<Resaltado>(null);
  const [fijado, setFijado] = useState<Fijado>(null);
  const [barra, setBarra] = useState<FiltroDeLaBarra[]>([]);
  // "Comparar por" (compararDelPaquete.ts): la pregunta de la dirección; se aplica solo sin filtro.
  const [comparar, setComparar] = useState<string | null>(() => leerCompararDeDireccion(window.location.search));
  // Un recorrido publicado aparte (dos entregables, 2026-12-18; `entrega` en indice.json) se abre siempre en ese
  // recorrido y no tiene tablero al que volver.
  const soloRecorrido = paquete.indice?.entrega?.recorrido ?? null;
  // Recorrido abierto: el de la dirección, resuelto contra el documento (uno que no está abre el primero).
  const [dirRecorrido, setDirRecorrido] = useState<DireccionDelRecorrido | null>(() => {
    const pedido = soloRecorrido ? { recorrido: soloRecorrido, escena: inicial.recorrido?.escena ?? null, presentar: inicial.recorrido?.presentar ?? false } : inicial.recorrido;
    return pedido ? (resolverRecorrido(tablero, pedido)?.direccion ?? null) : null;
  });
  const abierto = dirRecorrido ? resolverRecorrido(tablero, dirRecorrido) : null;
  const [recorridoListo, setRecorridoListo] = useState(false);
  const [contenedor, columnas] = useColumnas();
  const paginaRef = useRef<HTMLDivElement>(null);
  const reducido = useMovimientoReducido();
  // Contornos del mapa: `undefined` mientras se leen, `null` si el paquete no los trae.
  const [geo, setGeo] = useState<GeoDelTablero | null | undefined>(undefined);
  // La página lee las capas de su base (contrato E3, sección 15): su territorio, sus rótulos y sus listas.
  const bases = useMemo(() => basesDelPaquete(paquete), [paquete]);
  const basePagina = baseDePagina(tablero, pagina, bases.activa);
  const capas = useMemo(() => capasDe(tablero, basePagina), [tablero, basePagina]);
  const leerGeo = paginaConTerritorio(pagina) && capas.territorio !== null;
  const rutaGeo = rutaDeGeo(paquete.indice, basePagina);
  useEffect(() => {
    if (!leerGeo) return undefined;
    const control = new AbortController();
    geoDelPaquete(leer, control.signal, rutaGeo).then((g) => {
      if (!control.signal.aborted) setGeo(g);
    });
    return () => control.abort();
  }, [leer, leerGeo, rutaGeo]);
  // Un mapa de otra base se dibuja con los contornos de la suya (`geo_<código>`), no con los de la página.
  const [geoDeOtras, setGeoDeOtras] = useState<{ clave: string; geo: Record<string, GeoDelTablero | null> } | null>(null);
  const otras = basesDeLosMapas(tablero, pagina, bases.activa).filter((b) => capasDe(tablero, b).territorio !== null);
  const claveDeOtras = otras.length ? JSON.stringify(otras.map((b) => [b, rutaDeGeo(paquete.indice, b)])) : "";
  useEffect(() => {
    if (!claveDeOtras) return undefined;
    const control = new AbortController();
    const pares = JSON.parse(claveDeOtras) as [string, string][];
    void Promise.all(pares.map(([, ruta]) => geoDelPaquete(leer, control.signal, ruta))).then((geos) => {
      if (!control.signal.aborted) setGeoDeOtras({ clave: claveDeOtras, geo: Object.fromEntries(pares.map(([b], i) => [b, geos[i] ?? null])) });
    });
    return () => control.abort();
  }, [leer, claveDeOtras]);
  const basesDeLaPagina = useMemo(() => {
    if (!claveDeOtras) return bases;
    const leidas = geoDeOtras?.clave === claveDeOtras ? geoDeOtras.geo : {};
    return { ...bases, geo: Object.fromEntries((JSON.parse(claveDeOtras) as [string, string][]).map(([b]) => [b, leidas[b]])) };
  }, [bases, claveDeOtras, geoDeOtras]);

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

  // La dirección lleva el recorrido ya resuelto: al abrirlo, su primera escena.
  const { recorrido: rEscrito = null, escena: lEscrita = null, presentar: pEscrito = false } = abierto?.direccion ?? {};
  useEffect(() => {
    const dir = rEscrito ? { recorrido: rEscrito, escena: lEscrita, presentar: pEscrito } : null;
    if (pagina) reescribirDireccion(escribirDireccion(pagina.id, filtro, dir, comparar));
  }, [pagina, filtro, rEscrito, lEscrita, pEscrito, comparar]);
  const abrirRecorrido = useCallback((id: string) => {
    setRecorridoListo(false);
    setDirRecorrido({ recorrido: id, escena: null, presentar: false });
    window.scrollTo?.(0, 0);
  }, []);
  const volverAlTablero = useCallback(() => {
    setDirRecorrido(null);
    window.scrollTo?.(0, 0);
  }, []);

  // El tema también va en la raíz del documento: con el tablero más corto que la ventana, o al final del
  // desplazamiento, el fondo del documento seguía claro bajo el cuerpo.
  // Con el formato y la paleta, que cambian el fondo (`lector/publicado/formatos.css`).
  const atributosDeLaRaiz = JSON.stringify(atributosDeTema(tablero.tema));
  useEffect(() => {
    const raiz = document.documentElement;
    const atributos = Object.entries(JSON.parse(atributosDeLaRaiz) as Record<string, string>);
    for (const [nombre, valor] of atributos) raiz.setAttribute(nombre, valor);
    return () => {
      for (const [nombre] of atributos) raiz.removeAttribute(nombre);
    };
  }, [atributosDeLaRaiz]);

  // Otra página: lo resaltado y lo señalado eran de los bloques de la anterior.
  const tituloDeBusqueda = useCallback((p: Pagina, b: Bloque) => tituloDelBloque(b, rotulosDelBloque(tablero, p, b, bases.activa)), [tablero, bases.activa]);
  const elegirPagina = useCallback((id: string) => {
    setPaginaId(id);
    setFijado(null);
    setPuntero(null);
  }, []);

  // Un filtro por la pregunta resaltada suelta el resaltado (las mismas reglas que la app).
  useEffect(() => {
    setFijado((f) => fijadoTrasFiltrar(f, filtro));
  }, [filtro]);

  const paginaVacia: Pagina = useMemo(() => ({ id: "", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] }), []);
  const categorias = useMemo(() => etiquetasDeCategorias(barra), [barra]);
  const rotulo = useCallback((variable: string) => rotuloEnElVisor(capas.rotulos, barra, pagina, variable), [capas.rotulos, barra, pagina]);
  const cmp = useCompararDelPaquete({ tablero, indice: paquete.indice, pagina, leer, filtro, comparar, rotulo });
  const categoria = useCallback((variable: string, codigo: string) => categorias[variable]?.[codigo] ?? null, [categorias]);
  const enPalabras = useCallback((f: Filtro) => [rotulo(f.variable), categoria(f.variable, f.codigo)].filter(Boolean).join(", "), [rotulo, categoria]);

  // Clic en una categoría: resalta o, si el bloque lo declara, filtra a otros bloques.
  const alClic = useCallback(
    (origenId: string, cat: NonNullable<Resaltado>, conModificador: boolean) => {
      const bloque = pagina?.bloques.find((b) => b.id === origenId);
      // Sin el permiso de resaltar (grupo Lector del inspector), el clic en el bloque no fija nada.
      if (!bloque || !pagina || !leerPermisos(bloque.interaccion).resaltar) return;
      const r = alternarFijado(fijado, cat, origenId, accionDelClic(bloque, pagina, conModificador), filtro);
      setFijado(r.fijado);
      if (r.filtro !== filtro) setFiltro(r.filtro);
    },
    [pagina, fijado, filtro],
  );
  useClicDelLector(paginaRef, puntero, alClic);

  const filtros = useMemo(
    () => (pagina ? filtrosDeLaPagina(pagina, filtro, fijado, declarados, (b) => tituloDelBloque(b, rotulosDelBloque(tablero, pagina, b, bases.activa)), rotulo) : { porBloque: {}, notas: {} }),
    [pagina, filtro, fijado, declarados, tablero, bases.activa, rotulo],
  );
  const resaltados = useMemo(() => (pagina ? resaltadosDeLaPagina(pagina, fijado, puntero, filtro) : {}), [pagina, fijado, puntero, filtro]);

  // Los bloques que el clic filtra se piden con su propio filtro (todos llevan el mismo: el del lector más el clic).
  // `claveDelClic` resume el conjunto: con los mismos bloques no se vuelve a pedir.
  const claveDelClic = Object.keys(filtros.porBloque).join("|");
  const filtroDelClic = claveDelClic ? filtros.porBloque[claveDelClic.split("|")[0]] : filtro;
  const paginaDelClic: Pagina = useMemo(() => {
    const ids = claveDelClic ? claveDelClic.split("|") : [];
    return pagina && ids.length ? { ...pagina, bloques: pagina.bloques.filter((b) => ids.includes(b.id)) } : paginaVacia;
  }, [pagina, claveDelClic, paginaVacia]);
  const cargasBase = useCargasDeOrigen(origen, pagina ?? paginaVacia, filtro);
  const cargasDelClic = useCargasDeOrigen(origen, paginaDelClic, filtroDelClic);
  const cargas = useMemo(() => ({ ...cargasBase, ...cargasDelClic }), [cargasBase, cargasDelClic]);

  // Casos del estudio bajo el título: los del índice (`resumen.casos` o los de la base de la página; contrato E3,
  // 16.2), con o sin filtro y aunque la página no tenga un bloque de conteo. Un paquete anterior no los trae:
  // entonces los del bloque de conteo de la página sin filtro y, con un filtro activo, el último leído de esa base.
  const predeterminada = basePredeterminada(tablero);
  const delIndice = casosDeLaBase(paquete.estudio, basePagina, predeterminada);
  const delIndicePredeterminada = casosDeLaBase(paquete.estudio, bases.activa ?? predeterminada, predeterminada);
  const leidos = casosDelEstudioEnLaPagina(pagina, cargas);
  const [casosPorBase, setCasosPorBase] = useState<Readonly<Record<string, number>>>({});
  useEffect(() => {
    if (leidos !== null) setCasosPorBase((antes) => (antes[basePagina] === leidos ? antes : { ...antes, [basePagina]: leidos }));
  }, [leidos, basePagina]);
  const casosDelEstudio = delIndice ?? leidos ?? casosPorBase[basePagina] ?? null;
  // Casos con el filtro: los del índice (`casos_por_estado`). Un paquete anterior no los trae: entonces los del
  // conteo de esta página o, si no tiene, los del mismo estado de otra página de su base.
  const delEstado = filtro.length ? casosDelEstado(paquete.estudio, filtro, basePagina, predeterminada) : undefined;
  const fuentesDelFiltro = useMemo(
    () => (pagina && delEstado === undefined ? fuentesDelConteo(tablero, paquete.indice, pagina, basePagina, bases.activa ?? null, filtro) : []),
    [tablero, paquete.indice, pagina, basePagina, bases.activa, filtro, delEstado],
  );
  const prestado = useCasosConFiltro(origen, fuentesDelFiltro, delEstado === undefined ? filtro : []);
  const conFiltro: CasosConFiltro = !filtro.length ? { estado: "sin_filtro" } : delEstado !== undefined ? { estado: "listo", casos: delEstado } : prestado;

  // Del tablero a la sala (prototipo del foco, `tablero.js`): "Foco" y "Presentar desde aquí" en cada bloque que una
  // escena encuadra. La sala se abre sobre la página; explorar el tablero vuelve a ella y conserva lo hecho.
  const { fuera, bajoLaSala } = useSalaSobreLaPagina(paginaRef);
  const [sala, setSala] = useState<(EscenaDeLaSala & { bloque: string; foco: boolean }) | null>(null);
  const [explorando, setExplorando] = useState<(EscenaDeLaSala & { bloque: string }) | null>(null);
  const [recuerdo] = useState(crearRecuerdoDeLaSala);
  const conSala = useMemo(() => new Set((pagina?.bloques ?? []).filter((b) => bloqueParaLaSala(tablero, b)).map((b) => b.id)), [tablero, pagina]);
  const abrirSala = useCallback(
    (bloque: string, foco: boolean) => {
      const desdeAqui = explorando && explorando.bloque === bloque ? explorando : null;
      const e = desdeAqui ?? escenaDelBloque(tablero, bloque, explorando);
      if (!e) return;
      // Otro bloque u otra escena: lo hecho en la sala era de la anterior.
      if (!desdeAqui) recuerdo.olvidar();
      setExplorando(null);
      setSala({ recorrido: e.recorrido, indice: e.indice, bloque, foco });
    },
    [tablero, explorando, recuerdo],
  );
  const aLaSala = useMemo((): SalidaALaSala | null => (conSala.size ? { ofrece: (b) => conSala.has(b.id), alFoco: (b) => abrirSala(b, true), alPresentar: (b) => abrirSala(b, false), fuera } : null), [conSala, abrirSala, fuera]);
  const recorridoDeLaSala = sala ? tablero.recorridos.find((r) => r.id === sala.recorrido) ?? null : null;
  const paginaBajoLaSala = useMemo(() => (sala ? bajoLaSala({ bloque: sala.bloque, foco: sala.foco }) : null), [sala, bajoLaSala]);

  if (!pagina) return <p className="visor-aviso">El tablero no tiene páginas.</p>;
  // Un resaltado no lleva ficha: se ve en los gráficos y se quita con otro clic. Solo un clic que filtra la muestra.
  const ficha = fijado && fijado.accion === "filtra" ? (
    <FichaDelResaltado
      texto={textoDelResaltado(rotulo(fijado.categoria.variable), categoria(fijado.categoria.variable, fijado.categoria.codigo), fijado.accion)}
      accion={fijado.accion}
      alQuitar={() => setFijado(null)}
      notas={Object.values(filtros.notas)}
    />
  ) : null;
  const titulo = tablero.identidad.titulo.trim();
  const textoDeCasos =
    casosDelEstudio !== null ? textoDeCasosDelVisor(casosDelEstudio, conFiltro, bases.varias ? (tablero.bases.rotulos[basePagina] ?? null) : null, filtro.map(enPalabras)) : null;
  return (
    // El tablero entero es la zona principal del documento (axe, landmark-one-main y region): la cabecera, las pestañas,
    // los filtros y la página quedan dentro. La página es el panel de su pestaña, que no puede ser a la vez `main`.
    <main
      className="tb-tablero visor"
      ref={contenedor}
      {...atributosDeTema(tablero.tema)}
      data-visor-estado={(abierto ? recorridoListo : paginaLista(pagina, cargas)) ? "listo" : "cargando"}
      data-visor-vista={abierto ? (abierto.direccion.presentar ? "presentacion" : "recorrido") : "tablero"}
    >
      <CabeceraDelTablero
        nivel={1}
        titulo={titulo || pagina.nombre}
        subtitulo={tablero.identidad.subtitulo || null}
        casos={conFiltro.estado !== "sin_filtro" ? textoDeCasos : null}
        elaboradoPor={tablero.identidad.elaborado_por || null}
        encargo={tablero.identidad.por_encargo_de || null}
        filtros={abierto ? null : <FichasDeFiltros fichas={fichasDeFiltros(barra, filtro)} alQuitar={(v) => setFiltro(filtro.filter((f) => f.variable !== v))} alQuitarTodos={() => setFiltro([])} />}
        campo={textoDelCampo(paquete.estudio)}
        logos={tablero.identidad.logos.filter((l) => imagenes[l.id]).map((l) => ({ id: l.id, src: imagenes[l.id], alt: l.alt }))}
        acciones={
          abierto ? null : (
            <AccionesDelTablero
              buscar={conBuscar(tablero.paginas) ? <BuscarEnElTablero paginas={tablero.paginas} tituloDe={tituloDeBusqueda} abrirPagina={elegirPagina} /> : undefined}
              pantalla={<BotonPantallaCompleta objetivo={contenedor} conRotulo />}
            />
          )
        }
      />
      {abierto ? (
        <RecorridoDelVisor
          key={abierto.recorrido.id}
          paquete={paquete}
          origen={origen}
          leer={leer}
          bases={bases}
          recorrido={abierto.recorrido}
          indice={abierto.indice}
          presentando={abierto.direccion.presentar}
          movimientoReducido={reducido}
          casos={delIndicePredeterminada ?? casosPorBase[bases.activa ?? basePagina] ?? (basePagina === (bases.activa ?? basePagina) ? leidos : null)}
          alCambiar={setDirRecorrido}
          alVolver={soloRecorrido ? undefined : volverAlTablero}
          alListo={setRecorridoListo}
        />
      ) : (
        <>
          <PestanasDelTablero
            paginas={tablero.paginas}
            activa={pagina.id}
            alElegir={elegirPagina}
            idDePestana={idDePestana}
            idDelPanel={ID_PANEL_DEL_VISOR}
            nombreSolo={titulo !== ""}
            extremo={<EntradaDeRecorridos recorridos={tablero.recorridos} alAbrir={abrirRecorrido} />}
          />
          <BarraFiltros
            filtros={barra}
            activo={filtro}
            cruzarDos={tablero.cortes.cruzar_dos}
            alCambiar={setFiltro}
            proteccion={tablero.proteccion}
            minimo={tablero.minimo_casos.suprimir}
            opcionesALaVez={paquete.indice?.resumen.opciones_a_la_vez ?? {}}
            resaltado={ficha}
            comparar={<CompararPor preguntas={cmp.preguntas} elegida={cmp.elegida} filtro={filtro} alElegir={setComparar} apagado={cmp.apagado} />}
          />
          <div
            id={ID_PANEL_DEL_VISOR}
            className="visor-pagina"
            ref={paginaRef}
            {...(tablero.paginas.length > 1 ? { role: "tabpanel", "aria-labelledby": idDePestana(pagina.id) } : { role: "region", "aria-label": pagina.nombre })}
          >
            {/* El nombre de la página como h2, solo para lectores: los títulos de los bloques son h3 y bajo el h1 del tablero
                saltaban un nivel (axe, heading-order). Sin título del tablero, el h1 ya es el nombre de la página. */}
            {titulo ? <h2 className="tb-solo-lector">{pagina.nombre}</h2> : null}
            <PaginaRender
              tablero={tablero}
              pagina={pagina}
              cargas={cargas}
              filtro={filtro}
              columnas={columnas}
              modo="lector"
              movimientoReducido={reducido}
              resaltado={puntero ?? fijado?.categoria ?? null}
              resaltados={resaltados}
              alResaltar={setPuntero}
              alCambiarFiltro={setFiltro}
              categorias={categorias}
              imagenes={imagenes}
              geo={leerGeo ? geo : null}
              listas={bases.listas?.[basePagina]}
              bases={basesDeLaPagina}
              aLaSala={aLaSala}
              comparacion={cmp.pagina}
            />
          </div>
          {sala && recorridoDeLaSala && paginaBajoLaSala ? (
            <SalaDesdeLaPagina
              paquete={paquete}
              origen={origen}
              leer={leer}
              bases={bases}
              recorrido={recorridoDeLaSala}
              indice={sala.indice}
              movimientoReducido={reducido}
              casos={delIndicePredeterminada ?? casosPorBase[bases.activa ?? basePagina] ?? null}
              pagina={paginaBajoLaSala}
              recuerdo={recuerdo}
              alCambiar={(i) => setSala((x) => (x && x.indice !== i ? { ...x, indice: i } : x))}
              alExplorar={(i) => {
                setExplorando({ recorrido: sala.recorrido, indice: i, bloque: sala.bloque });
                setSala(null);
              }}
              alTerminar={() => setSala(null)}
            />
          ) : null}
          {explorando && !sala ? <VueltaALaEscena escena={explorando.indice + 1} alVolver={() => abrirSala(explorando.bloque, false)} /> : null}
        </>
      )}
    </main>
  );
}
