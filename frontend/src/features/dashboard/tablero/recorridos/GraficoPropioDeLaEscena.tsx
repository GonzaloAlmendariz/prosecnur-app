/**
 * Un gráfico propio del recorrido en el grupo Encuadre (contrato de escenas, 1.9; diseño, "Un gráfico propio es un
 * bloque que vive en el recorrido"): se arma con las mismas casillas que el inspector de Diseño, Pregunta,
 * Comparar por y Filtro (`Casilla`, `SelectorDePregunta`), y con las mismas reglas puras del inspector
 * (`bloqueDePregunta`, `bloqueQueComparaPor`, `segmentoPosible`, `filtroFijoPosible`). Lo que no se puede elegir
 * sale apagado y con su causa.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { BarChartHorizontal, Filter, MessageCircleQuestion, Split, X } from "../../../../vendor/lucide-react";
import { opcionesDePreguntas, type OpcionDePregunta } from "../editor/controles/modeloSelector";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";
import { Casilla } from "../editor/inspector/Casilla";
import { bloqueQueComparaPor, bloqueSinCompararPor, causaSinCompararPor, filtroFijoPosible, preguntasConCategorias, segmentoPosible } from "../editor/inspector/modeloInspector";
import { bloqueDeGrafico } from "../escenas/entradas";
import { bloqueDePregunta } from "../modelo/compatibles";
import type { GraficoPropio, VariableDeFuente } from "../modelo/tipos";
import { graficoPropioCambiado, graficoPropioQuitado } from "./accionesDeEscenas";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";

const SIN = "__sin";
const OPCION_SIN_COMPARAR: OpcionDePregunta = { valor: SIN, rotulo: "Sin comparar" };
const OPCION_SIN_FILTRO: OpcionDePregunta = { valor: SIN, rotulo: "Sin filtro" };

/** Las preguntas que el gráfico propio puede mostrar: las de la fuente que no son abiertas. */
export const preguntasDeGraficoPropio = (vs: readonly VariableDeFuente[]) => vs.filter((v) => v.tipo !== "numerica" || v.opciones.length > 0);

