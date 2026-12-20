// Bloque "Lugar" de la ficha de una pregunta de una sola respuesta: se marca como lugar del estudio con su nivel, y cada
// opción muestra su código del INEI (ubigeo) y su zona. Los mapas de Gráficos y del Dashboard casan las respuestas con
// sus áreas por ese código (modeloLugar.ts; motor api/R/territorio_estudio.R).

import { useMemo } from "react";
import { Segmented, type SegmentedOption } from "../kit";
import { useDatosBanco } from "../banco/useDatosBanco";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../types";
import {
  COLUMNA_UBIGEO,
  COLUMNA_ZONA,
  NOMBRE_NIVEL,
  conColumnaDeOpciones,
  indiceLugares,
  leerNivel,
  nivelProbable,
  opcionesDeLugar,
  sugerencias,
  type NivelLugar,
} from "./modeloLugar";
import { TablaLugares } from "./TablaLugares";
import "./lugares.css";

type Marca = "no" | NivelLugar;

const MARCAS: readonly SegmentedOption<Marca>[] = [
  { value: "no", label: "No es un lugar" },
  { value: "departamento", label: "Departamento" },
  { value: "provincia", label: "Provincia" },
  { value: "distrito", label: "Distrito" },
];

export function LugarFicha({
  valor,
  lista,
  choices,
  onNivel,
  onEditar,
}: {
  /** Valor de `pulso_lugar` de la pregunta. */
  valor: string;
  lista: string;
  choices: XlsformEditorSheet | null;
  onNivel: (nivel: string) => void;
  onEditar: (mutar: (draft: XlsformEditorWorkbook) => void) => void;
}) {
  const nivel = leerNivel(valor);
  const banco = useDatosBanco(true);
  const indice = useMemo(() => (banco.datos.territorio ? indiceLugares(banco.datos.territorio) : null), [banco.datos.territorio]);
  const opciones = useMemo(
    () => (choices && lista ? opcionesDeLugar(choices, lista, nivel ?? "distrito", indice) : []),
    [choices, lista, nivel, indice],
  );
  const probable = !nivel ? nivelProbable(opciones, indice) : null;
  const sug = useMemo(() => (nivel && indice ? sugerencias(opciones, nivel, indice) : new Map<number, string>()), [opciones, nivel, indice]);

  const escribir = (columna: string, valores: ReadonlyMap<number, string>) =>
    onEditar((draft) => {
      const next = conColumnaDeOpciones(draft, columna, valores);
      draft.choices = next.choices;
    });

  if (!lista) return null;
  return (
    <div className="xfl-lugar">
      <Segmented<Marca>
        value={nivel ?? "no"}
        options={MARCAS}
        onChange={(m) => onNivel(m === "no" ? "" : m)}
        size="sm"
        aria-label="Pregunta de lugar"
      />
      {!nivel && probable ? (
        <div className="xfl-propuesta">
          <span>Los códigos de esta lista son códigos del INEI de {NOMBRE_NIVEL[probable].toLowerCase()}.</span>
          <button type="button" className="xfh-boton" onClick={() => onNivel(probable)}>
            Marcar como lugar por {NOMBRE_NIVEL[probable].toLowerCase()}
          </button>
        </div>
      ) : null}
      {nivel ? (
        <TablaLugares
          opciones={opciones}
          nivel={nivel}
          cargando={banco.cargando}
          error={banco.error}
          sugerencias={sug}
          nombreDe={(u) => indice?.nombre.get(u) ?? null}
          onUbigeo={(fila, v) => escribir(COLUMNA_UBIGEO, new Map([[fila, v]]))}
          onZona={(fila, v) => escribir(COLUMNA_ZONA, new Map([[fila, v]]))}
          onCompletar={() => escribir(COLUMNA_UBIGEO, sug)}
          onReintentar={banco.reintentar}
        />
      ) : null}
    </div>
  );
}
