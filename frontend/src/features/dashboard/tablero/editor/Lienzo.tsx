/**
 * Lienzo de Diseño (plan, etapa E2; prototipo aprobado, capturas
 * `22-v15-maq-lienzo-*` y `22-v17-maq-multiple`): la página como rejilla de 12
 * columnas donde los bloques se seleccionan, se arrastran, cambian de tamaño y se
 * editan con el teclado.
 *
 * En el editor la rejilla tiene siempre 12 columnas; el reacomodo a 6 y 1 columnas es
 * de la Vista previa. Las filas miden al menos `REJILLA.fila` y crecen con el
 * contenido, como en la vista del lector: un bloque nunca pisa su propio pie ni al
 * vecino. Por eso los gestos leen los altos de fila al empezar (`filasMedidas`).
 *
 * Nada se escribe en el documento durante un gesto: el lienzo pinta la previa y, al
 * soltar, `fijarPosiciones` deja un solo paso de deshacer. El dueño del scroll es la
 * página (`PageFrame`); el lienzo crece con sus bloques y deja aire al final.
 */

import { CeldaFantasma } from "./arrastre/CeldaFantasma";
import { useGuiaDelLienzo } from "./arrastre/useGuiaDelLienzo";
import { DndContext, DragOverlay, MeasuringStrategy, type Modifier } from "@dnd-kit/core";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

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
import { usePestanaDelInspector } from "./inspector/usePestanaDelInspector";
import { FichasDeClic } from "./FichasDeClic";
import { contextosDePagina, type BasesDeLaVista, type CargaDeBloque, type EtiquetasDeCategorias, type ListasDePreguntas } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import { fijarPosiciones } from "../modelo/operaciones";
import { filasOcupadas, ordenDeLectura } from "../modelo/rejilla";
import type { Bloque, Pagina, Tablero } from "../modelo/tipos";
import {
  alinearSeleccion,
  borrarSeleccion,
  cambiarTipoDe,
  duplicarSeleccion,
  moverSeleccion,
  redimensionarSeleccion,
  titularBloque,
} from "./accionesDelEditor";
import { useAtajosDelLienzo, type AccionDeTeclado } from "./atajos";
import { buscarEnLaBiblioteca } from "./biblioteca/accionesBiblioteca";
import { abrirPestanaDelInspector } from "./inspector/usePestanaDelInspector";
import { BarraLienzo } from "./BarraLienzo";
import { BloqueEditable } from "./BloqueEditable";
import { altoDeRejilla, filasMedidas, pasosDeRejilla, type Pasos, type Rect } from "./geometriaLienzo";
import { Guias } from "./Guias";
import { MarcoSeleccion, useMarcoSeleccion } from "./MarcoSeleccion";
import { MenuBloque } from "./MenuBloque";
import { TextoEnSitio } from "./TextoEnSitio";
import { anunciosDelArrastre, useArrastreLienzo, useVecinosQueCeden } from "./useArrastreLienzo";
import { useRedimensionar } from "./useRedimensionar";
import "./lienzo.css";

const CARGANDO: CargaDeBloque = { estado: "cargando" };
const SIN_FILTRO: readonly never[] = [];
/** Un clic que llega hasta este tiempo después de soltar un arrastre es parte del gesto. */
const CLIC_TRAS_SOLTAR_MS = 250;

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
};

