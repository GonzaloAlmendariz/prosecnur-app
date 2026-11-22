/**
 * Grupo Formato del inspector de un bloque: textos (título y subtítulo), cifras
 * (`Formato`) y color por valor (`FormatoCondicional`). Todo va a `aspecto`; un
 * campo vacío vuelve al valor de partida (el título de partida es el rótulo de
 * la pregunta o su enunciado).
 */

import { textoDelAspecto, tituloDelBloque } from "../../bloques/BloqueMarco";
import type { Bloque, Tablero } from "../../modelo/tipos";
import { ponerAspecto } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { Formato } from "./Formato";
import { FormatoCondicional } from "./FormatoCondicional";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { Type } from "../../../../../vendor/lucide-react";
import { useCapasVigentes } from "../../estado/baseVigente";

export function GrupoAspecto({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const sinTitulo = { ...bloque, aspecto: { ...bloque.aspecto, titulo: null } };
  return (
    <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/formato" data-qa-geometry-contract="intrinsic">
      <SeccionDelInspector icono={Type} titulo="Textos">
        <CampoDeTexto
          rotulo="Título"
          valor={textoDelAspecto(bloque.aspecto, "titulo") ?? ""}
          partida={tituloDelBloque(sinTitulo, capas.rotulos)}
          alCambiar={(t) => ponerAspecto(bloque, "titulo", t)}
        />
        <CampoDeTexto rotulo="Subtítulo" valor={textoDelAspecto(bloque.aspecto, "subtitulo") ?? ""} alCambiar={(t) => ponerAspecto(bloque, "subtitulo", t)} />
      </SeccionDelInspector>
      <Formato bloque={bloque} />
      <FormatoCondicional bloque={bloque} />
    </div>
  );
}
