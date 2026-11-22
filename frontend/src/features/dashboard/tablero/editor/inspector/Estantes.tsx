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
import { medidaPara } from "../../modelo/compatibles";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { opcionesDePreguntas, type OpcionDePregunta } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { parcharBloque } from "./accionesInspector";
import { Casilla } from "./Casilla";
import { filtroFijoPosible, preguntasConCategorias, segmentoPosible } from "./modeloInspector";

const SIN = "__sin";

export type EstantesProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  contexto: ContextoDeBloque;
};

/** Las preguntas que no se pueden elegir salen apagadas, con su causa debajo. */
function opciones(vs: readonly VariableDeFuente[], tablero: Tablero, posible: (v: string) => { ok: boolean; causa: string | null }): OpcionDePregunta[] {
  return opcionesDePreguntas(vs, tablero.rotulos, (v) => {
    const p = posible(v);
    return p.ok ? null : (p.causa ?? "No se puede elegir en este bloque.");
  });
}

const OPCION_SIN_FILTRO: OpcionDePregunta = { valor: SIN, rotulo: "Sin filtro" };

/** Causa por la que el bloque no compara por otra pregunta, o `null` si puede. */
export function causaSinComparar(bloque: Bloque): string | null {
  if (bloque.tipo === "fila_cifras") return "No aplica a una fila de cifras.";
  return medidaPara(bloque.tipo, "unica") === "cruce" ? null : "Solo el tipo Cruce compara por otra pregunta.";
}

export function Estantes({ bloque, tablero, fuente, contexto }: EstantesProps) {
  const c = bloque.consulta;
  const pagina = contexto.filtroDePagina ?? null;
  const candidatas = preguntasConCategorias([...fuente.values()]).filter((v) => !tablero.excluidas.includes(v.variable));
  const deSegmento = c ? opciones(candidatas, tablero, (v) => segmentoPosible(bloque, pagina, v)) : [];
  const deFiltro = c ? opciones(candidatas, tablero, (v) => filtroFijoPosible(bloque, pagina, v)) : [];
  const filtro = c?.filtro ?? null;
  const variableDelFiltro = filtro ? fuente.get(filtro.variable) : undefined;
  const segmento = c?.cruce ? deSegmento.find((o) => o.valor === c.cruce) : undefined;
  const delFiltro = filtro ? deFiltro.find((o) => o.valor === filtro.variable) : undefined;
  const categoria = filtro ? (variableDelFiltro?.categorias.find((k) => k.codigo === filtro.codigo)?.etiqueta ?? filtro.codigo) : null;
  const sinConsulta = !c || bloque.tipo === "fila_cifras";
  return (
    <>
      <Casilla
        icono={Split}
        nombre="Comparar por"
        valor={segmento?.rotulo ?? null}
        titulo={segmento?.enunciado}
        vacio="Sin elegir"
        causa={c ? causaSinComparar(bloque) : "El bloque no tiene pregunta."}
        accion={c ? (
          <SelectorDePregunta
            boton={segmento ? "Cambiar" : "Elegir"}
            ariaLabel="Comparar por"
            valor={c.cruce ?? undefined}
            opciones={deSegmento}
            alElegir={(v) => parcharBloque(bloque.id, { consulta: { ...c, cruce: v } })}
          />
        ) : null}
      />
      <Casilla
        icono={Filter}
        nombre="Filtro"
        valor={filtro ? `${delFiltro?.rotulo ?? filtro.variable}: ${categoria}` : null}
        titulo={delFiltro?.enunciado}
        vacio="Sin filtro"
        causa={sinConsulta ? (bloque.tipo === "fila_cifras" ? "No aplica a una fila de cifras." : "El bloque no tiene pregunta.") : null}
        accion={c ? (
          <SelectorDePregunta
            boton={filtro ? "Cambiar" : "Elegir"}
            ariaLabel="Filtro del bloque"
            valor={filtro?.variable ?? SIN}
            opciones={[OPCION_SIN_FILTRO, ...deFiltro]}
            alElegir={(v) => {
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
            }}
          />
        ) : null}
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
