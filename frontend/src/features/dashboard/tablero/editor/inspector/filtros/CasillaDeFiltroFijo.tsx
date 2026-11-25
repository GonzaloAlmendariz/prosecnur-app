/**
 * Filtro fijo del bloque (contrato E3, D9), en la pestaña Filtros: la pregunta y su categoría, con la regla del motor
 * de hasta dos preguntas entre filtros y segmento. Se aplica por código antes de calcular y rige sobre el filtro del
 * lector en esa misma pregunta (aviso `filtro_fijo_prevalece`). Recibe también una pregunta arrastrada desde la
 * biblioteca.
 */

import { PulsoField } from "../../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../../components/PulsoSelect";
import { Filter } from "../../../../../../vendor/lucide-react";
import { useCapasVigentes } from "../../../estado/baseVigente";
import type { Bloque, Filtro, Tablero, VariableDeFuente } from "../../../modelo/tipos";
import type { OpcionDePregunta } from "../../controles/modeloSelector";
import { SelectorDePregunta } from "../../controles/SelectorDePregunta";
import { parcharBloque } from "../accionesInspector";
import { Casilla } from "../Casilla";
import { opciones } from "../Estantes";
import { filtroFijoPosible, preguntasConCategorias } from "../modeloInspector";
import { causaSinFiltroFijo } from "./modeloFiltros";

const SIN = "__sin";
const OPCION_SIN_FILTRO: OpcionDePregunta = { valor: SIN, rotulo: "Sin filtro" };

export type CasillaDeFiltroFijoProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  filtroDePagina: Filtro | null;
};

export function CasillaDeFiltroFijo({ bloque, tablero, fuente, filtroDePagina }: CasillaDeFiltroFijoProps) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  const causa = causaSinFiltroFijo(bloque);
  const candidatas = preguntasConCategorias([...fuente.values()]).filter((v) => !capas.excluidas.includes(v.variable));
  const deFiltro = c ? opciones(candidatas, capas.rotulos, (v) => filtroFijoPosible(bloque, filtroDePagina, v)) : [];
  const filtro = c?.filtro ?? null;
  const variableDelFiltro = filtro ? fuente.get(filtro.variable) : undefined;
  const delFiltro = filtro ? deFiltro.find((o) => o.valor === filtro.variable) : undefined;
  const categoria = filtro ? (variableDelFiltro?.categorias.find((k) => k.codigo === filtro.codigo)?.etiqueta ?? filtro.codigo) : null;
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
    <Casilla
      icono={Filter}
      nombre="Filtro fijo"
      valor={filtro ? `${delFiltro?.rotulo ?? filtro.variable}: ${categoria}` : null}
      titulo={delFiltro?.enunciado}
      vacio="Sin filtro"
      causa={causa}
      accion={c ? (
        <SelectorDePregunta
          boton={filtro ? "Cambiar" : "Elegir"}
          ariaLabel="Filtro del bloque"
          valor={filtro?.variable ?? SIN}
          opciones={[OPCION_SIN_FILTRO, ...deFiltro]}
          alElegir={filtrarPor}
        />
      ) : null}
      soltar={c && !causa ? { opciones: deFiltro, alSoltar: filtrarPor } : undefined}
    >
      {c && filtro && variableDelFiltro ? (
        <PulsoField label="Categoría" hint={filtroDePagina ? "Se suma al filtro fijo de la página." : "El bloque muestra solo esta categoría."}>
          <PulsoSelect
            size="sm"
            value={filtro.codigo}
            options={variableDelFiltro.categorias.map((k) => ({ value: k.codigo, label: k.etiqueta ?? k.codigo }))}
            onValueChange={(codigo) => parcharBloque(bloque.id, { consulta: { ...c, filtro: { variable: filtro.variable, codigo } } })}
          />
        </PulsoField>
      ) : null}
    </Casilla>
  );
}
