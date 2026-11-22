/**
 * Estantes del bloque (etapa E3; prototipo, `22-v19-maq-estante-casillas`):
 * además de las preguntas de las filas (sección Preguntas), el segmento de un
 * cruce y el filtro fijo del bloque, con la regla del motor de hasta dos
 * preguntas entre filtros y segmento (contrato E3, D9). Lo que no se puede
 * elegir sale apagado y con su causa.
 *
 * El filtro fijo se aplica por código antes de calcular y rige sobre el filtro
 * del lector en esa misma pregunta (aviso `filtro_fijo_prevalece`).
 */

import { PulsoField, PulsoFieldRow } from "../../../../../components/PulsoField";
import { PulsoSelect, type PulsoSelectOption } from "../../../../../components/PulsoSelect";
import { medidaPara } from "../../modelo/compatibles";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { rotuloEnBiblioteca } from "../biblioteca/modeloBiblioteca";
import { parcharBloque } from "./accionesInspector";
import { filtroFijoPosible, preguntasConCategorias, segmentoPosible } from "./modeloInspector";
import { SeccionDelInspector } from "./SeccionDelInspector";

const SIN = "__sin";

export type EstantesProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  contexto: ContextoDeBloque;
};

function opciones(vs: readonly VariableDeFuente[], tablero: Tablero, posible: (v: string) => { ok: boolean; causa: string | null }): PulsoSelectOption[] {
  return vs.map((v) => {
    const p = posible(v.variable);
    const rotulo = rotuloEnBiblioteca(v, tablero.rotulos);
    return { value: v.variable, label: p.ok ? rotulo : `${rotulo} (${p.causa?.replace(/\.$/, "").toLocaleLowerCase("es")})`, textValue: rotulo, disabled: !p.ok };
  });
}

export function Estantes({ bloque, tablero, fuente, contexto }: EstantesProps) {
  const c = bloque.consulta;
  if (!c || bloque.tipo === "fila_cifras") return null;
  const pagina = contexto.filtroDePagina ?? null;
  const candidatas = preguntasConCategorias([...fuente.values()]).filter((v) => !tablero.excluidas.includes(v.variable));
  const conSegmento = medidaPara(bloque.tipo, "unica") === "cruce";
  const filtro = c.filtro;
  const variableDelFiltro = filtro ? fuente.get(filtro.variable) : undefined;
  const nombre = (v: string) => {
    const x = fuente.get(v);
    return x ? rotuloEnBiblioteca(x, tablero.rotulos) : v;
  };
  const resumen = [conSegmento && c.cruce ? `Segmento: ${nombre(c.cruce)}` : "", filtro ? `Filtro: ${nombre(filtro.variable)}` : "Sin filtro fijo"].filter(Boolean).join(", ");
  return (
    <SeccionDelInspector titulo="Segmento y filtro" resumen={resumen}>
      {conSegmento ? (
        <PulsoField label="Segmento" hint="Parte la pregunta por las categorías de otra.">
          <PulsoSelect
            size="sm"
            value={c.cruce ?? undefined}
            placeholder="Elegir una pregunta"
            options={opciones(candidatas, tablero, (v) => segmentoPosible(bloque, pagina, v))}
            onValueChange={(v) => parcharBloque(bloque.id, { consulta: { ...c, cruce: v } })}
          />
        </PulsoField>
      ) : null}
      <PulsoFieldRow geometryGroup={`tablero/inspector/filtro-del-bloque/${bloque.id}`}>
        <PulsoField label="Filtro del bloque" hint={filtro ? (pagina ? "Se suma al filtro fijo de la página." : "El bloque muestra solo esta categoría.") : undefined}>
          <PulsoSelect
            size="sm"
            value={filtro?.variable ?? SIN}
            options={[{ value: SIN, label: "Sin filtro fijo" }, ...opciones(candidatas, tablero, (v) => filtroFijoPosible(bloque, pagina, v))]}
            onValueChange={(v) => {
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
        </PulsoField>
        {filtro && variableDelFiltro ? (
          <PulsoField label="Categoría">
            <PulsoSelect
              size="sm"
              value={filtro.codigo}
              options={variableDelFiltro.categorias.map((k) => ({ value: k.codigo, label: k.etiqueta ?? k.codigo }))}
              onValueChange={(codigo) => parcharBloque(bloque.id, { consulta: { ...c, filtro: { variable: filtro.variable, codigo } } })}
            />
          </PulsoField>
        ) : null}
      </PulsoFieldRow>
    </SeccionDelInspector>
  );
}
