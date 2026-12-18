/**
 * Páginas del tablero en Diseño (ADR 0151 §9, `pestana=<id>`; prototipo, capturas
 * `22-v15-maq-lienzo-menu-pagina` y `22-v18-lec-hab-armado-pdm`): cada página con su
 * nombre y cuántos bloques tiene, el botón de página nueva y el menú de la página.
 *
 * - Doble clic en el nombre lo renombra en sitio.
 * - Clic derecho, la tecla de menú, Mayús F10 o el botón de opciones abren el menú:
 *   renombrar, duplicar, duplicar con otra categoría y borrar.
 * - Con una sola página no hay lista de pestañas (no hay entre qué elegir): queda su
 *   nombre, igual de editable.
 *
 * En Vista previa las páginas son las que ve el lector: las pestañas de la envoltura que comparte con el tablero
 * publicado (`envoltura/PestanasDelTablero`), sin cuenta de bloques, base ni menú.
 */

import { useRef, useState, type KeyboardEvent as EventoDeTeclado, type MouseEvent as EventoDeRaton } from "react";

import { GlidingTabList } from "../../../../components/GlidingTabList";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Database, MoreHorizontal, Plus } from "../../../../vendor/lucide-react";
import { useBasesDelEstudio } from "../estado/useBases";
import { baseDePagina, fuenteDeBase } from "../modelo/bases";
import { useTableroStore } from "../estado/useTableroStore";
import { graficosSinPreguntaAlCambiarDeBase } from "./bases/modeloDeBases";
import { CambioDeBaseDePagina } from "./bases/CambioDeBaseDePagina";
import { PastillaDeBase } from "./bases/PastillaDeBase";
import { SelectorDeBase } from "./bases/SelectorDeBase";
import { LARGO_NOMBRE_PAGINA } from "../modelo/operaciones";
import type { FuenteDelTablero, Pagina, Tablero } from "../modelo/tipos";
import { basarPagina, copiarPagina, paginaNueva, quitarPagina, titularPagina } from "./accionesDelEditor";
import { MenuPagina } from "./MenuPagina";
import { PestanasDelTablero } from "../envoltura/PestanasDelTablero";
import { TextoEnSitio } from "./TextoEnSitio";
import { recortarPorPalabra } from "../envoltura/recortarNombre";
import { TodasLasPestanas } from "../envoltura/TodasLasPestanas";
import { useActivaALaVista, useDesborde } from "../envoltura/useFilaDePestanas";
import "./pestanas.css";

export const ID_PANEL_PAGINA = "tablero-pagina";
export const idDePestana = (paginaId: string) => `tablero-pestana-${paginaId}`;

export type PestanasDePaginaProps = {
  tablero: Tablero;
  pagina: Pagina;
  fuente: FuenteDelTablero | null;
  /** En Vista previa las páginas solo se eligen: ni se renombran ni tienen menú. */
  editable: boolean;
  onPagina: (id: string) => void;
};

export function PestanasDePagina(props: PestanasDePaginaProps) {
  if (!props.editable) {
    const { tablero, pagina, onPagina } = props;
    return (
      <PestanasDelTablero
        paginas={tablero.paginas}
        activa={pagina.id}
        alElegir={onPagina}
        idDePestana={idDePestana}
        idDelPanel={ID_PANEL_PAGINA}
        nombreSolo={tablero.identidad.titulo.trim() !== ""}
      />
    );
  }
  return <PestanasDelEditor {...props} />;
}

