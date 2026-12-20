/**
 * Relación entre los bloques de la página, en el panel de la página (decisión I1 del 19-12; antes era "Clic sobre los
 * demás bloques" en la pestaña Interacción de cada bloque). Se elige el bloque que el lector toca y, para cada otro
 * bloque con datos de la página, si ese clic lo resalta (de partida), lo filtra o no lo afecta
 * (`interaccion.destinos`, `lector/publicado/Resaltado.ts`). Filtrar solo se ofrece cuando la pregunta del bloque
 * tocado es un filtro del tablero, porque es lo que R acepta con su mínimo y su protección; si no lo es, se puede
 * declarar desde aquí.
 */

import { useState } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { Filter, Layers } from "../../../../../vendor/lucide-react";
import { tituloDelBloque } from "../../bloques/BloqueMarco";
import { useCapasVigentes } from "../../estado/baseVigente";
import { useTableroStore } from "../../estado/useTableroStore";
import { conModoDeClic, destinosPosibles, esDeDatos, MODOS_DE_CLIC, modoDeClic, type ModoDeClic } from "../../lector/publicado/Resaltado";
import { declararFiltro } from "../../modelo/operaciones";
import { rotuloCorto } from "../../modelo/rotulos";
import type { Pagina, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { Segmentado } from "../controles/Segmentado";
import { parcharBloque } from "./accionesInspector";
import { SeccionDelInspector } from "./SeccionDelInspector";

function declarar(variable: string) {
  const doc = useTableroStore.getState().documento;
  if (doc) useTableroStore.getState().editar(declararFiltro(doc, variable, true));
}

export type RelacionEntreBloquesProps = {
  tablero: Tablero;
  pagina: Pagina;
  fuente: ReadonlyMap<string, VariableDeFuente>;
};

export function RelacionEntreBloques({ tablero, pagina, fuente }: RelacionEntreBloquesProps) {
  const capas = useCapasVigentes(tablero);
  const conDatos = pagina.bloques.filter(esDeDatos);
  // De partida, el primer bloque con datos de la página.
  const [elegido, setElegido] = useState<string | null>(null);
  const origen = conDatos.find((b) => b.id === elegido) ?? conDatos[0] ?? null;
  const filtran = conDatos.filter((o) => destinosPosibles(o, pagina).some((b) => modoDeClic(o, b.id) === "filtra")).length;
  const resumen = filtran ? `${filtran} ${filtran === 1 ? "bloque filtra" : "bloques filtran"}` : "Todos resaltan";
  if (conDatos.length < 2 || !origen) {
    return (
      <SeccionDelInspector icono={Layers} titulo="Relación entre bloques" abierta={false}>
        <p className="tablero-insp-nota">Hacen falta dos bloques con datos en la página.</p>
      </SeccionDelInspector>
    );
  }
  const otros = destinosPosibles(origen, pagina);
  const variable = origen.consulta?.variables[0] ?? null;
  const esFiltro = variable !== null && tablero.cortes.variables.includes(variable);
  const puedeSerFiltro = variable !== null && fuente.get(variable)?.sirve_como_corte === true;
  const enunciado = variable ? fuente.get(variable)?.etiqueta : undefined;
  const nombre = (variable && capas.rotulos[variable]) || (enunciado ? rotuloCorto(enunciado) : "") || "la pregunta";
  const elegir = (destino: string, modo: ModoDeClic) => parcharBloque(origen.id, { interaccion: conModoDeClic(origen.interaccion, destino, modo) });
  return (
    <SeccionDelInspector icono={Layers} titulo="Relación entre bloques" resumen={resumen} abierta={false}>
      <PulsoField label="Clic en">
        <PulsoSelect
          size="sm"
          value={origen.id}
          options={conDatos.map((b) => ({ value: b.id, label: tituloDelBloque(b, capas.rotulos) }))}
          onValueChange={setElegido}
        />
      </PulsoField>
      {/* Por qué "Filtra" está apagado, a la vista y antes de la lista: no solo en el título de cada botón. */}
      {variable && !esFiltro ? (
        <div className="tablero-insp-int-declarar">
          <p className="tablero-insp-nota">
            {puedeSerFiltro
              ? `Filtra está apagado porque ${nombre} no es un filtro del tablero.`
              : `Filtra está apagado porque ${nombre} no sirve como filtro.`}
          </p>
          {puedeSerFiltro ? (
            <PulsoButton variant="secondary" size="sm" onClick={() => declarar(variable)}>
              <Filter size={14} aria-hidden="true" />
              Declarar como filtro
            </PulsoButton>
          ) : null}
        </div>
      ) : null}
      <ul className="tablero-insp-int-lista" aria-label={`Clic en ${tituloDelBloque(origen, capas.rotulos)}`} data-qa-geometry-group="tablero/inspector/relacion" data-qa-geometry-contract="equal">
        {otros.map((b) => {
          const titulo = tituloDelBloque(b, capas.rotulos);
          return (
            <li key={b.id} className="tablero-insp-int-fila">
              <span className="tablero-insp-int-nombre" title={titulo}>
                {titulo}
              </span>
              <Segmentado
                valor={modoDeClic(origen, b.id)}
                opciones={MODOS_DE_CLIC}
                apagada={(m) => m === "filtra" && !esFiltro}
                alCambiar={(m) => elegir(b.id, m)}
                etiqueta={`Clic sobre ${titulo}`}
              />
            </li>
          );
        })}
      </ul>
    </SeccionDelInspector>
  );
}