export function Lienzo({ tablero, pagina, cargas, categorias, imagenes, geo, errorDeGeo, listas, bases, movimientoReducido }: LienzoProps) {
  const seleccion = useSeleccionStore((s) => s.ids);
  const rejilla = useRef<HTMLDivElement | null>(null);
  /** Lienzo entero (barra y área): ahí valen Supr, flechas y Cmd o Ctrl D. */
  const lienzo = useRef<HTMLDivElement | null>(null);
  const area = useRef<HTMLDivElement | null>(null);
  const nodos = useRef(new Map<string, HTMLElement>());
  const [ancho, setAncho] = useState(0);
  const [menu, setMenu] = useState<{ lugar: { x: number; y: number } | DOMRect } | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const soltadoEn = useRef(0);
  const enfocarTras = useRef<string | null>(null);

  // Ancho interior de la rejilla: decide el ancho de una columna. Se mide al cambiar la ventana, no durante un gesto.
  useLayoutEffect(() => {
    const el = rejilla.current;
    if (!el) return undefined;
    const medir = () => setAncho(el.clientWidth);
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pasos = useMemo(() => pasosDeRejilla(ancho || 1), [ancho]);
  const pasosRef = useRef<Pasos>(pasos);
  pasosRef.current = pasos;
  const leerPasos = useCallback(() => pasosRef.current, []);
  // Altos de fila resueltos por la rejilla: crecen con el contenido, como en la vista del lector.
  const leerFilas = useCallback(
    () => (rejilla.current ? filasMedidas(getComputedStyle(rejilla.current).gridTemplateRows) : []),
    [],
  );
  // Una pregunta que se arrastra desde la biblioteca: la celda donde caerá.
  const guiaDePregunta = useGuiaDelLienzo(rejilla, pagina.bloques, leerPasos, leerFilas);
  const leerRects = useCallback(() => [...nodos.current].map(([id, el]) => ({ id, rect: rectDeNodo(el) })), []);

  const contextoDe = useMemo(
    () => contextosDePagina({ tablero, filtro: SIN_FILTRO, modo: "editor", movimientoReducido, pagina, categorias, imagenes, geo, errorDeGeo, listas, bases }),
    [tablero, movimientoReducido, pagina, categorias, imagenes, geo, errorDeGeo, listas, bases],
  );
  const tituloDe = useCallback((b: Bloque) => tituloDelBloque(b, contextoDe(b).rotulos), [contextoDe]);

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
    seleccion: () => useSeleccionStore.getState().ids,
    alSeleccionar: (ids) => useSeleccionStore.getState().seleccionarVarios(ids),
    alSoltarSeleccion: () => useSeleccionStore.getState().seleccionar(null),
  });

  const activo = arrastre.arrastre?.principal ?? redim.redimension?.id ?? null;
  const visibles = arrastre.arrastre?.previa ?? redim.redimension?.previa ?? pagina.bloques;
  const porId = useMemo(() => new Map(visibles.map((b) => [b.id, b])), [visibles]);
  // El orden del DOM es el de lectura de la página guardada: no cambia durante un gesto, y el Tab sigue la lectura.
  const orden = useMemo(() => ordenDeLectura(pagina.bloques).map((b) => b.id), [pagina.bloques]);
  const firma = visibles.map((b) => `${b.id}:${b.posicion.col}:${b.posicion.fila}:${b.posicion.ancho}:${b.posicion.alto}`).join("|");
  const excluir = useMemo(() => new Set(activo ? [activo] : []), [activo]);
  useVecinosQueCeden(nodos, firma, excluir, movimientoReducido);

  // Guías del gesto en curso, con los rectángulos ya acomodados de este cuadro.
  const [guias, setGuias] = useState<{ activo: Rect; otros: Rect[] } | null>(null);
  useLayoutEffect(() => {
    const el = activo ? nodos.current.get(activo) : undefined;
    if (!activo || !el) {
      setGuias(null);
      return;
    }
    const otros = [...nodos.current].filter(([id]) => id !== activo).map(([, n]) => rectDeNodo(n));
    setGuias({ activo: rectDeNodo(el), otros });
  }, [firma, activo]);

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
  const anuncios = useMemo(
    () => anunciosDelArrastre((id) => {
      const b = pagina.bloques.find((x) => x.id === id);
      return b ? tituloDe(b) : "";
    }),
    [pagina.bloques, tituloDe],
  );
  // El fantasma no sube por encima de la barra del lienzo (QA de E2, m9): su borde superior se queda bajo ella.
  const bajoLaBarra = useMemo<Modifier>(
    () => ({ transform, draggingNodeRect }) => {
      const barra = lienzo.current?.querySelector(".tablero-barra-lienzo");
      if (!barra || !draggingNodeRect) return transform;
      const limite = barra.getBoundingClientRect().bottom;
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
      />
      <div ref={area} className="tablero-lienzo-area" {...atributosDeTema(tablero.tema)} {...marcoSel.propsDelArea}>
        <DndContext
          sensors={arrastre.sensores}
          accessibility={anuncios}
          measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }}
          {...arrastre.manejadores}
        >
          <div className="tb-pagina" data-modo="editor" data-movimiento={movimientoReducido ? "reducido" : undefined}>
            <div
              ref={rejilla}
              className={`tablero-lienzo-rejilla${activo ? " is-arrastrando" : ""}${declarando ? " is-declarando" : ""}`}
              style={{
                "--tablero-col": `${Math.max(0, pasos.col - pasos.separacion)}px`,
                "--tablero-paso": `${pasos.col}px`,
                minHeight: `${altoDeRejilla(Math.max(filas, 4), pasos)}px`,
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
                    medida={enRedimension ? `${b.posicion.ancho} × ${b.posicion.alto}` : null}
                    editandoTitulo={editando === id}
                    registrar={registrar}
                    propsDeAsa={(asa) => redim.propsDeAsa(id, asa)}
                    alSeleccionar={(bid, sumar) => {
                      setMenu(null);
                      useSeleccionStore.getState().seleccionar(bid, { sumar });
                    }}
                    alEnfocar={(bid) => {
                      if (!useSeleccionStore.getState().ids.includes(bid)) useSeleccionStore.getState().seleccionar(bid);
                    }}
                    alMenu={(_id, lugar) => setMenu({ lugar })}
                    alEditarTitulo={setEditando}
                    ignorarClic={() => Date.now() - soltadoEn.current < CLIC_TRAS_SOLTAR_MS}
                  />
                );
              })}
              {declarando ? <FichasDeClic origen={declarando} pagina={pagina} tablero={tablero} titulo={tituloDe} /> : null}
              {pagina.bloques.length === 0 ? (
                // C3: la página sin bloques tiene su vacío dentro del lienzo, con la acción que lo llena.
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
              <CeldaFantasma guia={guiaDePregunta} />
              {activo && guias ? <Guias activo={guias.activo} otros={guias.otros} /> : null}
              <MarcoSeleccion marco={marcoSel.marco} />
            </div>
          </div>
          <DragOverlay dropAnimation={movimientoReducido ? null : undefined} zIndex={1600} modifiers={modificadores}>
            {tomado && Fantasma ? (
              <div className="tb-pagina tablero-fantasma" aria-hidden="true">
                <Fantasma bloque={tomado} carga={cargas[tomado.id] ?? CARGANDO} contexto={contextoDe(tomado)} resaltado={null} />
                {arrastre.arrastre && arrastre.arrastre.ids.length > 1 ? (
                  <span className="tablero-fantasma-grupo">{`${arrastre.arrastre.ids.length} bloques`}</span>
                ) : null}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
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