function PestanasDelEditor({ tablero, pagina, fuente, editable, onPagina }: PestanasDePaginaProps) {
  const [renombrando, setRenombrando] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; lugar: { x: number; y: number } | DOMRect } | null>(null);
  const opciones = useRef<HTMLButtonElement | null>(null);
  const lista = useRef<HTMLDivElement | null>(null);
  const desborda = useDesborde(lista, tablero.paginas);
  useActivaALaVista(lista, pagina.id, ".tablero-pestana.is-activa");
  const variasPaginas = tablero.paginas.length > 1;
  const bases = useBasesDelEstudio();
  const basePagina = baseDePagina(tablero, pagina, bases.predeterminada);
  const paginaDelMenu = menu ? tablero.paginas.find((p) => p.id === menu.id) ?? null : null;
  // Cambio de base pendiente de confirmar: la página ya tiene gráficos que podrían quedar sin pregunta.
  const [cambio, setCambio] = useState<{ paginaId: string; base: string } | null>(null);
  const paginaDelCambio = cambio ? tablero.paginas.find((p) => p.id === cambio.paginaId) ?? null : null;
  const pedirBase = (p: Pagina, base: string) => {
    const deLaNueva = fuenteDeBase(useTableroStore.getState().fuente, base);
    const cuenta = graficosSinPreguntaAlCambiarDeBase(p, deLaNueva?.variables.map((v) => v.variable) ?? []);
    // Sin gráficos que hereden la base, o con todas sus preguntas en la nueva, no hay nada que avisar.
    if (cuenta.conPregunta === 0 || (deLaNueva && cuenta.sinPregunta === 0)) basarPagina(p.id, base);
    else setCambio({ paginaId: p.id, base });
  };

  const abrirMenu = (id: string, lugar: { x: number; y: number } | DOMRect) => {
    if (!editable) return;
    setMenu({ id, lugar });
  };

  const alMenuContextual = (id: string) => (e: EventoDeRaton<HTMLElement>) => {
    if (!editable) return;
    e.preventDefault();
    abrirMenu(id, { x: e.clientX, y: e.clientY });
  };

  const alTeclear = (id: string) => (e: EventoDeTeclado<HTMLElement>) => {
    if (!editable) return;
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      e.preventDefault();
      abrirMenu(id, e.currentTarget.getBoundingClientRect());
    } else if (e.key === "F2") {
      e.preventDefault();
      setRenombrando(id);
    }
  };

  const enfocarPestana = (id: string) => {
    requestAnimationFrame(() => {
      const pestana = document.getElementById(idDePestana(id));
      // Con una sola página el nombre no es una pestaña: el foco vuelve al botón de opciones.
      (pestana?.getAttribute("role") === "tab" ? pestana : opciones.current)?.focus({ preventScroll: true });
    });
  };

  const nombre = (p: Pagina) => p.nombre || "Página sin nombre";
  const contenido = (p: Pagina) =>
    renombrando === p.id ? (
      <TextoEnSitio
        valor={p.nombre}
        etiqueta="Nombre de la página"
        largoMaximo={LARGO_NOMBRE_PAGINA}
        className="tablero-pestana-campo"
        alAnchoDelTexto
        alGuardar={(t) => titularPagina(p.id, t)}
        alTerminar={() => {
          setRenombrando(null);
          enfocarPestana(p.id);
        }}
      />
    ) : (
      <>
        <span className={`tablero-pestana-nombre${recortarPorPalabra(nombre(p)).recortado ? " es-recortado" : ""}`}>{recortarPorPalabra(nombre(p)).texto}</span>
        {/* Espacio entre nombre y cuenta: en la fila flexible no se ve, pero el nombre accesible lee "Resumen 6" y no "Resumen6". */}
        {" "}
        <span className="tablero-pestana-cuenta" aria-label={`${p.bloques.length} ${p.bloques.length === 1 ? "bloque" : "bloques"}`}>
          {p.bloques.length}
        </span>
        {bases.varias ? <PastillaDeBase rotulo={bases.rotulo(baseDePagina(tablero, p, bases.predeterminada))} tono={p.id === pagina.id ? "acento" : "neutro"} /> : null}
      </>
    );

  return (
    <div className="tablero-paginas">
      {variasPaginas ? (
        <GlidingTabList
          ref={lista}
          className="tablero-pestanas"
          role="tablist"
          aria-label="Páginas del tablero"
          activeKey={pagina.id}
          onRovingKeyChange={onPagina}
        >
          {tablero.paginas.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              id={idDePestana(p.id)}
              data-gliding-key={p.id}
              aria-selected={p.id === pagina.id}
              aria-controls={ID_PANEL_PAGINA}
              tabIndex={p.id === pagina.id ? 0 : -1}
              title={nombre(p)}
              aria-label={renombrando === p.id ? undefined : `${nombre(p)}, ${p.bloques.length} ${p.bloques.length === 1 ? "bloque" : "bloques"}`}
              className={`tablero-pestana${p.id === pagina.id ? " is-activa" : ""}${renombrando === p.id ? " is-renombrando" : ""}`}
              onClick={() => onPagina(p.id)}
              onDoubleClick={() => editable && setRenombrando(p.id)}
              onContextMenu={alMenuContextual(p.id)}
              onKeyDown={alTeclear(p.id)}
            >
              {contenido(p)}
            </button>
          ))}
        </GlidingTabList>
      ) : (
        <h2
          className="tablero-pagina-sola"
          id={idDePestana(pagina.id)}
          onDoubleClick={() => editable && setRenombrando(pagina.id)}
          onContextMenu={alMenuContextual(pagina.id)}
        >
          {contenido(pagina)}
        </h2>
      )}
      {variasPaginas && desborda ? (
        <TodasLasPestanas elementos={tablero.paginas.map((p) => ({ id: p.id, nombre: nombre(p) }))} activa={pagina.id} alElegir={onPagina} etiqueta="Todas las páginas" />
      ) : null}
      {editable && bases.varias ? (
        <div className="tablero-paginas-base">
          <Database size={14} aria-hidden="true" />
          <span>Base</span>
          <SelectorDeBase etiqueta="Base de la página" valor={basePagina} alElegir={(base) => pedirBase(pagina, base)} />
        </div>
      ) : null}
      {editable ? (
        <div className="tablero-paginas-acciones">
          <PulsoButton
            variant="icon"
            size="sm"
            aria-label="Página nueva"
            ayuda="Página nueva"
            onClick={() => {
              const id = paginaNueva();
              if (id) onPagina(id);
            }}
          >
            <Plus size={16} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton
            ref={opciones}
            variant="icon"
            size="sm"
            aria-label={`Opciones de la página ${nombre(pagina)}`}
            aria-haspopup="menu"
            ayuda="Opciones de la página"
            onClick={() => opciones.current && abrirMenu(pagina.id, opciones.current.getBoundingClientRect())}
          >
            <MoreHorizontal size={16} aria-hidden="true" />
          </PulsoButton>
        </div>
      ) : null}
      {menu && paginaDelMenu ? (
        <MenuPagina
          lugar={menu.lugar}
          tablero={tablero}
          pagina={paginaDelMenu}
          fuente={fuente}
          alCerrar={(devolver) => {
            setMenu(null);
            if (devolver) enfocarPestana(paginaDelMenu.id);
          }}
          bases={bases.varias ? bases.lista.filter((b) => !b.faltante).map((b) => ({ base_datos: b.base_datos, rotulo: b.rotulo })) : []}
          baseActual={baseDePagina(tablero, paginaDelMenu, bases.predeterminada)}
          alBasar={(base) => pedirBase(paginaDelMenu, base)}
          alRenombrar={() => {
            if (paginaDelMenu.id !== pagina.id) onPagina(paginaDelMenu.id);
            setRenombrando(paginaDelMenu.id);
          }}
          alDuplicar={(op) => {
            const id = copiarPagina(paginaDelMenu.id, op);
            if (id) onPagina(id);
          }}
          alBorrar={() => {
            const abierta = quitarPagina(paginaDelMenu.id);
            if (abierta && paginaDelMenu.id === pagina.id) onPagina(abierta);
          }}
        />
      ) : null}
      {paginaDelCambio ? (
        <CambioDeBaseDePagina
          pagina={paginaDelCambio}
          base={cambio?.base ?? null}
          alCerrar={() => setCambio(null)}
          alConfirmar={(base) => {
            basarPagina(paginaDelCambio.id, base);
            setCambio(null);
          }}
        />
      ) : null}
    </div>
  );
}
