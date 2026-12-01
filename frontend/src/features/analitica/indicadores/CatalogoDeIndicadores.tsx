// El catálogo de indicadores (prototipo, `vCatalogo` y `filaInd`): una rejilla
// con roles de tabla, agrupada por dimensión, con el chip del nivel del estudio,
// y una fila por indicador con su tipo, su valor, su lectura y cuántos lo usan.
// Los componentes de un índice van sangrados bajo él. La fila elegida es la de
// la ficha; las flechas recorren las filas (patrón de Carga › Variables).
// El nombre de cada dimensión se edita en su fila; una dimensión sin
// indicadores se puede quitar (decisión 18).

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { PulsoInput } from "../../../components/PulsoInput";
import { Skeleton } from "../../../components/Skeleton";
import type { DimensionDeIndicadores, Indicador } from "../../../api/indicadores";
import { Search } from "../../../vendor/lucide-react";
import { LecturaDeCifra, ValorDeCifra } from "./CifraDelIndicador";
import {
  NOMBRE_DE_TIPO,
  formatoNumero,
  nivelDe,
  type FiltroDeCatalogo,
  type GrupoDelCatalogo,
} from "./modeloDeIndicadores";
import { SegmentadoDeIndicadores, type OpcionSegmentada } from "./SegmentadoDeIndicadores";
import type { CifraLeida } from "./store";

/** El nombre de una dimensión, editable en su fila: se guarda al salir o con Enter; Escape lo deja como estaba. */
function NombreDeDimension({ dim, nivel, onRenombrar }: {
  dim: DimensionDeIndicadores;
  nivel: string;
  onRenombrar: (id: string, nombre: string) => Promise<boolean>;
}) {
  const [texto, setTexto] = useState(dim.nombre);
  useEffect(() => setTexto(dim.nombre), [dim.nombre]);
  const confirmar = async () => {
    if (texto.trim() === dim.nombre.trim()) return;
    const ok = await onRenombrar(dim.id, texto);
    if (!ok) setTexto(dim.nombre);
  };
  return (
    <input
      id={`ind-dimension-${dim.id}`}
      className="ind-nombre-editable ind-nombre-editable--dimension"
      aria-label={`Nombre de ${dim.nombre ? `la ${nivel.toLocaleLowerCase("es-PE")} ${dim.nombre}` : `la ${nivel.toLocaleLowerCase("es-PE")} sin nombre`}`}
      placeholder="Sin nombre"
      value={texto}
      maxLength={120}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => void confirmar()}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setTexto(dim.nombre);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

const FILTROS: readonly OpcionSegmentada<FiltroDeCatalogo>[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "avisos", rotulo: "Con avisos" },
  { valor: "sinuso", rotulo: "Sin uso" },
];

