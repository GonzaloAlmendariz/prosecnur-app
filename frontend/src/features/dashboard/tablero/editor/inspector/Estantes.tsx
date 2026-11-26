/**
 * El rol "Comparar por" del bloque (etapa E3; contrato E3, D9): el segmento de un
 * cruce, con la regla del motor de hasta dos preguntas entre filtros y segmento.
 * Va como casilla junto a la de la pregunta (`Casilla`), arriba del panel. Lo que
 * no se puede elegir sale apagado y con su causa. El filtro fijo del bloque vive
 * en la pestaña Filtros (`filtros/CasillaDeFiltroFijo.tsx`).
 */

import { Split } from "../../../../../vendor/lucide-react";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, RotulosDeBase, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { opcionesDePreguntas, type OpcionDePregunta } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { reemplazarBloque } from "./accionesInspector";
import { Casilla } from "./Casilla";
import { bloqueQueComparaPor, bloqueSinCompararPor, causaSinCompararPor, preguntasConCategorias, segmentoPosible } from "./modeloInspector";
import { useCapasVigentes } from "../../estado/baseVigente";
import { CAPACIDAD_DE_RESUMENES } from "../../modelo/capacidadDeTipos";
import { resumenDe } from "../../modelo/catalogo";

const SIN = "__sin";

export type EstantesProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  contexto: ContextoDeBloque;
};

/** Las preguntas que no se pueden elegir salen apagadas, con su causa debajo. */
export function opciones(vs: readonly VariableDeFuente[], rotulos: RotulosDeBase, posible: (v: string) => { ok: boolean; causa: string | null }): OpcionDePregunta[] {
  return opcionesDePreguntas(vs, rotulos, (v) => {
    const p = posible(v);
    return p.ok ? null : (p.causa ?? "No se puede elegir en este bloque.");
  });
}

const OPCION_SIN_COMPARAR: OpcionDePregunta = { valor: SIN, rotulo: "Sin comparar" };

export function Estantes({ bloque, tablero, fuente, contexto }: EstantesProps) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  const pagina = contexto.filtroDePagina ?? null;
  const candidatas = preguntasConCategorias([...fuente.values()]).filter((v) => !capas.excluidas.includes(v.variable));
  // Una brecha (2 a 4 grupos) o una pregunta filtro con su subpregunta (hasta 3) no se parten por más grupos de los que
  // dibujan: la pregunta sale apagada con la frase de la tabla de capacidad.
  const resumen = resumenDe(bloque);
  // Total y línea por nivel parte la pregunta por sus niveles: los elige su propia casilla y no se quitan.
  // La cobertura toma las bases del estudio y no se parte por ninguna pregunta.
  if (resumen === "lineas_nivel" || resumen === "cobertura") return null;
  const topeDeGrupos = resumen === "brecha" || resumen === "salto" ? CAPACIDAD_DE_RESUMENES[resumen].topes.grupos : undefined;
  const posible = (v: string) => {
    const p = segmentoPosible(bloque, pagina, v);
    const n = fuente.get(v)?.categorias.length ?? 0;
    if (p.ok && topeDeGrupos && ((topeDeGrupos.maximo !== undefined && n > topeDeGrupos.maximo) || (topeDeGrupos.minimo !== undefined && n < topeDeGrupos.minimo))) return { ok: false, causa: topeDeGrupos.causa };
    return p;
  };
  const deSegmento = c ? opciones(candidatas, capas.rotulos, posible) : [];
  const segmento = c?.cruce ? deSegmento.find((o) => o.valor === c.cruce) : undefined;
  const compararPor = (v: string) => reemplazarBloque(bloque, v === SIN ? bloqueSinCompararPor(bloque) : bloqueQueComparaPor(bloque, v));
  return (
    <>
      <Casilla
        icono={Split}
        nombre="Comparar por"
        valor={segmento?.rotulo ?? null}
        titulo={segmento?.enunciado}
        vacio="Sin comparar"
        causa={c ? causaSinCompararPor(bloque, c.variables[0] ? (fuente.get(c.variables[0])?.tipo ?? null) : null) : "El bloque no tiene pregunta."}
        accion={c ? (
          <SelectorDePregunta
            boton={segmento ? "Cambiar" : "Elegir"}
            ariaLabel="Comparar por"
            valor={c.cruce ?? SIN}
            // "Sin comparar" va siempre primera, como "Sin filtro" en la casilla del filtro fijo.
            opciones={[OPCION_SIN_COMPARAR, ...deSegmento]}
            // Elegir la pregunta convierte el gráfico en Cruce (conserva pregunta, filtro y título); quitarla lo
            // devuelve al tipo que tenía.
            alElegir={compararPor}
          />
        ) : null}
        soltar={c ? { opciones: deSegmento, alSoltar: compararPor } : undefined}
      />
    </>
  );
}
