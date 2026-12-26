/**
 * Una página del tablero: su rejilla y sus bloques (diseño, sección 2: "un solo
 * componente, dos orígenes de datos"). La comparten la Vista previa de la app y
 * el visor publicado.
 *
 * `PaginaRender` pinta las cargas que recibe (`PaginaRenderProps`). Quien monta
 * la página decide de dónde salen: `useCargasDeOrigen` las pide a un
 * `OrigenDeResultados` (R en vivo o los archivos del paquete) y conserva las
 * del filtro anterior mientras llegan las nuevas, para que un bloque no pase
 * por la espera en cada cambio de filtro.
 *
 * Rejilla CSS de 12, 6 o 1 columnas. Cada bloque ocupa las filas de su
 * posición como mínimo y crece si su contenido lo pide, junto con los de su
 * fila (C2: los pares de fila comparten alto): el contenido habitual nunca se
 * recorta. Un bloque más alto que su contenido lo centra y le da aire, y solo
 * pasado un tope duro su cuerpo se desplaza con el título y el pie fijos
 * (`bloques/bloques.css`). El dueño del scroll de la página es quien la monta.
 *
 * Sin store.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type HTMLAttributes, type ReactNode, type RefObject } from "react";
import "../bloques/animacion/animacion.css";
import { componenteDe } from "../bloques/registro";
import { EstadoVacio } from "../bloques/estados";
import { CATALOGO } from "../modelo/catalogo";
import { altoDeCifrasEnUnaColumna } from "../bloques/columnasDeLaFila";
import { esTituloDeSeccion, TAMANO_DE_SECCION } from "../modelo/estiloDeBloque";
import {
  contextosDePagina,
  type CargaDeBloque,
  type FiltroActivo,
  type OrigenDeResultados,
  type PaginaRenderProps,
} from "../modelo/contratoVista";
import { claveDeCorte } from "../modelo/corteDeBloque";
import { altoEnPixeles, cerrarHuecos, ordenDeLectura, reflujo } from "../modelo/rejilla";
import { escalonDe, sentidoDeCambio } from "../modelo/movimiento";
import type { Bloque, Pagina } from "../modelo/tipos";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { rotulosDelBloque } from "../modelo/bases";
import { AccionesDeSalaEnLaPagina } from "./AccionesDeSalaEnLaPagina";
import type { SalidaALaSala } from "./salaDesdeLaPagina";
import type { CeldaQueComparaProps } from "./CeldaQueCompara";
import { filasConComparados } from "./filasComparadas";
import { comparaEnLaPagina, type PlanDeComparar } from "./compararEnLaPagina";

const CARGANDO: CargaDeBloque = { estado: "cargando" };

/**
 * Tipos que en una columna (teléfono) piden su alto de partida y no solo el mínimo: su leyenda y los nombres del eje se
 * parten en más líneas en el ancho angosto, y con el mínimo el dibujo quedaba en una franja de 80 px con los nombres
 * del eje cortados.
 */
const ALTO_DE_PARTIDA_EN_UNA_COLUMNA: ReadonlySet<Bloque["tipo"]> = new Set(["lineas", "dispersion"]);

/** Alto mínimo de cada tipo en una columna (teléfono); un título de sección, una fila. */
const altoMinimo = (b: Bloque) =>
  esTituloDeSeccion(b)
    ? TAMANO_DE_SECCION.alto
    : b.tipo === "fila_cifras"
      ? altoDeCifrasEnUnaColumna(b.consulta?.items.length ?? 0)
      : ALTO_DE_PARTIDA_EN_UNA_COLUMNA.has(b.tipo)
        ? CATALOGO[b.tipo].alto
        : CATALOGO[b.tipo].minAlto;

/**
 * "Comparar por" del lector (`compararEnLaPagina.ts`). Con él, cada bloque que se compara por el cruce se dibuja en un
 * lugar que sabe partirse (`CeldaQueCompara`), también sin comparar: así la partida sale del gráfico que se veía.
 */
export type ComparacionDeLaPagina = {
  /** El plan de la pregunta elegida; `null` sin comparar. */
  plan: PlanDeComparar | null;
  /** Las cifras de cada bloque partido, por su id. */
  cargas: Readonly<Record<string, CargaDeBloque>>;
  /** El nombre corto de una pregunta. */
  rotulo: (variable: string) => string;
  /**
   * El lugar que sabe partirse (`CeldaQueCompara`). Lo pasa quien monta: importarlo aquí cerraría un ciclo con la sala
   * (`escenas/BloqueDeEscena` lee `useCargasDeOrigen` de este archivo).
   */
  Celda: ComponentType<CeldaQueComparaProps>;
};

