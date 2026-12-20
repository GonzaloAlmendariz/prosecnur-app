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
import { alternarOpcion, codigosElegidos } from "../modelo/filtroConVarias";
import { BloqueMarco, rotuloCortoDe, textoDelAspecto } from "./BloqueMarco";
import { EstadoPorCompletar, EstadoVacio } from "./estados";

export function CorteBloque({ bloque, contexto, alCambiarFiltro }: BloqueProps) {
  const variable = textoDelAspecto(bloque.aspecto, "variable");
  const categorias = variable ? contexto.categorias?.[variable] : undefined;
  const nombre = variable ? (rotuloCortoDe(bloque, contexto, variable) ?? "Filtro") : "Filtro";
  const elegidas = variable ? codigosElegidos(contexto.filtro, variable) : [];
  // Un filtro con varias opciones se usa solo: con otro filtro elegido, este va de a una.
  const conOtro = contexto.filtro.some((f) => f.variable !== variable);
  const tope = variable && !conOtro ? (contexto.opcionesALaVez?.[variable] ?? 1) : 1;
  const editor = contexto.modo === "editor";
  // Como en la barra: con tope 1 una ficha reemplaza a la otra; con más, se suman hasta el tope.
  const elegir = (codigo: string | null) => {
    if (!variable || editor || !alCambiarFiltro) return;
    alCambiarFiltro(alternarOpcion(contexto.filtro, variable, codigo, { cruzarDos: contexto.cruzarDos ?? false, tope }));
  };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} tituloOpcional>
      {!variable ? (
        <EstadoPorCompletar titulo="Sin filtro" instruccion="Se elige en el panel uno de los filtros del tablero." modo={contexto.modo} />
      ) : !categorias || !Object.keys(categorias).length ? (
        <EstadoVacio titulo="Sin categorías" detalle="Las categorías de este filtro todavía no llegan a la vista." />
      ) : (
        <div className="tb-corte-bloque" role="group" aria-label={nombre}>
          <span className="tb-filtro-rot">{nombre}</span>
          <div className="tb-fichas">
            <button type="button" className={`tb-ficha${elegidas.length === 0 ? " is-activo" : ""}`} aria-pressed={elegidas.length === 0} disabled={editor} onClick={() => elegir(null)}>
              Todos
            </button>
            {Object.entries(categorias).map(([codigo, etiqueta]) => (
              <button
                key={codigo}
                type="button"
                className={`tb-ficha${elegidas.includes(codigo) ? " is-activo" : ""}`}
                aria-pressed={elegidas.includes(codigo)}
                disabled={editor || (tope > 1 && !elegidas.includes(codigo) && elegidas.length >= tope)}
                title={tope > 1 && !elegidas.includes(codigo) && elegidas.length >= tope ? `Hasta ${tope} opciones a la vez` : undefined}
                onClick={() => elegir(codigo)}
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
