/**
 * Lienzo de Diseño (plan, etapa E2; prototipo aprobado, capturas
 * `22-v15-maq-lienzo-*` y `22-v17-maq-multiple`): la página como rejilla de 12
 * columnas donde los bloques se seleccionan, se arrastran, cambian de tamaño y se
 * editan con el teclado.
 *
 * La página se arma al ancho del lector (`zoom/escala.ts`, 1,200 px) y se muestra a
 * escala (auditoría del editor, E1 y E2): la forma de cada bloque en Diseño es la que
 * se publica. La hoja (`.tablero-lienzo-hoja`) mide la página por la escala y es lo
 * que desplaza el área; dentro, la página va con `transform: scale`. Los gestos
 * reciben pasos de pantalla (`escalarPasos`), y lo que no es de la página (regla,
 * guías, medida, avisos de límite) va en la capa de pantalla, sin escalar.
 *
 * Las filas miden siempre `REJILLA.fila` (E3): no crecen con el contenido, la rejilla
 * alinea siempre y un bloque que no cabe degrada su contenido dentro de su celda.
 *
 * Nada se escribe en el documento durante un gesto: el lienzo pinta la previa y, al
 * soltar, `fijarPosiciones` deja un solo paso de deshacer. Lo mismo con "Acomodar":
 * vista previa y un paso al aplicar. El dueño del scroll es el área del lienzo.
 */

import { DndContext, DragOverlay, MeasuringStrategy, type Modifier } from "@dnd-kit/core";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { EmptyState } from "../../../../components/States";
import { LayoutGrid, Search } from "../../../../vendor/lucide-react";
import { esMac } from "../../../../lib/teclado";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { componenteDe } from "../bloques/registro";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import { atributosDeTema } from "../lector/publicado/temaDelTablero";
import { AvisoDePrevia } from "./apariencia/AvisoDePrevia";
import { BotonFormato } from "./apariencia/BotonFormato";
import { useFundidoDeTema, useTemaALaVista } from "./apariencia/usePreviaDeApariencia";
import { usePestanaDelInspector } from "./inspector/usePestanaDelInspector";
import { FichasDeClic } from "./FichasDeClic";
import { contextosDePagina, type BasesDeLaVista, type CargaDeBloque, type ContextoDeBloque, type EtiquetasDeCategorias, type ListasDePreguntas } from "../modelo/contratoVista";
import { elDeAntes } from "../modelo/estables";
import type { GeoDelTablero } from "../modelo/geo";
import { CATALOGO } from "../modelo/catalogo";
import { fijarPosiciones, type Asa } from "../modelo/operaciones";
import { apartar, filasOcupadas, ordenDeLectura } from "../modelo/rejilla";
import type { Bloque, Pagina, Tablero } from "../modelo/tipos";
import {
  alinearSeleccion,
  borrarSeleccion,
  cambiarTipoDe,
  duplicarSeleccion,
  moverSeleccion,
  crecerBloque,
  pasarBloqueA,
  redimensionarSeleccion,
  titularBloque,
} from "./accionesDelEditor";
import { BotonAcomodar } from "./acomodar/BotonAcomodar";
import { cancelarAcomodo, useAcomodo } from "./acomodar/useAcomodo";
import { VistaPreviaAcomodo } from "./acomodar/VistaPreviaAcomodo";
import { SenalDeComposicion } from "./composicion/SenalDeComposicion";
import { CeldaFantasma } from "./arrastre/CeldaFantasma";
import { AUTODESPLAZAMIENTO_DEL_LIENZO } from "./arrastre/desplazamientoAlBorde";
import { useGuiaDelLienzo } from "./arrastre/useGuiaDelLienzo";
import { limiteGuardado, usePistaDelTirador } from "./limites/pistaDelTirador";
import { CapaDePantalla, type AvisoEnPantalla, type GestoEnPantalla } from "./zoom/CapaDePantalla";
import { ControlDeZoom } from "./zoom/ControlDeZoom";
import { AjustarAlto } from "./limites/AjustarAlto";
import { aireBajoLaPagina, ANCHO_DEL_LECTOR, escalaDelLienzo } from "./zoom/escala";
import { useZoomDelLienzo } from "./zoom/useZoomDelLienzo";
import { useAtajosDelLienzo, type AccionDeTeclado } from "./atajos";
import { buscarEnLaBiblioteca } from "./biblioteca/accionesBiblioteca";
import { abrirPestanaDelInspector } from "./inspector/usePestanaDelInspector";
import { BarraLienzo } from "./BarraLienzo";
import { BotonSinTerminar } from "./pendientes/BotonSinTerminar";
import { BotonPracticas } from "./practicas/BotonPracticas";
import { AtajosDelLienzo } from "./atajos-ayuda/AtajosDelLienzo";
import { BloqueEditable } from "./BloqueEditable";
import { altoDeRejilla, escalarPasos, pasosDeRejilla, rectDe, type Pasos, type Rect } from "./geometriaLienzo";
import { MarcoSeleccion, useMarcoSeleccion } from "./MarcoSeleccion";
import { MenuBloque } from "./MenuBloque";
import { TextoEnSitio } from "./TextoEnSitio";
import { anunciosDelArrastre, useArrastreLienzo, useVecinosQueCeden } from "./useArrastreLienzo";
import { useRedimensionar, type PropsDeAsa } from "./useRedimensionar";
import "./lienzo.css";

