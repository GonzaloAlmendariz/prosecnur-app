/**
 * Grupo Formato del inspector de un bloque (prototipo aprobado, `lado/03` y `lado/27`; auditoría del editor, E9).
 * Arriba, "Buscar ajuste" con copiar y pegar formato; debajo, las partes: textos (título y subtítulo), cifras
 * (`Formato`), color por valor (`FormatoCondicional`) y posición y tamaño. Cada parte se restablece desde su
 * cabecera. Todo va a `aspecto` o a la posición; un campo vacío vuelve al valor de partida (el título de partida es
 * el rótulo de la pregunta o su enunciado).
 *
 * Arriba de todo, el estilo del bloque (`formato/EstiloDelBloque`, `aspecto.estilo`; enmienda del ADR 0151). Mostrar el
 * título, la nota y la leyenda del prototipo piden claves nuevas de `aspecto` y siguen fuera (decisión del dueño, Q4
 * opción b).
 *
 * Con una búsqueda, solo se dibujan las partes que nombran lo buscado, abiertas (`BusquedaDeAjuste`).
 */

import { useState } from "react";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { Search, Type } from "../../../../../vendor/lucide-react";
import { textoDelAspecto, tituloDelBloque } from "../../bloques/BloqueMarco";
import { useBasesDeLaVista } from "../../estado/useBases";
import { ordenDePartida } from "../../modelo/formatoBloque";
import { useCapasVigentes } from "../../estado/baseVigente";
import type { Bloque, Tablero } from "../../modelo/tipos";
import { parcharBloque, ponerAspecto } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { AJUSTES_DE_BARRAS, AJUSTES_DE_CIFRAS, CON_BARRAS, CON_DECIMALES, Formato } from "./Formato";
import { FormatoCondicional } from "./FormatoCondicional";
import { BusquedaDeAjuste } from "./formato/busquedaDeAjuste";
import { CopiarFormato } from "./formato/CopiarFormato";
import { AJUSTES_DE_ESTILO, EstiloDelBloque } from "./formato/EstiloDelBloque";
import { coincideAjuste, conTextosPropios, sinTextosPropios } from "./formato/modeloFormato";
import { AJUSTES_DE_PALETA, ofrecePaleta, PaletaDelBloque } from "./formato/PaletaDelBloque";
import { AJUSTES_DE_POSICION, PosicionYTamano } from "./formato/PosicionYTamano";
import { Restablecer } from "./formato/Restablecer";
import { AJUSTES_DE_TOP_TWO_BOX, TopTwoBoxDelBloque } from "./formato/TopTwoBoxDelBloque";
import { SeccionDelInspector } from "./SeccionDelInspector";
import "./formato/formato.css";

const AJUSTES_DE_TEXTOS = ["Textos", "Título", "Subtítulo"] as const;
const AJUSTES_DE_COLOR = ["Color por valor", "Por tramos", "Bajo", "Alto", "Umbral"] as const;

export function GrupoAspecto({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const listas = useBasesDeLaVista(tablero).listas;
  // El orden de partida de la pregunta (una nominal va de mayor a menor): el mismo del lienzo.
  const variables = bloque.consulta?.variables ?? [];
  const orden = ordenDePartida(variables.length === 1 ? listas?.[capas.base_datos]?.[variables[0]] : undefined);
  const [consulta, setConsulta] = useState("");
  const sinTitulo = { ...bloque, aspecto: { ...bloque.aspecto, titulo: null } };
  const listasDeLaBase = listas?.[capas.base_datos];
  const titulo = tituloDelBloque(bloque, capas.rotulos, listasDeLaBase);
  const conCifras = bloque.tipo === "cruce" || CON_DECIMALES.has(bloque.tipo) || CON_BARRAS.has(bloque.tipo);
  const conColor = CON_BARRAS.has(bloque.tipo) || bloque.tipo === "cifra";
  const ve = (nombres: readonly string[]) => coincideAjuste(consulta, nombres);
  const partes = {
    estilo: ve(AJUSTES_DE_ESTILO),
    textos: ve(AJUSTES_DE_TEXTOS),
    cifras: conCifras && ve(bloque.tipo === "cruce" ? AJUSTES_DE_BARRAS : AJUSTES_DE_CIFRAS),
    color: conColor && ve(AJUSTES_DE_COLOR),
    topTwoBox: bloque.tipo === "escala" && ve(AJUSTES_DE_TOP_TWO_BOX),
    paleta: ofrecePaleta(bloque) && ve(AJUSTES_DE_PALETA),
    posicion: ve(AJUSTES_DE_POSICION),
  };
  const ninguna = !Object.values(partes).some(Boolean);
  return (
    <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/formato" data-qa-geometry-contract="intrinsic">
      <div className="tablero-insp-buscar" role="search">
        <label className="tablero-insp-buscar-campo">
          <Search size={14} aria-hidden="true" />
          <PulsoInput
            size="sm"
            type="search"
            value={consulta}
            placeholder="Buscar ajuste"
            aria-label="Buscar ajuste"
            autoComplete="off"
            onChange={(e) => setConsulta(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && consulta) {
              e.stopPropagation();
              setConsulta("");
            }
          }}
          />
        </label>
        <CopiarFormato bloque={bloque} titulo={titulo} />
      </div>
      <BusquedaDeAjuste.Provider value={consulta}>
        {partes.estilo ? <EstiloDelBloque bloque={bloque} /> : null}
        {partes.textos ? (
          <SeccionDelInspector
            icono={Type}
            titulo="Textos"
            acciones={<Restablecer parte="Textos" activo={conTextosPropios(bloque.aspecto)} alRestablecer={() => parcharBloque(bloque.id, { aspecto: sinTextosPropios(bloque.aspecto) })} />}
          >
            <CampoDeTexto rotulo="Título" valor={textoDelAspecto(bloque.aspecto, "titulo") ?? ""} partida={tituloDelBloque(sinTitulo, capas.rotulos, listasDeLaBase)} alCambiar={(t) => ponerAspecto(bloque, "titulo", t)} />
            <CampoDeTexto rotulo="Subtítulo" valor={textoDelAspecto(bloque.aspecto, "subtitulo") ?? ""} alCambiar={(t) => ponerAspecto(bloque, "subtitulo", t)} />
          </SeccionDelInspector>
        ) : null}
        {partes.cifras ? <Formato bloque={bloque} orden={orden} /> : null}
        {partes.topTwoBox ? <TopTwoBoxDelBloque bloque={bloque} tablero={tablero} /> : null}
        {partes.color ? <FormatoCondicional bloque={bloque} /> : null}
        {partes.paleta ? <PaletaDelBloque bloque={bloque} tablero={tablero} /> : null}
        {partes.posicion ? <PosicionYTamano bloque={bloque} vecinos={tablero.paginas.find((pg) => pg.bloques.some((b) => b.id === bloque.id))?.bloques ?? []} /> : null}
        {ninguna ? <p className="tablero-insp-nota tablero-insp-sin-ajustes">Ningún ajuste coincide con la búsqueda.</p> : null}
      </BusquedaDeAjuste.Provider>
    </div>
  );
}
