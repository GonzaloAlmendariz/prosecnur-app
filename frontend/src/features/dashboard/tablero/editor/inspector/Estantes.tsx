/**
 * Los roles "Comparar por" y "Filtro" del bloque (etapa E3; contrato E3, D9):
 * el segmento de un cruce y el filtro fijo del bloque, con la regla del motor
 * de hasta dos preguntas entre filtros y segmento. Van como casillas junto a la
 * de la pregunta (`Casilla`), arriba del panel. Lo que no se puede elegir sale
 * apagado y con su causa.
 *
 * El filtro fijo se aplica por código antes de calcular y rige sobre el filtro
 * del lector en esa misma pregunta (aviso `filtro_fijo_prevalece`).
 */

import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { Filter, Split } from "../../../../../vendor/lucide-react";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, RotulosDeBase, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { opcionesDePreguntas, type OpcionDePregunta } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { parcharBloque, reemplazarBloque } from "./accionesInspector";
import { Casilla } from "./Casilla";
import { bloqueQueComparaPor, bloqueSinCompararPor, causaSinCompararPor, filtroFijoPosible, preguntasConCategorias, segmentoPosible } from "./modeloInspector";
import { useCapasVigentes } from "../../estado/baseVigente";

const SIN = "__sin";

export type EstantesProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  contexto: ContextoDeBloque;
};

/** Las preguntas que no se pueden elegir salen apagadas, con su causa debajo. */
function opciones(vs: readonly VariableDeFuente[], rotulos: RotulosDeBase, posible: (v: string) => { ok: boolean; causa: string | null }): OpcionDePregunta[] {
  return opcionesDePreguntas(vs, rotulos, (v) => {
    const p = posible(v);
    return p.ok ? null : (p.causa ?? "No se puede elegir en este bloque.");
  });
}

const OPCION_SIN_FILTRO: OpcionDePregunta = { valor: SIN, rotulo: "Sin filtro" };

const OPCION_SIN_COMPARAR: OpcionDePregunta = { valor: SIN, rotulo: "Sin comparar" };

export function Estantes({ bloque, tablero, fuente, contexto }: EstantesProps) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  const pagina = contexto.filtroDePagina ?? null;
  const candidatas = preguntasConCategorias([...fuente.values()]).filter((v) => !capas.excluidas.includes(v.variable));
  const deSegmento = c ? opciones(candidatas, capas.rotulos, (v) => segmentoPosible(bloque, pagina, v)) : [];
  const deFiltro = c ? opciones(candidatas, capas.rotulos, (v) => filtroFijoPosible(bloque, pagina, v)) : [];
  const filtro = c?.filtro ?? null;
  const variableDelFiltro = filtro ? fuente.get(filtro.variable) : undefined;
  const segmento = c?.cruce ? deSegmento.find((o) => o.valor === c.cruce) : undefined;
  const delFiltro = filtro ? deFiltro.find((o) => o.valor === filtro.variable) : undefined;
  const categoria = filtro ? (variableDelFiltro?.categorias.find((k) => k.codigo === filtro.codigo)?.etiqueta ?? filtro.codigo) : null;
  const sinConsulta = !c || bloque.tipo === "fila_cifras";
  const compararPor = (v: string) => reemplazarBloque(bloque, v === SIN ? bloqueSinCompararPor(bloque) : bloqueQueComparaPor(bloque, v));
  const filtrarPor = (v: string) => {
    if (!c) return undefined;
    if (v === SIN) return parcharBloque(bloque.id, { consulta: { ...c, filtro: null } });
    const elegida = fuente.get(v);
    const primera = elegida?.categorias[0]?.codigo;
    if (!elegida || primera === undefined) return undefined;
    // El bloque guarda el enunciado del filtro: su pie lo nombra también en el visor, que no tiene la fuente.
    const previos = bloque.aspecto.enunciados;
    const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
    return parcharBloque(bloque.id, {
      consulta: { ...c, filtro: { variable: v, codigo: primera } },
      aspecto: { ...bloque.aspecto, enunciados: { ...base, [v]: elegida.etiqueta } },
    });
  };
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
            // "Sin comparar" va siempre primera, como "Sin filtro" en la casilla de al lado.
            opciones={[OPCION_SIN_COMPARAR, ...deSegmento]}
            // Elegir la pregunta convierte el gráfico en Cruce (conserva pregunta, filtro y título); quitarla lo
            // devuelve al tipo que tenía.
            alElegir={compararPor}
          />
        ) : null}
        soltar={c ? { opciones: deSegmento, alSoltar: compararPor } : undefined}
      />
      <Casilla
        icono={Filter}
        nombre="Filtro"
        valor={filtro ? `${delFiltro?.rotulo ?? filtro.variable}: ${categoria}` : null}
        titulo={delFiltro?.enunciado}
        vacio="Sin filtro"
        causa={sinConsulta ? (bloque.tipo === "fila_cifras" ? "No aplica a una fila de cifras." : "El bloque no tiene pregunta.") : c.comparar_bases?.length ? "No aplica a un gráfico que compara entre bases." : null}
        accion={c ? (
          <SelectorDePregunta
            boton={filtro ? "Cambiar" : "Elegir"}
            ariaLabel="Filtro del bloque"
            valor={filtro?.variable ?? SIN}
            opciones={[OPCION_SIN_FILTRO, ...deFiltro]}
            alElegir={filtrarPor}
          />
        ) : null}
        soltar={c && !sinConsulta ? { opciones: deFiltro, alSoltar: filtrarPor } : undefined}
      >
        {c && filtro && variableDelFiltro ? (
          <PulsoField label="Categoría" hint={pagina ? "Se suma al filtro fijo de la página." : "El bloque muestra solo esta categoría."}>
            <PulsoSelect
              size="sm"
              value={filtro.codigo}
              options={variableDelFiltro.categorias.map((k) => ({ value: k.codigo, label: k.etiqueta ?? k.codigo }))}
              onValueChange={(codigo) => parcharBloque(bloque.id, { consulta: { ...c, filtro: { variable: filtro.variable, codigo } } })}
            />
          </PulsoField>
        ) : null}
      </Casilla>
    </>
  );
}
