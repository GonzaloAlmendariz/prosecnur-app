/**
 * Grupo Composición del panel de la escena (prototipo aprobado, `armar.js`, `grupoComposicion`; capturas
 * `armar-comp-*`): las composiciones que corresponden al número de bloques, cada una con la miniatura de su
 * reparto; la proporción del principal donde aplica; en una comparación, el gráfico y el filtro de cada lado. Una
 * escena sin encuadre elige su clase (portada, separador, texto, imagen, metodología o cierre con ficha técnica).
 */

import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { LayoutGrid } from "../../../../vendor/lucide-react";
import { CLASES_ESCENA, esComposicionConDivision, type Composicion } from "../modelo/composiciones";
import {
  NOMBRES_DE_CLASE,
  NOMBRES_DE_COMPOSICION,
  bloquesDistintos,
  composicionesPara,
  ponerBloqueDeLado,
  ponerClase,
  ponerComposicion,
  ponerDivision,
  ponerFiltroDeLado,
} from "../modelo/operacionesDeEscenas";
import { buscarBloque } from "../modelo/maquetas";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { EsquemaDeClase } from "./EsquemaDeClase";
import { EsquemaDeComposicion } from "./EsquemaDeComposicion";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { dosCategorias } from "./laminasDePartida";
import { filtroDeValor, ladosDePartida, opcionesDeFiltro, valorDeFiltro } from "./modeloDelArmado";

const TOTAL = "__total";
const DE_PARTIDA = "__partida";
const DIVISIONES = [0.4, 0.5, 0.6, 0.66, 0.75] as const;

export function GrupoComposicion({ nombreDe }: { nombreDe: (id: string) => string }) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const e = a.escena;
  if (e.clase !== null) {
    return (
      <GrupoDelPanel grupo="composicion" titulo="Composición" icono={LayoutGrid} resumen={NOMBRES_DE_CLASE[e.clase]}>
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
  const elegir = (k: Composicion) => {
    if (k !== "comparacion") return a.editar((x) => ponerComposicion(x, k));
    const distintos = bloquesDistintos(e);
    const primero = distintos[0];
    const par = distintos.length === 1 ? dosCategorias(a.tablero, c.datos, primero ? buscarBloque(a.tablero, primero)?.bloque : undefined) : null;
    return a.editar((x) => ponerComposicion(x, k, ladosDePartida(distintos.length, par)));
  };
  const filtros = opcionesDeFiltro(a.tablero, c.datos.categorias, c.rotulo);
  const comparacion = e.composicion === "comparacion";
  const lados = comparacion ? (["a", "b"] as const).map((lado) => ({ lado, entrada: e.encuadre.bloques.find((x) => x.lado === lado) })) : [];
  const candidatos = [
    ...(a.tablero.paginas.find((p) => p.id === e.encuadre.pagina)?.bloques.filter((b) => b.consulta !== null).map((b) => b.id) ?? []),
    ...a.recorrido.graficos.map((g) => g.id),
  ];
  return (
    <GrupoDelPanel grupo="composicion" titulo="Composición" icono={LayoutGrid} resumen={e.composicion ? NOMBRES_DE_COMPOSICION[e.composicion] : undefined}>
      <div className="tablero-arm-esquemas" role="group" aria-label="Composición de la escena" data-qa-geometry-group="tablero/armado-composiciones" data-qa-geometry-contract="equal">
        {claves.map((k) => (
          <button key={k} type="button" className="tablero-arm-opcion is-esquema" aria-pressed={e.composicion === k} title={NOMBRES_DE_COMPOSICION[k]} onClick={() => elegir(k)} data-qa-geometry-member>
            <EsquemaDeComposicion composicion={k} />
            <span>{NOMBRES_DE_COMPOSICION[k]}</span>
          </button>
        ))}
      </div>
      {esComposicionConDivision(e.composicion) ? (
        <PulsoField label="Ancho del principal">
          <PulsoSelect
            size="sm"
            value={e.division === null ? DE_PARTIDA : String(e.division)}
            options={[{ value: DE_PARTIDA, label: "De partida" }, ...DIVISIONES.map((d) => ({ value: String(d), label: `${Math.round(d * 100)} %` }))]}
            onValueChange={(v) => a.editar((x) => ponerDivision(x, v === DE_PARTIDA ? null : Number(v)))}
          />
        </PulsoField>
      ) : null}
      {lados.map(({ lado, entrada }) =>
        entrada ? (
          <PulsoFieldRow key={lado} geometryGroup={`tablero/armado-lado-${lado}`} className="tablero-arm-par">
            <PulsoField label={lado === "a" ? "Izquierda" : "Derecha"}>
              <PulsoSelect
                size="sm"
                value={entrada.bloque}
                options={[...new Set([entrada.bloque, ...candidatos])].map((id) => ({ value: id, label: nombreDe(id) }))}
                onValueChange={(id) => a.editar((x) => ponerBloqueDeLado(x, lado, id))}
              />
            </PulsoField>
            <PulsoField label="Filtro">
              <PulsoSelect
                size="sm"
                value={entrada.filtro[0] ? valorDeFiltro(entrada.filtro[0]) : TOTAL}
                options={[{ value: TOTAL, label: "Total del estudio" }, ...filtros.map((o) => ({ value: o.valor, label: o.rotulo }))]}
                disabled={!filtros.length}
                onValueChange={(v) => {
                  const f = filtroDeValor(v, filtros);
                  a.editar((x) => ponerFiltroDeLado(x, lado, f ? [f] : []));
                }}
              />
            </PulsoField>
          </PulsoFieldRow>
        ) : null,
      )}
    </GrupoDelPanel>
  );
}