export function GraficoPropioDeLaEscena({ grafico }: { grafico: GraficoPropio }) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const variables = c.variables ?? new Map<string, VariableDeFuente>();
  const rotulos = c.rotulos ?? {};
  const bloque = bloqueDeGrafico(grafico);
  const consulta = grafico.consulta;
  const pregunta = consulta.variables[0] ? variables.get(consulta.variables[0]) : undefined;
  const todas = opcionesDePreguntas(preguntasDeGraficoPropio([...variables.values()]), rotulos);
  const conCategorias = preguntasConCategorias([...variables.values()]);
  const deSegmento = opcionesDePreguntas(conCategorias, rotulos, (v) => {
    const p = segmentoPosible(bloque, null, v);
    return p.ok ? null : (p.causa ?? "No se puede elegir en este gráfico.");
  });
  const deFiltro = opcionesDePreguntas(conCategorias, rotulos, (v) => {
    const p = filtroFijoPosible(bloque, null, v);
    return p.ok ? null : (p.causa ?? "No se puede elegir en este gráfico.");
  });
  const cambiar = (cambios: Partial<Omit<GraficoPropio, "id">>) => graficoPropioCambiado(a.recorrido.id, grafico.id, cambios);
  const elegirPregunta = (nombre: string) => {
    const v = variables.get(nombre);
    if (!v) return;
    const de = bloqueDePregunta(v, null);
    cambiar({ tipo: de.tipo, consulta: { ...de.consulta, filtro: consulta.filtro, base_datos: consulta.base_datos }, aspecto: { ...grafico.aspecto, titulo: de.titulo } });
  };
  const compararPor = (v: string) => {
    const r = v === SIN ? bloqueSinCompararPor(bloque) : bloqueQueComparaPor(bloque, v);
    if (r.consulta) cambiar({ tipo: r.tipo, consulta: r.consulta, aspecto: r.aspecto });
  };
  const filtrarPor = (v: string) => {
    if (v === SIN) return cambiar({ consulta: { ...consulta, filtro: null } });
    const primera = variables.get(v)?.categorias[0]?.codigo;
    if (primera !== undefined) cambiar({ consulta: { ...consulta, filtro: { variable: v, codigo: primera } } });
  };
  const segmento = consulta.cruce ? deSegmento.find((o) => o.valor === consulta.cruce) : undefined;
  const filtro = consulta.filtro;
  const variableDelFiltro = filtro ? variables.get(filtro.variable) : undefined;
  const categoria = filtro ? (variableDelFiltro?.categorias.find((k) => k.codigo === filtro.codigo)?.etiqueta ?? filtro.codigo) : null;
  const delFiltro = filtro ? deFiltro.find((o) => o.valor === filtro.variable) : undefined;
  const titulo = typeof grafico.aspecto.titulo === "string" && grafico.aspecto.titulo.trim() ? grafico.aspecto.titulo.trim() : "Gráfico propio";
  const unico = new Set(a.escena.encuadre.bloques.map((x) => x.bloque)).size < 2;
  return (
    <div className="tablero-arm-tarjeta" data-qa-geometry-member>
      <div className="tablero-arm-tarjeta-cab">
        <BarChartHorizontal size={15} strokeWidth={1.75} aria-hidden="true" />
        <span className="tablero-arm-tarjeta-tit">
          <b>Gráfico propio</b>
          <span title={titulo}>{titulo}</span>
        </span>
        <PulsoButton variant="icon" size="sm" aria-label="Quitar el gráfico propio" ayuda={unico ? "Es el único gráfico de la escena" : "Quitar el gráfico propio"} disabled={unico} onClick={() => graficoPropioQuitado(a.recorrido.id, a.paso.id, grafico.id)}>
          <X size={14} aria-hidden="true" />
        </PulsoButton>
      </div>
      <div className="tablero-arm-casillas">
        <Casilla
          icono={MessageCircleQuestion}
          nombre="Pregunta"
          valor={pregunta ? (todas.find((o) => o.valor === pregunta.variable)?.rotulo ?? pregunta.etiqueta) : null}
          titulo={pregunta?.etiqueta}
          vacio="Sin elegir"
          accion={<SelectorDePregunta boton={pregunta ? "Cambiar" : "Elegir"} ariaLabel="Pregunta del gráfico propio" valor={pregunta?.variable} opciones={todas} alElegir={elegirPregunta} />}
        />
        <Casilla
          icono={Split}
          nombre="Comparar por"
          valor={segmento?.rotulo ?? null}
          titulo={segmento?.enunciado}
          vacio="Sin comparar"
          causa={causaSinCompararPor(bloque, pregunta?.tipo ?? null)}
          accion={<SelectorDePregunta boton={segmento ? "Cambiar" : "Elegir"} ariaLabel="Comparar por" valor={consulta.cruce ?? SIN} opciones={[OPCION_SIN_COMPARAR, ...deSegmento]} alElegir={compararPor} />}
        />
        <Casilla
          icono={Filter}
          nombre="Filtro"
          valor={filtro ? `${delFiltro?.rotulo ?? filtro.variable}: ${categoria}` : null}
          titulo={delFiltro?.enunciado}
          vacio="Sin filtro"
          accion={<SelectorDePregunta boton={filtro ? "Cambiar" : "Elegir"} ariaLabel="Filtro del gráfico propio" valor={filtro?.variable ?? SIN} opciones={[OPCION_SIN_FILTRO, ...deFiltro]} alElegir={filtrarPor} />}
        >
          {filtro && variableDelFiltro ? (
            <PulsoField label="Categoría">
              <PulsoSelect
                size="sm"
                value={filtro.codigo}
                options={variableDelFiltro.categorias.map((k) => ({ value: k.codigo, label: k.etiqueta ?? k.codigo }))}
                onValueChange={(codigo) => cambiar({ consulta: { ...consulta, filtro: { variable: filtro.variable, codigo } } })}
              />
            </PulsoField>
          ) : null}
        </Casilla>
      </div>
    </div>
  );
}
