/**
 * Grupo Estado del panel de la escena (contrato de escenas, 1.7; prototipo aprobado, `armar.js`, `grupoEstado`):
 * el filtro con que se leen los bloques (solo los filtros que declara el tablero, hasta dos si el tablero permite
 * combinarlos), la opción resaltada en todos los bloques que la tengan y el "comparar por". Una cifra admite dos
 * preguntas entre filtros y comparación: con dos filtros no se compara.
 */

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { SlidersHorizontal, Split } from "../../../../vendor/lucide-react";
import { opcionesDePreguntas, type OpcionDePregunta } from "../editor/controles/modeloSelector";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";
import { Casilla } from "../editor/inspector/Casilla";
import { preguntasConCategorias } from "../editor/inspector/modeloInspector";
import { ponerComparar, ponerFiltro, ponerResaltada } from "../modelo/operacionesDeEscenas";
import type { Filtro } from "../modelo/tipos";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { filtroDeValor, opcionesDeFiltro, valorDeFiltro } from "./modeloDelArmado";

const TOTAL = "__total";
const NINGUNA = "__ninguna";
const SIN = "__sin";
const OPCION_SIN_COMPARAR: OpcionDePregunta = { valor: SIN, rotulo: "Sin comparar" };

export function GrupoEstado() {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const e = a.escena;
  if (e.clase !== null) return null;
  const opciones = opcionesDeFiltro(a.tablero, c.datos.categorias, c.rotulo);
  const filtro = e.estado.filtro;
  const ponerEn = (i: 0 | 1, valor: string) => {
    const f = filtroDeValor(valor, opciones);
    const lista: Filtro[] = [...filtro];
    if (f) lista[i] = f;
    else lista.splice(i, 1);
    a.editar((x) => ponerFiltro(x, lista.filter((y, k) => lista.findIndex((z) => z.variable === y.variable) === k)));
  };
  const segundo = a.tablero.cortes.cruzar_dos && filtro.length > 0 && !e.estado.comparar;
  const resaltables = new Map<string, string>();
  for (const x of a.resuelta.entradas) for (const o of a.anclas.get(x.clave) ?? []) if (!resaltables.has(o.codigo)) resaltables.set(o.codigo, o.rotulo);
  if (e.estado.resaltada && !resaltables.has(e.estado.resaltada)) resaltables.set(e.estado.resaltada, "Opción que ya no está");
  const variables = [...(c.variables?.values() ?? [])];
  const deComparar = opcionesDePreguntas(preguntasConCategorias(variables), c.rotulos ?? {});
  const comparar = e.estado.comparar ? deComparar.find((o) => o.valor === e.estado.comparar) : undefined;
  const resumen = [filtro.length ? `${filtro.length} ${filtro.length === 1 ? "filtro" : "filtros"}` : null, comparar ? "comparado" : null].filter(Boolean).join(" y ");
  return (
    <GrupoDelPanel grupo="estado" titulo="Estado" icono={SlidersHorizontal} resumen={resumen || undefined}>
      <PulsoField label="Filtro">
        <PulsoSelect
          size="sm"
          value={filtro[0] ? valorDeFiltro(filtro[0]) : TOTAL}
          options={[{ value: TOTAL, label: "Total del estudio" }, ...opciones.map((o) => ({ value: o.valor, label: o.rotulo }))]}
          disabled={!opciones.length}
          onValueChange={(v) => ponerEn(0, v)}
        />
      </PulsoField>
      {segundo ? (
        <PulsoField label="Segundo filtro">
          <PulsoSelect
            size="sm"
            value={filtro[1] ? valorDeFiltro(filtro[1]) : TOTAL}
            options={[{ value: TOTAL, label: "Sin segundo filtro" }, ...opciones.filter((o) => o.filtro.variable !== filtro[0]?.variable).map((o) => ({ value: o.valor, label: o.rotulo }))]}
            onValueChange={(v) => ponerEn(1, v)}
          />
        </PulsoField>
      ) : null}
      <PulsoField label="Opción resaltada">
        <PulsoSelect
          size="sm"
          value={e.estado.resaltada ?? NINGUNA}
          options={[{ value: NINGUNA, label: "Ninguna" }, ...[...resaltables].map(([codigo, rotulo]) => ({ value: codigo, label: rotulo }))]}
          disabled={!resaltables.size}
          onValueChange={(v) => a.editar((x) => ponerResaltada(x, v === NINGUNA ? null : v))}
        />
      </PulsoField>
      <div className="tablero-arm-casillas">
        <Casilla
          icono={Split}
          nombre="Comparar por"
          valor={comparar?.rotulo ?? (e.estado.comparar ? e.estado.comparar : null)}
          titulo={comparar?.enunciado}
          vacio="Sin comparar"
          causa={filtro.length > 1 ? "Para comparar quita un filtro: una cifra admite dos preguntas entre filtros y comparación." : null}
          accion={
            <SelectorDePregunta
              boton={e.estado.comparar ? "Cambiar" : "Elegir"}
              ariaLabel="Comparar por"
              valor={e.estado.comparar ?? SIN}
              opciones={[OPCION_SIN_COMPARAR, ...deComparar]}
              alElegir={(v) => a.editar((x) => ponerComparar(x, v === SIN ? null : v))}
            />
          }
        />
      </div>
    </GrupoDelPanel>
  );
}