const CARGANDO: CargaDeBloque = { estado: "cargando" };
const SIN_FILTRO: readonly never[] = [];
/** Un clic que llega hasta este tiempo después de soltar un arrastre es parte del gesto. */
const CLIC_TRAS_SOLTAR_MS = 250;
/** La página se arma siempre al ancho del lector: sus pasos no cambian con la ventana. */
const PASOS_DE_PAGINA = pasosDeRejilla(ANCHO_DEL_LECTOR);
/** Filas libres al pie de la página: una en reposo, para soltar debajo; seis durante un gesto (prototipo). */
const AIRE = { reposo: 1, gesto: 6 } as const;
/** El bloque que ocupa el lugar de una pregunta en vuelo, mientras se acomoda la página a su alrededor. */
const ID_GUIA = "__guia";
const sinFilas = (): number[] => [];
/** Al soltar, el fantasma llega a su celda en un gesto corto (el valor de partida de dnd-kit es 250 ms). */
const AL_SOLTAR = { duration: 140, easing: "cubic-bezier(0.2, 0, 0, 1)" } as const;
/** Constante: con un objeto nuevo en cada render dnd-kit vuelve a pintar todos los bloques arrastrables. */
const MEDICION = { droppable: { strategy: MeasuringStrategy.WhileDragging } } as const;
const medidaDe = (b: Pick<Bloque, "posicion">) => `${b.posicion.ancho} × ${b.posicion.alto}`;