export function CatalogoDeIndicadores({
  grupos,
  total,
  cifras,
  usos,
  elegido,
  onElegir,
  busqueda,
  onBuscar,
  filtro,
  onFiltrar,
  dimensiones,
}: {
  grupos: readonly GrupoDelCatalogo[];
  /** Indicadores de la base, antes de buscar y filtrar. */
  total: number;
  cifras: Readonly<Record<string, CifraLeida>>;
  /** Cuántos usos tiene cada indicador; `null` mientras no se leen. */
  usos: (id: string) => number | null;
  elegido: string | null;
  /** `puntero`: con el ratón; `teclado`: con las flechas o Enter. */
  onElegir: (id: string, origen: "puntero" | "teclado") => void;
  busqueda: string;
  onBuscar: (texto: string) => void;
  filtro: FiltroDeCatalogo;
  onFiltrar: (filtro: FiltroDeCatalogo) => void;
  /** Edición de las dimensiones; sin ella los nombres son de lectura. */
  dimensiones?: {
    nivel: string;
    onAgregar: () => void;
    onRenombrar: (id: string, nombre: string) => Promise<boolean>;
    sePuedeQuitar: (id: string) => boolean;
    onQuitar: (id: string) => void;
  };
}) {
  const raiz = useRef<HTMLDivElement>(null);
  const visibles = grupos.reduce((n, g) => n + g.filas.length, 0);

  // La fila elegida se trae a la vista cuando cambia; al abrir la pestaña no, para no mover la página entera.
  const previo = useRef(elegido);
  useEffect(() => {
    if (previo.current === elegido) return;
    previo.current = elegido;
    if (!elegido) return;
    raiz.current?.querySelector<HTMLElement>(`[data-clave="${CSS.escape(elegido)}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [elegido]);

  // Enter y espacio los atiende el botón; las flechas pasan al botón de la fila vecina y la eligen.
  const mover = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const filas = [...(raiz.current?.querySelectorAll<HTMLElement>("[data-clave]") ?? [])];
    const i = filas.findIndex((f) => f.dataset.clave === id);
    const siguiente = filas[e.key === "ArrowDown" ? i + 1 : i - 1];
    if (!siguiente?.dataset.clave) return;
    e.preventDefault();
    siguiente.querySelector<HTMLButtonElement>(".ind-fila-boton")?.focus();
    onElegir(siguiente.dataset.clave, "teclado");
  };

  // Sin elegido, la primera fila visible recibe el tabulador.
  const primera = grupos.find((g) => g.filas.length)?.filas[0]?.indicador.id ?? null;
  const conFoco = elegido && grupos.some((g) => g.filas.some((f) => f.indicador.id === elegido)) ? elegido : primera;

  const fila = (ind: Indicador, profundidad: number) => {
    const leida = cifras[ind.id];
    const resumen = leida?.fase === "lista" ? leida.resumen : null;
    const n = usos(ind.id);
    return (
      <div
        key={ind.id}
        className="ind-fila ind-fila--indicador"
        role="row"
        data-clave={ind.id}
        data-qa-geometry-member
        data-profundidad={profundidad || undefined}
        aria-selected={ind.id === elegido}
        // El clic en cualquier punto de la fila elige el indicador, como su botón.
        data-clic-delegado="la fila elige el indicador, igual que el botón del nombre"
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest(".ind-fila-boton")) return;
          onElegir(ind.id, "puntero");
        }}
      >
        <span role="rowheader" className="ind-fila-nombre">
          <button
            type="button"
            className="ind-fila-boton"
            tabIndex={ind.id === conFoco ? 0 : -1}
            aria-current={ind.id === elegido ? "true" : undefined}
            onClick={(e) => onElegir(ind.id, e.detail === 0 ? "teclado" : "puntero")}
            onKeyDown={(e) => mover(e, ind.id)}
          >
            {ind.nombre}
          </button>
        </span>
        <span role="cell"><span className="ind-chip-tipo">{NOMBRE_DE_TIPO[ind.tipo]}</span></span>
        <span role="cell" className="ind-fila-valor">
          {resumen ? (
            <ValorDeCifra ind={ind} celda={resumen.total} resumen={resumen} />
          ) : leida?.fase === "error" ? (
            <span className="ind-valor ind-valor--sin" title={leida.mensaje}>Sin cifra</span>
          ) : (
            <Skeleton ancho={56} />
          )}
        </span>
        <span role="cell" className="ind-fila-lectura">
          {resumen ? <LecturaDeCifra ind={ind} celda={resumen.total} resumen={resumen} /> : leida?.fase === "error" ? null : <Skeleton ancho={72} />}
        </span>
        <span role="cell" className="ind-fila-usos">{n === null ? "" : formatoNumero(n, 0)}</span>
      </div>
    );
  };

  return (
    <PanelDeMesa
      zona="indicadores-catalogo"
      titulo="Catálogo"
      conteo={visibles === total ? total : `${formatoNumero(visibles, 0)} de ${formatoNumero(total, 0)}`}
      etiquetaCuerpo="Catálogo de indicadores"
      acciones={total > 0 || dimensiones ? (
        <div className="ind-catalogo-herramientas">
          <label className="ind-buscar">
            <Search size={14} aria-hidden="true" />
            <span className="pulso-sr-only">Buscar indicador</span>
            <PulsoInput size="sm" type="search" value={busqueda} onChange={(e) => onBuscar(e.target.value)} placeholder="Buscar indicador" />
          </label>
          <SegmentadoDeIndicadores etiqueta="Filtro del catálogo" valor={filtro} opciones={FILTROS} onCambio={onFiltrar} />
          {dimensiones ? (
            <PulsoButton variant="secondary" size="sm" onClick={dimensiones.onAgregar}>
              Agregar {dimensiones.nivel.toLocaleLowerCase("es-PE")}
            </PulsoButton>
          ) : null}
        </div>
      ) : undefined}
    >
      {total === 0 && !grupos.length ? (
        // C5 categoría 1: la base no tiene indicadores ni dimensiones que migrar.
        <EstadoVacio tamano="normal" icono={<Search size={18} />} titulo="La base no tiene indicadores" />
      ) : visibles === 0 && total > 0 ? (
        <EstadoVacio tamano="normal" icono={<Search size={18} />} titulo="Ningún indicador coincide con la búsqueda o el filtro" />
      ) : (
        <div ref={raiz} className="ind-tabla" role="table" aria-label="Indicadores de la base">
          <div className="ind-cabecera" role="rowgroup">
            <div className="ind-fila" role="row">
              <span role="columnheader">Indicador</span>
              <span role="columnheader">Tipo</span>
              <span role="columnheader" className="ind-fila-valor">Valor</span>
              <span role="columnheader">Lectura</span>
              <span role="columnheader" className="ind-fila-usos">Usos</span>
            </div>
          </div>
          {grupos.map((g) => (
            <div
              key={g.clave}
              className="ind-grupo"
              role="rowgroup"
              aria-label={g.dimension ? g.dimension.nombre || "Sin nombre" : "Sin dimensión"}
              // C1: las filas de una dimensión son una colección; su alto lo da el texto, no se iguala.
              data-qa-geometry-group={`analitica/indicadores-filas-${g.clave}`}
              data-qa-geometry-contract="intrinsic"
            >
              <div className="ind-grupo-titulo" role="row">
                <span role="rowheader" className="ind-grupo-rotulo">
                  {g.dimension ? <span className="ind-chip-nivel">{nivelDe(g.dimension)}</span> : null}
                  {g.dimension && dimensiones ? (
                    <NombreDeDimension dim={g.dimension} nivel={nivelDe(g.dimension)} onRenombrar={dimensiones.onRenombrar} />
                  ) : (
                    <span className="ind-grupo-nombre">{g.dimension ? g.dimension.nombre || "Sin nombre" : "Sin dimensión"}</span>
                  )}
                </span>
                <span role="cell" className="ind-fila-usos">
                  {g.dimension && dimensiones && dimensiones.sePuedeQuitar(g.dimension.id) ? (
                    <PulsoButton
                      variant="secondary"
                      size="sm"
                      aria-label={`Quitar ${g.dimension.nombre ? `la ${nivelDe(g.dimension).toLocaleLowerCase("es-PE")} ${g.dimension.nombre}` : `la ${nivelDe(g.dimension).toLocaleLowerCase("es-PE")} sin nombre`}`}
                      onClick={() => g.dimension && dimensiones.onQuitar(g.dimension.id)}
                    >
                      Quitar
                    </PulsoButton>
                  ) : formatoNumero(g.filas.length, 0)}
                </span>
              </div>
              {g.filas.length ? g.filas.map((f) => fila(f.indicador, f.profundidad)) : (
                <div className="ind-fila ind-fila--nota" role="row">
                  <span role="cell">Sin indicadores</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </PanelDeMesa>
  );
}
