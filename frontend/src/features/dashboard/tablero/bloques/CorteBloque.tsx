/**
 * Bloque de Filtro: un filtro del lector colocado en la página, con sus
 * categorías como fichas (prototipo aprobado, `bloques.js`, `corteBloque`).
 *
 * La pregunta es `aspecto.variable` y tiene que estar entre los filtros que el
 * tablero declara. Elegir una categoría cambia el filtro del lector de toda la
 * página (`alCambiarFiltro`), igual que la barra de filtros: con
 * `cruzar_dos`, se suma a otro filtro; sin él, lo reemplaza. En el editor las
 * fichas se ven, pero no filtran. Los rótulos de las categorías llegan en el
 * contexto (`categorias`); el código de una categoría no se muestra.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { siguienteFiltro } from "../vista/BarraFiltros";
import { BloqueMarco, rotuloCortoDe, textoDelAspecto } from "./BloqueMarco";
import { EstadoPorCompletar, EstadoVacio } from "./estados";

export function CorteBloque({ bloque, contexto, alCambiarFiltro }: BloqueProps) {
  const variable = textoDelAspecto(bloque.aspecto, "variable");
  const categorias = variable ? contexto.categorias?.[variable] : undefined;
  const nombre = variable ? (rotuloCortoDe(bloque, contexto, variable) ?? "Filtro") : "Filtro";
  const elegido = variable ? (contexto.filtro.find((f) => f.variable === variable)?.codigo ?? null) : null;
  const editor = contexto.modo === "editor";
  const elegir = (codigo: string | null) => {
    if (!variable || editor || !alCambiarFiltro) return;
    alCambiarFiltro(siguienteFiltro(contexto.filtro, variable, codigo, contexto.cruzarDos ?? false));
  };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} tituloOpcional>
      {!variable ? (
        <EstadoPorCompletar titulo="Sin filtro" instruccion="Elige en el panel uno de los filtros del tablero." modo={contexto.modo} />
      ) : !categorias || !Object.keys(categorias).length ? (
        <EstadoVacio titulo="Sin categorías" detalle="Las categorías de este filtro todavía no llegan a la vista." />
      ) : (
        <div className="tb-corte-bloque" role="group" aria-label={nombre}>
          <span className="tb-filtro-rot">{nombre}</span>
          <div className="tb-fichas">
            <button type="button" className={`tb-ficha${elegido === null ? " is-activo" : ""}`} aria-pressed={elegido === null} disabled={editor} onClick={() => elegir(null)}>
              Todos
            </button>
            {Object.entries(categorias).map(([codigo, etiqueta]) => (
              <button
                key={codigo}
                type="button"
                className={`tb-ficha${elegido === codigo ? " is-activo" : ""}`}
                aria-pressed={elegido === codigo}
                disabled={editor}
                onClick={() => elegir(elegido === codigo ? null : codigo)}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        </div>
      )}
    </BloqueMarco>
  );
}
