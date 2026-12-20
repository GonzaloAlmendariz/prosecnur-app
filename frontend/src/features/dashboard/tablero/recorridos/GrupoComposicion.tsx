/**
 * Grupo Reparto del panel de la escena (prototipo aprobado, `armar.js`, `grupoComposicion`; capturas
 * `armar-comp-*`): los repartos que corresponden al número de gráficos, cada uno con su miniatura y nombrado por su
 * forma; la proporción del grande donde aplica; con dos gráficos lado a lado, el filtro propio de cada uno (R7: la
 * composición "Comparación" ya no se ofrece aparte). Una escena sin gráficos elige su tipo (portada, separador,
 * texto, imagen, metodología o cierre con ficha técnica) en el grupo "Tipo de escena".
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { LayoutGrid, Type } from "../../../../vendor/lucide-react";
import { CLASES_ESCENA, esComposicionConDivision, type Composicion } from "../modelo/composiciones";
import {
  NOMBRES_DE_CLASE,
  NOMBRES_DE_COMPOSICION,
  composicionesPara,
  ponerBloqueDeLado,
  ponerClase,
  ponerComposicion,
  ponerDivision,
  ponerFiltroDeGrafico,
  ponerPagina,
} from "../modelo/operacionesDeEscenas";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { EsquemaDeClase } from "./EsquemaDeClase";
import { EsquemaDeComposicion } from "./EsquemaDeComposicion";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { filtroDeValor, opcionesDeFiltro, valorDeFiltro } from "./modeloDelArmado";
import { conTitularDePartida, titularDelBloque } from "./titularDelBloque";

const TOTAL = "__total";
const DE_PARTIDA = "__partida";
const DIVISIONES = [0.4, 0.5, 0.6, 0.66, 0.75] as const;

export function GrupoComposicion({ nombreDe }: { nombreDe: (id: string) => string }) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const e = a.escena;
  if (e.clase !== null) {
    return (
      <GrupoDelPanel grupo="composicion" titulo="Tipo de escena" icono={LayoutGrid} resumen={NOMBRES_DE_CLASE[e.clase]}>
        <div className="tablero-arm-clases" role="group" aria-label="Tipo de escena" data-qa-geometry-group="tablero/armado-clases" data-qa-geometry-contract="equal">
          {CLASES_ESCENA.map((k) => (
            <button key={k} type="button" className="tablero-arm-opcion is-esquema" aria-pressed={e.clase === k} onClick={() => a.editar((x) => ponerClase(x, k))} data-qa-geometry-member>
              <EsquemaDeClase clase={k} />
              <span>{NOMBRES_DE_CLASE[k]}</span>
            </button>
          ))}
        </div>
      </GrupoDelPanel>
    );
  }
  const claves = composicionesPara(e, a.esPropio);
  const elegir = (k: Composicion) => a.editar((x) => ponerComposicion(x, k));
  const filtros = opcionesDeFiltro(a.tablero, c.datos.categorias, c.rotulo);
  // Dos gráficos lado a lado: cada uno con su filtro (en el documento, una comparación con un lado por gráfico).
  const ladoALado = e.composicion === "comparacion" || e.composicion === "dos-lado";
  const graficos = ladoALado ? e.encuadre.bloques : [];
  const candidatos = [
    ...(a.tablero.paginas.find((p) => p.id === e.encuadre.pagina)?.bloques.filter((b) => b.consulta !== null).map((b) => b.id) ?? []),
    ...a.recorrido.graficos.map((g) => g.id),
  ];
  return (
    <GrupoDelPanel grupo="composicion" titulo="Reparto" icono={LayoutGrid} resumen={e.composicion ? NOMBRES_DE_COMPOSICION[e.composicion] : undefined}>
      <div className="tablero-arm-esquemas" role="group" aria-label="Reparto de los gráficos" data-qa-geometry-group="tablero/armado-composiciones" data-qa-geometry-contract="equal">
        {claves.map((k) => (
          <button key={k} type="button" className="tablero-arm-opcion is-esquema" aria-pressed={e.composicion === k} title={NOMBRES_DE_COMPOSICION[k]} onClick={() => elegir(k)} data-qa-geometry-member>
            <EsquemaDeComposicion composicion={k} />
            <span>{NOMBRES_DE_COMPOSICION[k]}</span>
          </button>
        ))}
      </div>
      {esComposicionConDivision(e.composicion) ? (
        <PulsoField label="Ancho del grande">
          <PulsoSelect
            size="sm"
            value={e.division === null ? DE_PARTIDA : String(e.division)}
            options={[{ value: DE_PARTIDA, label: "De partida" }, ...DIVISIONES.map((d) => ({ value: String(d), label: `${Math.round(d * 100)} %` }))]}
            onValueChange={(v) => a.editar((x) => ponerDivision(x, v === DE_PARTIDA ? null : Number(v)))}
          />
        </PulsoField>
      ) : null}
      {graficos.map((entrada, i) => {
        const lado = entrada.lado;
        return (
          <PulsoFieldRow key={`${entrada.bloque}-${lado ?? i}`} geometryGroup={`tablero/armado-lado-${i === 0 ? "a" : "b"}`} className="tablero-arm-par">
            <PulsoField label={i === 0 ? "Izquierda" : "Derecha"}>
              {lado ? (
                <PulsoSelect
                  size="sm"
                  value={entrada.bloque}
                  options={[...new Set([entrada.bloque, ...candidatos])].map((id) => ({ value: id, label: nombreDe(id) }))}
                  onValueChange={(id) => a.editar((x) => ponerBloqueDeLado(x, lado, id))}
                />
              ) : (
                <span className="tablero-arm-par-nombre">{nombreDe(entrada.bloque)}</span>
              )}
            </PulsoField>
            <PulsoField label="Filtro de este gráfico">
              <PulsoSelect
                size="sm"
                value={entrada.filtro[0] ? valorDeFiltro(entrada.filtro[0]) : TOTAL}
                options={[{ value: TOTAL, label: "El de la escena" }, ...filtros.map((o) => ({ value: o.valor, label: o.rotulo }))]}
                disabled={!filtros.length}
                onValueChange={(v) => {
                  const f = filtroDeValor(v, filtros);
                  a.editar((x) => ponerFiltroDeGrafico(x, entrada.bloque, lado, f ? [f] : []));
                }}
              />
            </PulsoField>
          </PulsoFieldRow>
        );
      })}
      {/* Una escena de gráficos pasa a portada, separador, texto o cierre desde aquí: antes había que saber que el camino
          era "Sin encuadre" en la página del encuadre (investigación con Acredita y DCI, 2026-12-20). */}
      <div className="tablero-arm-sin-graficos">
        <PulsoButton
          variant="secondary"
          size="sm"
          onClick={() => a.editar((x) => ponerClase(conTitularDePartida(x, ponerPagina(x, null, null, () => false), (b) => titularDelBloque(a.tablero, b)), "separador"))}
        >
          <Type size={14} aria-hidden="true" />
          Escena sin gráficos
        </PulsoButton>
      </div>
    </GrupoDelPanel>
  );
}
