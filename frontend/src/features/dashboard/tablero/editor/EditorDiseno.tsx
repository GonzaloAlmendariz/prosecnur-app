import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { atributosDeTema } from "../lector/publicado/temaDelTablero";
import { ColoresPorLista } from "./colores/ColoresPorLista";
import { BotonCerrar } from "../../../../components/BotonCerrar";

import { useSeleccionStore } from "../estado/useSeleccionStore";
import { ProveedorDeBase } from "../estado/baseVigente";
import { baseDePagina, territorioDePagina } from "../modelo/bases";
import type { BasesDeLaVista, CargaDeBloque, EtiquetasDeCategorias, ListasDePreguntas } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import type { FuenteDelTablero, Pagina, Tablero } from "../modelo/tipos";
import { ArrastreDePreguntas, ZonaDelLienzo } from "./arrastre/ArrastreDePreguntas";
import { anadirPregunta, tamanoDePregunta } from "./biblioteca/accionesBiblioteca";
import { useDestinoDeArrastre } from "./arrastre/useDestinoDeArrastre";
import Biblioteca from "./biblioteca/Biblioteca";
import { useBibliotecaADemanda } from "./biblioteca/useBibliotecaADemanda";
import Inspector from "./inspector/Inspector";
import { ALTURA_BAJA, RanuraDeLaBarra } from "./BarraLienzo";
import { Lienzo } from "./Lienzo";
import { ID_PANEL_PAGINA, idDePestana, PestanasDePagina } from "./PestanasDePagina";

export { ID_PANEL_PAGINA };

/**
 * Lo que reciben la biblioteca y el inspector (carril B) en sus zonas de Diseño. La selección y el documento
 * vivo los leen de `useSeleccionStore` y `useTableroStore`.
 */
export type ZonaDelEditorProps = {
  tablero: Tablero;
  pagina: Pagina;
  fuente: FuenteDelTablero | null;
};

export type EditorDisenoProps = {
  tablero: Tablero;
  pagina: Pagina;
  fuente: FuenteDelTablero | null;
  /** La dirección pedía una página que ya no existe y se abrió la primera. */
  retirada: boolean;
  onPagina: (id: string) => void;
  /** Cargas de los bloques de la página (resultados de R). */
  cargas: Readonly<Record<string, CargaDeBloque>>;
  /** Rótulos de las categorías, para que las notas de los bloques nombren la de un filtro. */
  categorias?: EtiquetasDeCategorias;
  /** Dirección de cada logo por su id, para el bloque Imagen. */
  imagenes?: Readonly<Record<string, string>>;
  /** Contornos de los mapas de la página (`undefined` mientras se leen) y la causa si no llegaron. */
  geo?: GeoDelTablero | null;
  errorDeGeo?: string;
  /** Lista de opciones de cada pregunta, para los colores por lista. */
  listas?: ListasDePreguntas;
  /** Bases del estudio (contrato E3, sección 15): con ellas cada bloque lee las capas de su base. */
  bases?: BasesDeLaVista;
  movimientoReducido: boolean;
  /** Vista previa: la página como la ve el lector (`children`), sin lienzo ni zonas de edición. */
  vistaPrevia: boolean;
  /** La página dibujada para el lector, en Vista previa. */
  children?: ReactNode;
  /** Lo que va sobre la página y debajo de las pestañas (la barra de filtros en Vista previa). */
  sobreLaPagina?: ReactNode;
  /** Lo que va encima de las pestañas (la cabecera del lector en Vista previa). */
  cabecera?: ReactNode;
};

/**
 * Diseño: las páginas como pestañas (ADR 0151 §9) y, debajo, las zonas de trabajo del
 * prototipo aprobado: la biblioteca a la izquierda (se abre desde la barra), el lienzo
 * al centro y el inspector a la derecha. En Vista previa queda la página del lector.
 *
 * Marco (T1 de la auditoría del editor): en edición el cuerpo del módulo no desplaza; las
 * tres columnas ocupan el alto que queda y cada una desplaza lo suyo (la lista de la
 * biblioteca, la página dentro del lienzo, el cuerpo del inspector). A poca altura
 * (`ALTURA_BAJA`) las pestañas van solo sobre el lienzo, con la barra del lienzo en su
 * fila, y las columnas laterales suben hasta arriba.
 */
