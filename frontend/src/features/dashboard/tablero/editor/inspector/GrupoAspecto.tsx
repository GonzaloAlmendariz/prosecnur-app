/**
 * Grupo Formato del inspector de un bloque: título, subtítulo, decimales y,
 * en un ranking, cuántas opciones se muestran. Todo va a `aspecto`; un campo
 * vacío vuelve al valor de partida (el título de partida es el rótulo de la
 * pregunta o su enunciado).
 */

import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { enteroDelAspecto, textoDelAspecto, tituloDelBloque } from "../../bloques/BloqueMarco";
import type { Bloque, Tablero } from "../../modelo/tipos";
import { ponerAspecto } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { SeccionDelInspector } from "./SeccionDelInspector";

const DECIMALES = [0, 1, 2] as const;
const PRIMERAS = [3, 5, 8, 10, 15];

/** Tipos cuyas cifras son porcentajes o promedios: el decimal tiene efecto. */
const CON_DECIMALES = new Set(["cifra", "fila_cifras", "barras", "multiple", "ranking", "dona", "tabla"]);

export function GrupoAspecto({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const decimales = enteroDelAspecto(bloque.aspecto, "decimales", 1, 0, 3);
  const sinTitulo = { ...bloque, aspecto: { ...bloque.aspecto, titulo: null } };
  return (
    <div className="tablero-insp-grupo">
      <SeccionDelInspector titulo="Textos">
        <CampoDeTexto
          rotulo="Título"
          valor={textoDelAspecto(bloque.aspecto, "titulo") ?? ""}
          partida={tituloDelBloque(sinTitulo, tablero.rotulos)}
          alCambiar={(t) => ponerAspecto(bloque, "titulo", t)}
        />
        <CampoDeTexto rotulo="Subtítulo" valor={textoDelAspecto(bloque.aspecto, "subtitulo") ?? ""} alCambiar={(t) => ponerAspecto(bloque, "subtitulo", t)} />
      </SeccionDelInspector>
      {CON_DECIMALES.has(bloque.tipo) || bloque.tipo === "ranking" ? (
        <SeccionDelInspector titulo="Cifras" resumen={`${decimales} ${decimales === 1 ? "decimal" : "decimales"}`}>
          {CON_DECIMALES.has(bloque.tipo) ? (
            <PulsoField label="Decimales" group>
              <GlidingRadioGroup
                value={decimales}
                options={DECIMALES}
                getOptionValue={(d) => d}
                onValueChange={(d) => ponerAspecto(bloque, "decimales", d === 1 ? null : d)}
                className="tablero-insp-segmentado"
                aria-label="Decimales"
              >
                {(d) => <span>{d}</span>}
              </GlidingRadioGroup>
            </PulsoField>
          ) : null}
          {bloque.tipo === "ranking" ? (
            <PulsoField label="Opciones que se muestran">
              <PulsoSelect
                size="sm"
                value={String(enteroDelAspecto(bloque.aspecto, "primeras", 5, 1, 50))}
                options={PRIMERAS.map((n) => ({ value: String(n), label: `Las primeras ${n}` }))}
                onValueChange={(n) => ponerAspecto(bloque, "primeras", Number(n) === 5 ? null : Number(n))}
              />
            </PulsoField>
          ) : null}
        </SeccionDelInspector>
      ) : null}
    </div>
  );
}
