/**
 * Datos de Total y línea por nivel: la pregunta de niveles (`cruce`) y hasta tres series, cada una una
 * agrupación de la pregunta o una de sus opciones. Sin series, el motor toma la primera agrupación.
 */

import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { Split, TrendingUp } from "../../../../../vendor/lucide-react";
import { useCapasVigentes } from "../../estado/baseVigente";
import { LINEAS_NIVEL_SERIES, type Bloque, type Filtro, type Tablero, type VariableDeFuente } from "../../modelo/tipos";
import { opcionesDePreguntas } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { nivelesDeLinea } from "../galeria/resumenes";
import { parcharBloque } from "./accionesInspector";
import { Casilla } from "./Casilla";
import { consultaConNiveles, consultaConSeries, conSerie, seriesOfrecidas } from "./modeloDelResumen";
import { SeccionDelInspector } from "./SeccionDelInspector";

type Props = { bloque: Bloque; tablero: Tablero; fuente: ReadonlyMap<string, VariableDeFuente>; filtroDePagina: Filtro | null };

export function LineaPorNivel({ bloque, tablero, fuente, filtroDePagina }: Props) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  if (!c?.lineas_nivel) return null;
  const variables = [...fuente.values()].filter((v) => !capas.excluidas.includes(v.variable));
  const niveles = opcionesDePreguntas(nivelesDeLinea({ bloque, variables, filtroDePagina }), capas.rotulos);
  const nivel = niveles.find((o) => o.valor === c.cruce);
  const series = c.lineas_nivel.series;
  const ofrecidas = seriesOfrecidas(fuente.get(c.variables[0] ?? ""), capas.agrupaciones[c.variables[0] ?? ""] ?? []);
  const lleno = series.length >= LINEAS_NIVEL_SERIES;
  const cambiarNiveles = (v: string) => {
    if (v !== c.cruce) parcharBloque(bloque.id, { consulta: consultaConNiveles(c, v) });
  };
  return (
    <>
      <Casilla
        icono={Split}
        nombre="Niveles"
        valor={nivel?.rotulo ?? c.cruce}
        titulo={nivel?.enunciado}
        vacio="Sin elegir"
        accion={<SelectorDePregunta boton="Cambiar" ariaLabel="Niveles" valor={c.cruce ?? undefined} opciones={niveles} alElegir={cambiarNiveles} />}
        soltar={{ opciones: niveles, alSoltar: cambiarNiveles }}
      />
      <SeccionDelInspector icono={TrendingUp} titulo="Series" resumen={series.length ? `${series.length} de ${LINEAS_NIVEL_SERIES}` : "Primera agrupación"}>
        {ofrecidas.length ? (
          <ul className="tablero-insp-items" aria-label="Series de la línea" data-qa-geometry-group="tablero/inspector/series" data-qa-geometry-contract="intrinsic">
            {ofrecidas.map((s) => {
              const on = series.includes(s.valor);
              return (
                <li key={s.valor} data-qa-geometry-member>
                  <PulsoSwitch
                    size="sm"
                    label={s.rotulo}
                    checked={on}
                    disabled={!on && lleno}
                    onCheckedChange={(si) => parcharBloque(bloque.id, { consulta: consultaConSeries(c, conSerie(series, s.valor, si)) })}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="tablero-insp-nota">La pregunta no tiene agrupaciones ni opciones.</p>
        )}
        {lleno ? <p className="tablero-insp-nota">{`Hasta ${LINEAS_NIVEL_SERIES} series.`}</p> : null}
      </SeccionDelInspector>
    </>
  );
}