/** Ancho desde el que la biblioteca deja de ser columna y se abre como cajón sobre el lienzo. */
const CONSULTA_COMPACTA = "(max-width: 1279px)";

function useConsulta(consulta: string): boolean {
  const [cumple, setCumple] = useState(() => typeof window !== "undefined" && (window.matchMedia?.(consulta).matches ?? false));
  useEffect(() => {
    const lista = window.matchMedia?.(consulta);
    if (!lista) return undefined;
    const alCambiar = () => setCumple(lista.matches);
    alCambiar();
    lista.addEventListener?.("change", alCambiar);
    return () => lista.removeEventListener?.("change", alCambiar);
  }, [consulta]);
  return cumple;
}

export function EditorDiseno(props: EditorDisenoProps) {
  const { tablero, pagina, fuente, retirada, onPagina, vistaPrevia } = props;
  // El lienzo va con `memo`: recibe una función estable que llama a la `onPagina` vigente.
  const alPagina = useRef(onPagina);
  alPagina.current = onPagina;
  const abrirPagina = useCallback((id: string) => alPagina.current(id), []);
  const bibliotecaAbierta = useSeleccionStore((s) => s.bibliotecaAbierta);
  const compacto = useConsulta(CONSULTA_COMPACTA);
  // A poca altura la barra del lienzo se dibuja en la fila de pestañas (E19): una fila menos sobre el lienzo.
  const bajo = useConsulta(ALTURA_BAJA);
  const [ranura, setRanura] = useState<HTMLDivElement | null>(null);
  useBibliotecaADemanda(compacto);
  const cajon = compacto && bibliotecaAbierta && !vistaPrevia;
  const cerrarBiblioteca = () => useSeleccionStore.getState().alternarBiblioteca(false);
  const zonas = useRef<HTMLDivElement | null>(null);
  // El cajón empieza donde empieza el inspector en pantalla y llega hasta abajo: cabe en el alto disponible.
  const [arribaDelCajon, setArribaDelCajon] = useState(0);
  useLayoutEffect(() => {
    const columna = zonas.current?.querySelector(".tablero-zona-inspector") ?? zonas.current;
    if (cajon && columna) setArribaDelCajon(Math.max(12, Math.round(columna.getBoundingClientRect().top)));
  }, [cajon, bajo]);

  // Cada página abre arriba: el lienzo es quien desplaza la página, no el cuerpo del módulo.
  useLayoutEffect(() => {
    const area = zonas.current?.querySelector<HTMLElement>(".tablero-lienzo-area");
    if (area) area.scrollTop = 0;
  }, [pagina.id]);

  // Cajón abierto en escritorio compacto: Esc lo cierra (antes que los atajos del lienzo).
  useEffect(() => {
    if (!cajon) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      useSeleccionStore.getState().alternarBiblioteca(false);
    };
    document.addEventListener("keydown", alTeclear, true);
    return () => document.removeEventListener("keydown", alTeclear, true);
  }, [cajon]);
  const variasPaginas = tablero.paginas.length > 1;
  const panel = {
    id: ID_PANEL_PAGINA,
    role: variasPaginas ? "tabpanel" : undefined,
    "aria-labelledby": variasPaginas ? idDePestana(pagina.id) : undefined,
  } as const;

  // La base de la página: la biblioteca, el lienzo y el inspector leen de ella rótulos, colores y territorio.
  const base = baseDePagina(tablero, pagina, props.bases?.activa);
  return (
    <ProveedorDeBase base={base}>
    <div className="tablero-diseno" data-vista={vistaPrevia ? "previa" : "edicion"} {...(vistaPrevia ? atributosDeTema(tablero.tema) : {})}>
      <ColoresPorLista tablero={tablero} fuente={fuente} />
      {props.cabecera}
      {vistaPrevia ? <PestanasDePagina tablero={tablero} pagina={pagina} fuente={fuente} editable={false} onPagina={onPagina} /> : null}
      {retirada ? (
        <p className="tablero-diseno-aviso" role="status">
          La página del enlace ya no existe en el tablero; se abrió la primera.
        </p>
      ) : null}
      {props.sobreLaPagina}
      {vistaPrevia ? (
        <div {...panel} className="tablero-diseno-lienzo">
          {props.children}
        </div>
      ) : (
        <ArrastreDePreguntas
          alSoltarEnLienzo={(variable) => {
            const v = fuente?.variables.find((x) => x.variable === variable);
            // El bloque cae en la celda de la guía; sin guía (el lienzo no pudo medirla), en el primer hueco.
            const guia = useDestinoDeArrastre.getState().guia;
            if (v) anadirPregunta(pagina.id, v, guia ? { col: guia.col, fila: guia.fila } : undefined);
          }}
          alApuntar={(variable, punto) => {
            const v = fuente?.variables.find((x) => x.variable === variable);
            if (v) useDestinoDeArrastre.getState().apuntar(punto, tamanoDePregunta(v, territorioDePagina(tablero, pagina, props.bases?.activa ?? null)));
          }}
          alTerminarArrastre={() => useDestinoDeArrastre.getState().limpiar()}
        >
        <div
          ref={zonas}
          className="tablero-zonas"
          data-biblioteca={bibliotecaAbierta ? "abierta" : "cerrada"}
          data-barra={bajo ? "en-pestanas" : "en-lienzo"}
          data-qa-geometry-group="tablero/diseno/columnas"
          data-qa-geometry-contract="intrinsic"
          style={cajon ? ({ "--tablero-cajon-arriba": `${arribaDelCajon}px` } as CSSProperties) : undefined}
        >
          <div className="tablero-fila-paginas">
            <PestanasDePagina tablero={tablero} pagina={pagina} fuente={fuente} editable onPagina={onPagina} />
            <div ref={setRanura} className="tablero-fila-paginas-barra" />
          </div>
          {cajon ? (
            // Tocar fuera del cajón lo cierra. Fuera del orden del Tab: con el teclado se cierra con Esc o con su botón.
            <button type="button" className="tablero-cajon-velo" aria-label="Cerrar biblioteca" tabIndex={-1} onClick={cerrarBiblioteca} />
          ) : null}
          {bibliotecaAbierta ? (
            <aside className={`tablero-zona tablero-zona-biblioteca${cajon ? " is-cajon" : ""}`} aria-label="Biblioteca" data-qa-geometry-member>
              {cajon ? (
                <div className="tablero-cajon-cabecera">
                  <BotonCerrar aria-label="Cerrar biblioteca" onClick={cerrarBiblioteca} />
                </div>
              ) : null}
              <Biblioteca tablero={tablero} pagina={pagina} fuente={fuente} />
            </aside>
          ) : null}
          <ZonaDelLienzo {...panel} className="tablero-zona tablero-zona-lienzo" data-qa-geometry-member>
            <RanuraDeLaBarra.Provider value={bajo ? ranura : null}>
            <Lienzo
              tablero={tablero}
              pagina={pagina}
              cargas={props.cargas}
              categorias={props.categorias}
              imagenes={props.imagenes}
              geo={props.geo}
              errorDeGeo={props.errorDeGeo}
              listas={props.listas}
              bases={props.bases}
              movimientoReducido={props.movimientoReducido}
              onPagina={abrirPagina}
            />
            </RanuraDeLaBarra.Provider>
          </ZonaDelLienzo>
          <aside className="tablero-zona tablero-zona-inspector" aria-label="Inspector" data-qa-geometry-member>
            <Inspector tablero={tablero} pagina={pagina} fuente={fuente} cargas={props.cargas} bases={props.bases} />
          </aside>
        </div>
        </ArrastreDePreguntas>
      )}
    </div>
    </ProveedorDeBase>
  );
}