export type PropsDeLaPagina = PaginaRenderProps & {
  /** Del tablero a la sala: "Foco" y "Presentar desde aquí" en cada bloque que una escena encuadra. */
  aLaSala?: SalidaALaSala | null;
  comparacion?: ComparacionDeLaPagina | null;
  /** En papel no hay cómo abrir lo que no cabe: cada fila crece con su contenido, con su alto declarado como piso. */
  altoDelContenido?: boolean;
};

/** Una celda de la página, con su ref (la cabecera del bloque recibe las acciones de la sala). */
function Celda({ bloque, children, aLaSala, nombre, ...resto }: { bloque: Bloque; children: ReactNode; aLaSala: SalidaALaSala | null; nombre: string } & HTMLAttributes<HTMLDivElement> & { "data-bloque": string; "data-entera"?: string; "data-espera"?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const conSala = aLaSala !== null && aLaSala.ofrece(bloque);
  return (
    <div ref={ref} {...resto} data-fuera={aLaSala?.fuera === bloque.id ? "" : undefined}>
      {children}
      {conSala && aLaSala ? <AccionesDeSalaEnLaPagina celda={ref} nombre={nombre} alFoco={() => aLaSala.alFoco(bloque.id)} alPresentar={() => aLaSala.alPresentar(bloque.id)} /> : null}
    </div>
  );
}

export function PaginaRender(props: PropsDeLaPagina) {
  const { pagina, cargas, columnas, modo, movimientoReducido, resaltado, alResaltar, bloqueEnFoco } = props;
  const contextoDe = useMemo(
    () =>
      contextosDePagina({
        tablero: props.tablero,
        filtro: props.filtro,
        modo,
        movimientoReducido,
        pagina,
        categorias: props.categorias,
        imagenes: props.imagenes,
        entregarImagen: props.entregarImagen,
        geo: props.geo,
        errorDeGeo: props.errorDeGeo,
        listas: props.listas,
        bases: props.bases,
      }),
    [props.tablero, props.filtro, modo, movimientoReducido, pagina, props.categorias, props.imagenes, props.entregarImagen, props.geo, props.errorDeGeo, props.listas, props.bases],
  );
  // Cada bloque mide el alto que el analista declaró en Diseño y ninguno estira la fila de su vecino (enmienda del
  // 2026-11-26 al ADR 0151). En 12 columnas, además, cada uno va donde se puso y con su ancho. Al refluir a 6 columnas la
  // página es otra disposición: ningún bloque deja columnas vacías a su lado (`modelo/rejilla.ts`). En una columna cada
  // bloque mide lo suyo.
  const bloques = useMemo(() => {
    const puestos = reflujo(pagina.bloques, columnas, altoMinimo);
    return ordenDeLectura(columnas === 6 ? cerrarHuecos(puestos, columnas) : puestos);
  }, [pagina.bloques, columnas]);
  const rejilla = useRef<HTMLDivElement | null>(null);
  const altos = useAltosDeCeldas(rejilla, [pagina, columnas, cargas, props.geo, props.imagenes]);
  // Cambio de página (diseño, sección 6): la rejilla entra con un fundido de 12 px en el sentido de la navegación,
  // y los bloques de la página nueva entran escalonados. La primera página no se desplaza.
  const paginaAnterior = useRef<string | null>(null);
  const cambio = useRef<{ id: string; sentido: -1 | 0 | 1 }>({ id: pagina.id, sentido: 0 });
  if (cambio.current.id !== pagina.id) {
    cambio.current = { id: pagina.id, sentido: sentidoDeCambio(props.tablero.paginas.map((x) => x.id), paginaAnterior.current, pagina.id) };
  }
  useEffect(() => {
    paginaAnterior.current = pagina.id;
  }, [pagina.id]);
  const sentido = cambio.current.sentido;
  const cmp = props.comparacion ?? null;
  // Al comparar, el bloque crece lo que pide su gráfico comparado: sus filas dejan de ser fijas (`filasComparadas.ts`).
  const [comparados, setComparados] = useState<ReadonlySet<string>>(() => new Set());
  const alComparado = useMemo(
    () => (id: string, si: boolean) =>
      setComparados((prev) => {
        if (prev.has(id) === si) return prev;
        const sig = new Set(prev);
        if (si) sig.add(id);
        else sig.delete(id);
        return sig;
      }),
    [],
  );
  // En una columna (teléfono) un ranking de ordenamiento crece con sus opciones: cada una suma la línea de su rótulo y
  // en el alto declarado las últimas quedaban fuera. No tiene vecinos a los que estirar.
  const crecen = props.altoDelContenido
    ? new Set(bloques.map((b) => b.id))
    : new Set([...(cmp ? comparados : []), ...(columnas === 1 ? bloques.filter((b) => b.consulta?.medida === "orden").map((b) => b.id) : [])]);
  const filas = crecen.size ? filasConComparados(bloques.map((b) => ({ id: b.id, fila: b.posicion.fila, alto: b.posicion.alto })), crecen) : null;
  return (
    <div
      className="tb-pagina"
      data-columnas={columnas}
      data-modo={modo}
      data-movimiento={movimientoReducido ? "reducido" : undefined}
    >
      {bloques.length ? (
        <div
          key={pagina.id}
          ref={rejilla}
          className="tb-rejilla"
          data-cambio={sentido !== 0 ? "si" : undefined}
          style={{ "--tb-columnas": columnas, "--tb-dx": `${sentido * 12}px`, ...(filas ? { gridTemplateRows: filas } : {}) } as CSSProperties}
          data-qa-geometry-group={`pagina-${pagina.id}`}
          data-qa-geometry-contract="intrinsic"
          data-qa-geometry-capacity="owned"
        >
          {bloques.map((b, i) => {
            const Componente = componenteDe(b.tipo);
            const p = b.posicion;
            const carga = cargas[b.id] ?? CARGANDO;
            const medido = altos?.[b.id];
            const delBloque = {
              bloque: b,
              carga,
              contexto: contextoDe(b),
              resaltado: props.resaltados ? props.resaltados[b.id] ?? null : resaltado,
              alResaltar,
              alCambiarFiltro: props.alCambiarFiltro,
            };
            const decision = cmp?.plan?.bloques[b.id];
            return (
              <Celda
                key={b.id}
                bloque={b}
                aLaSala={props.aLaSala ?? null}
                nombre={props.aLaSala ? tituloDelBloque(b, rotulosDelBloque(props.tablero, pagina, b)) : ""}
                className={`tb-celda${bloqueEnFoco === b.id ? " is-foco" : ""}`}
                data-bloque={b.id}
                data-entera={p.ancho === columnas ? "" : undefined}
                // La cifra a la vista es la del filtro anterior: la hoja atenúa el bloque hasta que llega la nueva.
                data-espera={carga.estado === "listo" && carga.esperando ? "si" : undefined}
                style={
                  {
                    gridColumn: `${p.col + 1} / span ${p.ancho}`,
                    gridRow: `${p.fila + 1} / span ${p.alto}`,
                    "--i": escalonDe(i),
                    // El alto que la celda tiene de verdad, si pasa del declarado (`altoDeLaCelda`).
                    "--tb-alto-celda": medido !== undefined && medido > altoEnPixeles(p.alto) ? `${medido}px` : undefined,
                  } as CSSProperties
                }
              >
                {cmp && comparaEnLaPagina(b) ? (
                  <cmp.Celda
                    {...delBloque}
                    comparar={decision?.estado === "compara" ? cmp.plan?.variable ?? null : null}
                    pedido={decision?.estado === "compara" ? decision.pedido : null}
                    cargaComparada={cmp.cargas[b.id] ?? null}
                    pregunta={cmp.plan ? cmp.rotulo(cmp.plan.variable) : ""}
                    alComparado={alComparado}
                    altoDeclarado={altoEnPixeles(p.alto)}
                  />
                ) : (
                  <Componente {...delBloque} />
                )}
              </Celda>
            );
          })}
        </div>
      ) : (
        <div className="tb-rejilla is-vacia">
          <EstadoVacio titulo="Página sin bloques" />
        </div>
      )}
    </div>
  );
}

/** Tope de medidas por estado de la página (`useAltosDeCeldas`). */
const PASADAS = 3;

/**
 * Alto real de cada celda, en píxeles de layout, por id de bloque (`null` mientras se mide).
 *
 * La rejilla toma el alto declarado como mínimo y la fila crece con el contenido más alto (rótulos de dos líneas,
 * listas largas): una celda puede medir el doble de lo que su bloque declara. El bloque reparte su alto con
 * `--tb-alto-px` (barras que engrosan, cifra que crece) y, si ese alto fuera el declarado, en la página real sus
 * barras quedaban finas y su cifra chica dentro de una caja alta. Por eso la página mide cada celda con los bloques en
 * su alto declarado y le pasa a cada una su alto real (`--tb-alto-celda`, que el marco del bloque prefiere al
 * declarado).
 *
 * Se mide de nuevo al cambiar la página, las columnas, los resultados, los contornos, las imágenes, el ancho de la
 * rejilla o al terminar de cargar la letra. Con el alto real aplicado, el contenido puede crecer un poco (en una celda
 * angosta, un rótulo más grande se parte en una línea más) y agrandar la fila: se vuelve a medir hasta que ninguna
 * celda difiere en más de 8 px de lo aplicado, con un tope de `PASADAS`, para que nunca quede un bucle. Todas las
 * pasadas ocurren antes de pintar.
 */
function useAltosDeCeldas(rejilla: RefObject<HTMLDivElement | null>, dependencias: readonly unknown[]): Readonly<Record<string, number>> | null {
  const previas = useRef<readonly unknown[]>([]);
  const version = useRef(0);
  if (dependencias.length !== previas.current.length || dependencias.some((d, i) => d !== previas.current[i])) {
    previas.current = dependencias;
    version.current += 1;
  }
  const [ancho, setAncho] = useState(0);
  const [letra, setLetra] = useState(0);
  const firma = `${version.current}|${ancho}|${letra}`;
  const [medidas, setMedidas] = useState<{ firma: string; altos: Record<string, number>; pasada: number; estable: boolean } | null>(null);
  const elemento = rejilla.current;
  useEffect(() => {
    if (!elemento || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver((entradas) => {
      const w = entradas[0]?.contentRect.width;
      if (w !== undefined) setAncho(Math.round(w));
    });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [elemento]);
  useEffect(() => {
    let vigente = true;
    document.fonts?.ready.then(() => {
      if (vigente) setLetra(1);
    });
    return () => {
      vigente = false;
    };
  }, []);
  useLayoutEffect(() => {
    if (!rejilla.current) return;
    const vigente = medidas?.firma === firma ? medidas : null;
    if (vigente && (vigente.estable || vigente.pasada >= PASADAS)) return;
    const altos: Record<string, number> = {};
    rejilla.current.querySelectorAll<HTMLElement>(":scope > .tb-celda").forEach((celda) => {
      const id = celda.dataset.bloque;
      if (id) altos[id] = celda.offsetHeight;
    });
    if (!vigente) return setMedidas({ firma, altos, pasada: 1, estable: false });
    const cambia = Object.entries(altos).some(([id, h]) => Math.abs(h - (vigente.altos[id] ?? h)) > 8);
    setMedidas(cambia ? { firma, altos, pasada: vigente.pasada + 1, estable: false } : { ...vigente, estable: true });
  });
  return medidas?.firma === firma ? medidas.altos : null;
}

/** ¿Todas las cargas de la página llegaron (con resultado o con error)? */
export function paginaLista(pagina: Pagina, cargas: Readonly<Record<string, CargaDeBloque>>): boolean {
  return pagina.bloques.every((b) => (cargas[b.id] ?? CARGANDO).estado !== "cargando");
}

/**
 * Cargas de una página pedidas a un origen. Con cada filtro nuevo pide otra vez
 * y conserva las anteriores hasta que llegan; un pedido que quedó viejo se
 * cancela. Un error del origen llega a cada bloque con su mensaje.
 */
export function useCargasDeOrigen(origen: OrigenDeResultados, pagina: Pagina, filtro: FiltroActivo): Record<string, CargaDeBloque> {
  const [cargas, setCargas] = useState<Record<string, CargaDeBloque>>({});
  // `clave` resume el filtro: un arreglo nuevo con los mismos filtros no vuelve a pedir.
  const clave = claveDeCorte(filtro);
  const filtroVigente = useRef(filtro);
  filtroVigente.current = filtro;
  useEffect(() => {
    const control = new AbortController();
    // Lo que ya se ve queda marcado como en espera hasta que llega lo del filtro nuevo.
    setCargas((previas) => {
      const listas = Object.entries(previas).filter(([, c]) => c.estado === "listo" && !c.esperando);
      if (!listas.length) return previas;
      return { ...previas, ...Object.fromEntries(listas.map(([id, c]) => [id, { ...c, esperando: true }])) };
    });
    origen
      .resultadosDePagina(pagina, filtroVigente.current, control.signal)
      .then((resultados) => {
        if (control.signal.aborted) return;
        const listas: Record<string, CargaDeBloque> = {};
        for (const b of pagina.bloques) listas[b.id] = { estado: "listo", resultado: resultados[b.id] ?? null };
        setCargas(listas);
      })
      .catch((e: unknown) => {
        if (control.signal.aborted) return;
        const mensaje = e instanceof Error && e.message ? e.message : "El origen de los datos no respondió.";
        const conError: Record<string, CargaDeBloque> = {};
        for (const b of pagina.bloques) conError[b.id] = { estado: "error", mensaje };
        setCargas(conError);
      });
    return () => control.abort();
  }, [origen, pagina, clave]);
  return cargas;
}