/** Rectángulo de un bloque en la rejilla, por layout: no incluye el transform de un vecino que se desliza. */
function rectDeNodo(el: HTMLElement): Rect {
  return { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
}

export type LienzoProps = {
  tablero: Tablero;
  pagina: Pagina;
  cargas: Readonly<Record<string, CargaDeBloque>>;
  categorias?: EtiquetasDeCategorias;
  /** Dirección de cada logo por su id, para el bloque Imagen. */
  imagenes?: Readonly<Record<string, string>>;
  /** Contornos de los mapas (`undefined` mientras se leen) y la causa si no llegaron. */
  geo?: GeoDelTablero | null;
  errorDeGeo?: string;
  /** Lista de opciones de cada pregunta, para los colores por lista. */
  listas?: ListasDePreguntas;
  bases?: BasesDeLaVista;
  movimientoReducido: boolean;
  /** Abre otra página del tablero (el botón de bloques sin terminar lleva al siguiente aunque esté en otra). */
  onPagina?: (id: string) => void;
};

/** Con `memo`: lo que cambia fuera del lienzo (la selección la lee él mismo) no lo vuelve a pintar. */
export const Lienzo = memo(LienzoSinMemo);

function LienzoSinMemo({ tablero, pagina, cargas, categorias, imagenes, geo, errorDeGeo, listas, bases, movimientoReducido, onPagina }: LienzoProps) {
  const seleccion = useSeleccionStore((s) => s.ids);
  const rejilla = useRef<HTMLDivElement | null>(null);
  /** Lienzo entero (barra y área): ahí valen Supr, flechas y Cmd o Ctrl D. */
  const lienzo = useRef<HTMLDivElement | null>(null);
  const area = useRef<HTMLDivElement | null>(null);
  const hoja = useRef<HTMLDivElement | null>(null);
  // Con la galería de formatos abierta, el lienzo es la vista previa: se pinta con el tema que se está probando.
  const temaALaVista = useTemaALaVista(tablero.tema);
  const fundido = useFundidoDeTema(temaALaVista, movimientoReducido);
  const nodos = useRef(new Map<string, HTMLElement>());
  /** Lo que mide el área por dentro, sin su relleno: decide la escala. */
  const [util, setUtil] = useState({ ancho: 0, alto: 0 });
  const [menu, setMenu] = useState<{ lugar: { x: number; y: number } | DOMRect } | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const soltadoEn = useRef(0);
  const enfocarTras = useRef<string | null>(null);

  // El área por dentro (sin relleno): decide la escala. Se mide al cambiar la ventana, no durante un gesto. El área
  // reserva el carril de su barra (`scrollbar-gutter`), así su ancho no cambia cuando aparece la barra.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return undefined;
    const medir = () => {
      const estilo = getComputedStyle(el);
      const ancho = el.clientWidth - Number.parseFloat(estilo.paddingLeft) - Number.parseFloat(estilo.paddingRight);
      const alto = el.clientHeight - Number.parseFloat(estilo.paddingTop) - Number.parseFloat(estilo.paddingBottom);
      setUtil((u) => (u.ancho === ancho && u.alto === alto ? u : { ancho, alto }));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const modoDeZoom = useZoomDelLienzo((s) => s.modo);
  const nivelDeZoom = useZoomDelLienzo((s) => s.nivel);
  const zoom = { modo: modoDeZoom, nivel: nivelDeZoom };
  const filasDeLaPagina = filasOcupadas(pagina.bloques);
  const medidas = {
    anchoUtil: util.ancho,
    altoUtil: util.alto,
    altoPagina: altoDeRejilla(Math.max(filasDeLaPagina, 1) + AIRE.reposo, PASOS_DE_PAGINA),
  };
  const escala = escalaDelLienzo(zoom, medidas);
  // Los gestos miden el puntero en la pantalla: reciben los pasos de la página a escala.
  const pasosRef = useRef<Pasos>(escalarPasos(PASOS_DE_PAGINA, escala));
  pasosRef.current = escalarPasos(PASOS_DE_PAGINA, escala);
  const escalaRef = useRef(escala);
  escalaRef.current = escala;
  const leerPasos = useCallback(() => pasosRef.current, []);
  // Las filas no crecen: todas miden lo que dicen los pasos.
  const leerFilas = sinFilas;
  // Una pregunta que se arrastra desde la biblioteca: la celda donde caerá.
  const guiaDePregunta = useGuiaDelLienzo(rejilla, pagina.bloques, leerPasos, leerFilas);
  const leerRects = useCallback(() => [...nodos.current].map(([id, el]) => ({ id, rect: rectDeNodo(el) })), []);

  // El contexto se arma con cada cambio del documento y casi nunca cambia: cada bloque recibe el de antes si es igual,
  // y así un bloque no se vuelve a dibujar porque se movió o se retituló otro.
  const contextosPrevios = useRef<ContextoDeBloque[]>([]);
  const contextoDe = useMemo(() => {
    const crear = contextosDePagina({ tablero, filtro: SIN_FILTRO, modo: "editor", movimientoReducido, pagina, categorias, imagenes, geo, errorDeGeo, listas, bases });
    return (b: Bloque) => elDeAntes(contextosPrevios.current, crear(b), 2);
  }, [tablero, movimientoReducido, pagina, categorias, imagenes, geo, errorDeGeo, listas, bases]);
  const tituloDe = useCallback((b: Bloque) => {
    const c = contextoDe(b);
    return tituloDelBloque(b, c.rotulos, c.listas);
  }, [contextoDe]);

  // Lo seleccionado que ya no está en la página (borrado, deshecho, otra página) sale de la selección.
  useEffect(() => {
    useSeleccionStore.getState().depurar(new Set(pagina.bloques.map((b) => b.id)));
  }, [pagina.bloques]);

  const pausar = () => useTableroStore.getState().pausarGuardado();
  const reanudar = () => useTableroStore.getState().reanudarGuardado();
  const escribirPosiciones = (previa: Bloque[], movido: string) => {
    const doc = useTableroStore.getState().documento;
    if (doc) useTableroStore.getState().editar(fijarPosiciones(doc, pagina.id, previa, movido));
  };

  const arrastre = useArrastreLienzo({
    bloques: pagina.bloques,
    seleccion,
    pasos: leerPasos,
    filas: leerFilas,
    alEmpezar: (principal) => {
      setMenu(null);
      if (!useSeleccionStore.getState().ids.includes(principal)) useSeleccionStore.getState().seleccionar(principal);
      pausar();
    },
    alSoltar: (previa, principal) => {
      soltadoEn.current = Date.now();
      escribirPosiciones(previa, principal);
      enfocarTras.current = principal;
      reanudar();
    },
    alTerminar: () => {
      soltadoEn.current = Date.now();
      reanudar();
    },
  });

  const redim = useRedimensionar({
    bloques: pagina.bloques,
    pasos: leerPasos,
    filas: leerFilas,
    alEmpezar: () => {
      setMenu(null);
      pausar();
    },
    alSoltar: (previa, id) => {
      soltadoEn.current = Date.now();
      escribirPosiciones(previa, id);
      reanudar();
    },
    alTerminar: () => {
      soltadoEn.current = Date.now();
      reanudar();
    },
  });

  const marcoSel = useMarcoSeleccion({
    rejilla,
    rects: leerRects,
    escala: () => escalaRef.current,
    seleccion: () => useSeleccionStore.getState().ids,
    alSeleccionar: (ids) => useSeleccionStore.getState().seleccionarVarios(ids),
    alSoltarSeleccion: () => useSeleccionStore.getState().seleccionar(null),
  });

  // La página con la pregunta en vuelo en su lugar: los vecinos ceden como al soltarla (`agregarBloque` los aparta igual).
  const conGuia = useMemo(() => {
    if (!guiaDePregunta) return null;
    const lugares = new Map(
      apartar([...pagina.bloques.map((b) => ({ id: b.id, posicion: b.posicion })), { id: ID_GUIA, posicion: guiaDePregunta }], [ID_GUIA]).map((x) => [x.id, x.posicion]),
    );
    return {
      guia: lugares.get(ID_GUIA) ?? guiaDePregunta,
      bloques: pagina.bloques.map((b) => ({ ...b, posicion: lugares.get(b.id) ?? b.posicion })),
    };
  }, [guiaDePregunta, pagina.bloques]);
  const acomodo = useAcomodo((s) => (s.previa && s.previa.paginaId === pagina.id ? s.previa.bloques : null));

  const activo = arrastre.arrastre?.principal ?? redim.redimension?.id ?? null;
  const visibles = arrastre.arrastre?.previa ?? redim.redimension?.previa ?? conGuia?.bloques ?? acomodo ?? pagina.bloques;
  const enGesto = activo !== null || conGuia !== null;
  const porId = useMemo(() => new Map(visibles.map((b) => [b.id, b])), [visibles]);
  // El orden del DOM es el de lectura de la página guardada: no cambia durante un gesto, y el Tab sigue la lectura.
  const orden = useMemo(() => ordenDeLectura(pagina.bloques).map((b) => b.id), [pagina.bloques]);
  const firma = visibles.map((b) => `${b.id}:${b.posicion.col}:${b.posicion.fila}:${b.posicion.ancho}:${b.posicion.alto}`).join("|");
  const excluir = useMemo(() => new Set(activo ? [activo] : []), [activo]);
  useVecinosQueCeden(nodos, firma, excluir, movimientoReducido);

  // Una vista previa de Acomodar se cierra si la página cambia (otra página, deshacer, un bloque nuevo).
  useEffect(() => {
    cancelarAcomodo();
  }, [pagina.id, pagina.bloques]);
  // Durante la vista previa la página no se edita: la hoja queda inerte y el foco está en la barra de Acomodar.
  useEffect(() => {
    const el = hoja.current;
    if (!el) return;
    if (acomodo) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }, [acomodo]);

  // Tras un cambio con el teclado o al soltar, el foco vuelve al bloque y queda a la vista.
  useLayoutEffect(() => {
    const id = enfocarTras.current;
    if (!id) return;
    enfocarTras.current = null;
    const el = nodos.current.get(id);
    if (!el) return;
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: "nearest", behavior: movimientoReducido ? "auto" : "smooth" });
  });

  const registrar = useCallback((id: string, el: HTMLElement | null) => {
    if (el) nodos.current.set(id, el);
    else nodos.current.delete(id);
  }, []);
  // Manejadores estables para cada bloque: con ellos `BloqueEditable` (memo) no se repinta con cada render del lienzo.
  const alSeleccionarBloque = useCallback((id: string, sumar: boolean) => {
    setMenu(null);
    useSeleccionStore.getState().seleccionar(id, { sumar });
  }, []);
  const alEnfocarBloque = useCallback((id: string) => {
    if (!useSeleccionStore.getState().ids.includes(id)) useSeleccionStore.getState().seleccionar(id);
  }, []);
  const alMenuDeBloque = useCallback((_id: string, lugar: { x: number; y: number } | DOMRect) => setMenu({ lugar }), []);
  const ignorarClic = useCallback(() => Date.now() - soltadoEn.current < CLIC_TRAS_SOLTAR_MS, []);
  // El gesto del asa se resuelve al usarla, con los bloques de ese momento.
  const asaVigente = useRef(redim.propsDeAsa);
  asaVigente.current = redim.propsDeAsa;
  const propsDeAsa = useCallback(
    (id: string, asa: Asa): PropsDeAsa => ({
      onPointerDown: (e) => asaVigente.current(id, asa).onPointerDown(e),
      onPointerMove: (e) => asaVigente.current(id, asa).onPointerMove(e),
      onPointerUp: (e) => asaVigente.current(id, asa).onPointerUp(e),
      onPointerCancel: (e) => asaVigente.current(id, asa).onPointerCancel(e),
    }),
    [],
  );

  const alAccion = (accion: AccionDeTeclado) => {
    const ids = useSeleccionStore.getState().ids;
    switch (accion.tipo) {
      case "deshacer":
        useTableroStore.getState().deshacer();
        return;
      case "rehacer":
        useTableroStore.getState().rehacer();
        return;
      case "soltar":
        useSeleccionStore.getState().seleccionar(null);
        return;
      case "borrar":
        borrarSeleccion(pagina.id);
        return;
      case "duplicar": {
        const nuevos = duplicarSeleccion(pagina.id);
        enfocarTras.current = nuevos[0] ?? null;
        return;
      }
      case "mover":
        if (moverSeleccion(pagina.id, accion.dx, accion.dy)) enfocarTras.current = ids[0] ?? null;
        return;
      case "redimensionar":
        if (redimensionarSeleccion(pagina.id, accion.dw, accion.dh)) enfocarTras.current = ids[0] ?? null;
        return;
    }
  };

  useAtajosDelLienzo(
    true,
    lienzo,
    () => ({
      conSeleccion: useSeleccionStore.getState().ids.length > 0,
      arrastrando: arrastre.arrastrando() || redim.redimensionando() || editando !== null,
      mac: esMac(),
    }),
    alAccion,
  );

  const seleccionados = useMemo(
    () => seleccion.map((id) => pagina.bloques.find((b) => b.id === id)).filter((b): b is Bloque => b !== undefined),
    [seleccion, pagina.bloques],
  );
  // Con la pestaña Interacción abierta y un solo bloque con datos elegido, cada otro bloque muestra sus fichas de clic.
  const pestanaDelInspector = usePestanaDelInspector((s) => s.pestana);
  const declarando =
    pestanaDelInspector === "interaccion" && seleccionados.length === 1 && seleccionados[0].consulta && activo === null ? seleccionados[0] : null;
  const filas = filasOcupadas(visibles);
  // Con las filas fijas, los rectángulos salen de las posiciones: la capa de pantalla no mide el DOM.
  const rectDeBloque = (b: Pick<Bloque, "posicion">): Rect => rectDe(b.posicion, PASOS_DE_PAGINA);
  const pistaVigente = usePistaDelTirador((s) => s.vigente);
  const gesto = ((): GestoEnPantalla | null => {
    const otrosQue = (fuera: ReadonlySet<string>) => visibles.filter((b) => !fuera.has(b.id)).map(rectDeBloque);
    if (arrastre.arrastre) {
      const b = porId.get(arrastre.arrastre.principal);
      if (!b) return null;
      return { rect: rectDeBloque(b), otros: otrosQue(new Set(arrastre.arrastre.ids)), medida: medidaDe(b), pista: null, forma: "hueco", conGuias: true };
    }
    if (redim.redimension) {
      const b = porId.get(redim.redimension.id);
      if (!b) return null;
      return { rect: rectDeBloque(b), otros: otrosQue(new Set([b.id])), medida: medidaDe(b), pista: redim.redimension.pista, forma: "tamano", conGuias: true };
    }
    if (conGuia) {
      return { rect: rectDeBloque({ posicion: conGuia.guia }), otros: otrosQue(new Set()), medida: medidaDe({ posicion: conGuia.guia }), pista: null, forma: "hueco", conGuias: true };
    }
    if (pistaVigente?.origen === "teclado") {
      const b = porId.get(pistaVigente.id);
      if (!b) return null;
      return { rect: rectDeBloque(b), otros: [], medida: medidaDe(b), pista: pistaVigente.pista, forma: "tamano", conGuias: false };
    }
    return null;
  })();
  // Un bloque guardado fuera de su límite lo dice al pie y ofrece su alternativa (E31). En reposo: durante un gesto o
  // una vista previa la página está en otro lugar.
  const avisos = useMemo<AvisoEnPantalla[]>(() => {
    if (enGesto || acomodo) return [];
    return pagina.bloques.flatMap((b) => {
      const l = limiteGuardado(b, cargas[b.id] ?? CARGANDO);
      if (!l) return [];
      return [{
        id: b.id,
        avisoId: `tablero-limite-${b.id}`,
        rect: rectDe(b.posicion, PASOS_DE_PAGINA),
        texto: l.texto,
        alternativa: l.alternativa ? { tipo: l.alternativa, rotulo: CATALOGO[l.alternativa].nombre.toLowerCase() } : null,
      }];
    });
  }, [enGesto, acomodo, pagina.bloques, cargas]);
  const avisoDe = useMemo(() => new Map(avisos.map((a) => [a.id, a])), [avisos]);
  const anuncios = useMemo(
    () => anunciosDelArrastre((id) => {
      const b = pagina.bloques.find((x) => x.id === id);
      return b ? tituloDe(b) : "";
    }),
    [pagina.bloques, tituloDe],
  );
  // El fantasma no sube por encima del área del lienzo (QA de E2, m9): su borde superior se queda en ella. Es el tope
  // también con la barra fundida en la fila de pestañas, que ya no está encima del área.
  const bajoLaBarra = useMemo<Modifier>(
    () => ({ transform, draggingNodeRect }) => {
      const tope = area.current;
      if (!tope || !draggingNodeRect) return transform;
      const limite = tope.getBoundingClientRect().top;
      const arriba = draggingNodeRect.top + transform.y;
      return arriba < limite ? { ...transform, y: transform.y + (limite - arriba) } : transform;
    },
    [],
  );
  const modificadores = useMemo(() => [bajoLaBarra], [bajoLaBarra]);

  // Un bloque recién agregado (biblioteca, duplicar) queda a la vista (QA de E2, m1). La selección la pone quien lo crea.
  const idsPrevios = useRef<Set<string> | null>(null);
  useLayoutEffect(() => {
    const actuales = new Set(pagina.bloques.map((b) => b.id));
    const previos = idsPrevios.current;
    idsPrevios.current = actuales;
    if (!previos) return;
    const nuevo = pagina.bloques.find((b) => !previos.has(b.id) && useSeleccionStore.getState().ids.includes(b.id));
    if (nuevo) nodos.current.get(nuevo.id)?.scrollIntoView?.({ block: "nearest", behavior: movimientoReducido ? "auto" : "smooth" });
  }, [pagina.bloques, movimientoReducido]);

  const bloqueEditado = editando ? porId.get(editando) ?? null : null;
  // La página mide sus filas y su aire al pie; vacía, lo justo para que su vacío se lea.
  const altoDeHoja = altoDeRejilla(Math.max(filas + (enGesto ? AIRE.gesto : AIRE.reposo), pagina.bloques.length ? 4 : 10), PASOS_DE_PAGINA);
  const tomado = arrastre.arrastre ? pagina.bloques.find((b) => b.id === arrastre.arrastre?.principal) ?? null : null;
  const Fantasma = tomado ? componenteDe(tomado.tipo) : null;

  return (
    <div ref={lienzo} className="tablero-lienzo-marco">
    <Panel noPadding className="tablero-lienzo" aria-label={`Lienzo de ${pagina.nombre || "la página"}`}>
      <BarraLienzo
        pagina={pagina}
        seleccion={seleccionados}
        titulo={tituloDe}
        alEditarTitulo={setEditando}
        alFormato={() => abrirPestanaDelInspector("formato")}
        alDuplicar={() => alAccion({ tipo: "duplicar" })}
        alBorrar={() => borrarSeleccion(pagina.id)}
        alAlinear={(a) => alinearSeleccion(pagina.id, a)}
        alMenu={(lugar) => setMenu({ lugar })}
        extremo={(
          <>
            <BotonSinTerminar tablero={tablero} pagina={pagina} onPagina={onPagina} />
            <BotonPracticas tablero={tablero} pagina={pagina} titulo={tituloDe} onPagina={onPagina} />
            <BotonAcomodar pagina={pagina} />
            <BotonFormato />
            <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
            <ControlDeZoom medidas={medidas} />
            <AtajosDelLienzo />
          </>
        )}
      />
      <div
        ref={area}
        className="tablero-lienzo-area"
        data-zoom={zoom.modo}
        data-desplaza-al-arrastrar=""
        {...atributosDeTema(temaALaVista)}
        {...fundido}
        {...marcoSel.propsDelArea}
      >
        <div
          ref={hoja}
          className="tablero-lienzo-hoja"
          style={{ width: `${ANCHO_DEL_LECTOR * escala}px`, height: `${altoDeHoja * escala}px` }}
        >
        <DndContext
          sensors={arrastre.sensores}
          accessibility={anuncios}
          measuring={MEDICION}
          autoScroll={AUTODESPLAZAMIENTO_DEL_LIENZO}
          {...arrastre.manejadores}
        >
          <div
            className="tb-pagina tablero-lienzo-pagina"
            data-modo="editor"
            data-movimiento={movimientoReducido ? "reducido" : undefined}
            style={{ width: `${ANCHO_DEL_LECTOR}px`, transform: `scale(${escala})` }}
          >
            <div
              ref={rejilla}
              className={`tablero-lienzo-rejilla${enGesto ? " is-arrastrando" : ""}${declarando ? " is-declarando" : ""}${acomodo ? " is-previa-acomodo" : ""}`}
              style={{
                "--tablero-col": `${PASOS_DE_PAGINA.col - PASOS_DE_PAGINA.separacion}px`,
                "--tablero-paso": `${PASOS_DE_PAGINA.col}px`,
                "--tablero-escala": String(escala),
                height: `${altoDeHoja}px`,
              } as CSSProperties}
              data-qa-geometry-group={`lienzo-${pagina.id}`}
              data-qa-geometry-contract="intrinsic"
              data-qa-geometry-capacity="owned"
            >
              {orden.map((id) => {
                const b = porId.get(id);
                if (!b) return null;
                const enRedimension = redim.redimension?.id === id;
                return (
                  <BloqueEditable
                    key={id}
                    bloque={b}
                    carga={cargas[id] ?? CARGANDO}
                    contexto={contextoDe(b)}
                    titulo={tituloDe(b)}
                    seleccionado={seleccion.includes(id)}
                    conAsas={seleccion.length === 1 && seleccion[0] === id && !arrastre.arrastre}
                    origen={arrastre.arrastre?.principal === id}
                    enGrupo={arrastre.arrastre !== null && arrastre.arrastre.principal !== id && arrastre.arrastre.ids.includes(id)}
                    redimensionando={enRedimension}
                    descritoPor={avisoDe.get(id)?.texto ? avisoDe.get(id)?.avisoId : undefined}
                    fueraDeLimite={avisoDe.has(id)}
                    editandoTitulo={editando === id}
                    registrar={registrar}
                    propsDeAsa={propsDeAsa}
                    alSeleccionar={alSeleccionarBloque}
                    alEnfocar={alEnfocarBloque}
                    alMenu={alMenuDeBloque}
                    alEditarTitulo={setEditando}
                    ignorarClic={ignorarClic}
                  />
                );
              })}
              {declarando ? <FichasDeClic origen={declarando} pagina={pagina} tablero={tablero} titulo={tituloDe} /> : null}
              {bloqueEditado ? (
                <div
                  className="tablero-celda-titulo"
                  style={{
                    gridColumn: `${bloqueEditado.posicion.col + 1} / span ${bloqueEditado.posicion.ancho}`,
                    gridRow: `${bloqueEditado.posicion.fila + 1} / span 1`,
                  }}
                >
                  <TextoEnSitio
                    valor={tituloDe(bloqueEditado)}
                    etiqueta="Título del bloque"
                    alGuardar={(t) => titularBloque(bloqueEditado.id, t)}
                    alTerminar={() => {
                      enfocarTras.current = bloqueEditado.id;
                      setEditando(null);
                    }}
                  />
                </div>
              ) : null}
              <CeldaFantasma guia={conGuia?.guia ?? null} />
              <MarcoSeleccion nodo={marcoSel.nodo} />
            </div>
          </div>
          <CapaDePantalla escala={escala} pasos={PASOS_DE_PAGINA} gesto={gesto} avisos={avisos} alPasar={pasarBloqueA} />
          {enGesto || acomodo ? null : (
            <AjustarAlto bloques={pagina.bloques} pasos={PASOS_DE_PAGINA} escala={escala} titulo={tituloDe} sinBoton={(id) => avisoDe.has(id) || editando === id} alAjustar={(id, filas) => crecerBloque(pagina.id, id, filas)} />
          )}
          <DragOverlay dropAnimation={movimientoReducido ? null : AL_SOLTAR} zIndex={1600} modifiers={modificadores}>
            {tomado && Fantasma ? (
              <div className="tablero-fantasma" aria-hidden="true">
                {/* El fantasma se arma al ancho de la página y se ve a la misma escala que el bloque. */}
                <div
                  className="tb-pagina tablero-fantasma-pagina"
                  style={{ width: `${rectDeBloque(tomado).width}px`, height: `${rectDeBloque(tomado).height}px`, transform: `scale(${escala})` }}
                >
                  <Fantasma bloque={tomado} carga={cargas[tomado.id] ?? CARGANDO} contexto={contextoDe(tomado)} resaltado={null} />
                </div>
                {arrastre.arrastre && arrastre.arrastre.ids.length > 1 ? (
                  <span className="tablero-fantasma-grupo">{`${arrastre.arrastre.ids.length} bloques`}</span>
                ) : null}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
        {pagina.bloques.length === 0 && !conGuia ? (
          // C3: la página sin bloques tiene su vacío dentro del lienzo, con la acción que lo llena. Va a la letra de la
          // interfaz, fuera de la página a escala.
          <div className="tablero-lienzo-vacio">
            <EmptyState
              icon={<LayoutGrid size={22} aria-hidden="true" />}
              title="Página sin bloques"
              hint="Cada pregunta de la biblioteca se añade como un gráfico."
              cta={(
                <PulsoButton variant="primary" size="sm" onClick={buscarEnLaBiblioteca}>
                  <Search size={14} aria-hidden="true" />
                  Buscar una pregunta
                </PulsoButton>
              )}
            />
          </div>
        ) : null}
        </div>
        {/* Aire bajo la página: se puede bajar más allá del último bloque y soltar ahí. Es del área, no de la página. */}
        {pagina.bloques.length ? <div className="tablero-lienzo-aire" aria-hidden="true" style={{ height: `${aireBajoLaPagina(util.alto)}px` }} /> : null}
        {pistaVigente?.origen === "teclado" && gesto ? (
          <span className="pulso-sr-only" role="status">{gesto.pista ? `${gesto.medida}. ${gesto.pista}` : gesto.medida}</span>
        ) : null}
      </div>
      <VistaPreviaAcomodo paginaId={pagina.id} />
      <AvisoDePrevia />
      <SenalDeComposicion tablero={tablero} pagina={pagina} titulo={tituloDe} baseActiva={bases?.activa} />
      {menu && seleccionados.length ? (
        <MenuBloque
          lugar={menu.lugar}
          bloques={seleccionados}
          alCerrar={(devolver) => {
            setMenu(null);
            if (devolver) enfocarTras.current = seleccionados[0]?.id ?? null;
          }}
          alEditarTitulo={setEditando}
          alFormato={() => abrirPestanaDelInspector("formato")}
          alCambiarTipo={cambiarTipoDe}
          alAlinear={(a) => alinearSeleccion(pagina.id, a)}
          alDuplicar={() => alAccion({ tipo: "duplicar" })}
          alBorrar={() => borrarSeleccion(pagina.id)}
        />
      ) : null}
    </Panel>
    </div>
  );
}
