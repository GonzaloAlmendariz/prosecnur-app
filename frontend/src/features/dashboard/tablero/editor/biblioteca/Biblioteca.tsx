/**
 * Biblioteca del editor de Diseño: preguntas del estudio y bloques del
 * catálogo, con buscador (prototipo aprobado, `editor.js`, `biblioteca`).
 *
 * Props: `ZonaDelEditorProps` de `EditorDiseno` (carril A), que la monta dentro
 * de su `<aside aria-label="Biblioteca">`:
 * - `tablero`: el documento abierto;
 * - `pagina`: la página donde se añade. Lo elegido va al final de esa página,
 *   queda seleccionado y el inspector lo muestra;
 * - `fuente`: las preguntas del estudio (`null` mientras se lee).
 *
 * Escribe con `useTableroStore.editar` y `useSeleccionStore.seleccionar`
 * (`accionesBiblioteca.ts`). Pestañas reales (tablist y tabpanel) con
 * `GlidingTabList`, sin cuentas: cuántas preguntas hay lo dice cada sección.
 * La búsqueda vale para las dos pestañas y se conserva al cambiar desde el
 * estado vacío ("Buscar en Bloques").
 */

import { memo, useCallback, useId, useState } from "react";
import { Panel } from "../../../../../components/Panel";
import { GlidingTabList } from "../../../../../components/GlidingTabList";
import { LoadingBlock } from "../../../../../components/States";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { Search } from "../../../../../vendor/lucide-react";
import { useTableroStore } from "../../estado/useTableroStore";
import { anadirBloque, anadirPregunta, BUSCADOR_DE_LA_BIBLIOTECA } from "./accionesBiblioteca";
import { BibliotecaBloques } from "./BibliotecaBloques";
import { BibliotecaPreguntas } from "./BibliotecaPreguntas";
import { ClasesActivas, MenuDeClases } from "./FiltrosDeClase";
import { IndiceDeSecciones } from "./IndiceDeSecciones";
import { rotuloEnBiblioteca } from "./modeloBiblioteca";
import { ResumenEnLaBiblioteca } from "./ResumenEnLaBiblioteca";
import type { ResumenDeLaBiblioteca } from "./resumenesDeLaBiblioteca";
import type { ZonaDelEditorProps } from "../EditorDiseno";
import type { VariableDeFuente } from "../../modelo/tipos";
import "../controles/controles.css";
import "./biblioteca.css";
import "./guia.css";
import { useCapasVigentes } from "../../estado/baseVigente";
import { Database } from "../../../../../vendor/lucide-react";
import { useBasesDelEstudio } from "../../estado/useBases";
import "../bases/bases.css";

export type PestanaDeBiblioteca = "preguntas" | "bloques";

export type BibliotecaProps = ZonaDelEditorProps;

/**
 * Con `memo`: seleccionar un bloque no cambia el documento, la página ni la fuente, y la biblioteca (cientos de
 * tarjetas) no se vuelve a pintar.
 */
export default memo(Biblioteca);

function Biblioteca({ tablero: documento, pagina: paginaAbierta, fuente }: BibliotecaProps) {
  const capas = useCapasVigentes(documento);
  const pagina = paginaAbierta.id;
  const bases = useBasesDelEstudio();
  const cargaDeFuente = useTableroStore((s) => s.cargaDeFuente);
  const errorDeFuente = useTableroStore((s) => s.errorDeFuente);
  const [pestana, setPestana] = useState<PestanaDeBiblioteca>("preguntas");
  const [busqueda, setBusqueda] = useState("");
  // El gráfico de resumen que se arma en Bloques: su paso ocupa el cuerpo de la biblioteca hasta aplicar o volver.
  const [resumen, setResumen] = useState<ResumenDeLaBiblioteca | null>(null);
  const id = useId();
  const conTerritorio = capas.territorio !== null;
  const alAnadirPregunta = useCallback((v: VariableDeFuente) => anadirPregunta(pagina, v), [pagina]);
  const alBorrarBusqueda = useCallback(() => setBusqueda(""), []);
  const alBuscarEnBloques = useCallback(() => setPestana("bloques"), []);
  const pestanas: { clave: PestanaDeBiblioteca; nombre: string }[] = [
    { clave: "preguntas", nombre: "Preguntas" },
    { clave: "bloques", nombre: "Bloques" },
  ];
  const idPanel = `${id}-panel`;
  // El índice de secciones y los filtros por clase guían la lista de preguntas: van con ella.
  const conGuia = pestana === "preguntas" && fuente !== null;
  return (
    <Panel noPadding className="tablero-bib">
      <div className="tablero-bib-cab">
        {/* El esquema de títulos de Diseño: la biblioteca abre su nivel y sus secciones cuelgan de ella (h3). */}
        <h2 className="pulso-sr-only">Biblioteca</h2>
        <GlidingTabList className="tablero-seg tablero-bib-pestanas" role="tablist" aria-label="Biblioteca" activeKey={pestana} onRovingKeyChange={(k) => setPestana(k as PestanaDeBiblioteca)}>
          {pestanas.map((p) => (
            <button
              key={p.clave}
              type="button"
              role="tab"
              id={`${id}-${p.clave}`}
              data-gliding-key={p.clave}
              aria-selected={pestana === p.clave}
              aria-controls={idPanel}
              tabIndex={pestana === p.clave ? 0 : -1}
              className={`tablero-bib-pestana${pestana === p.clave ? " is-activa" : ""}`}
              onClick={() => setPestana(p.clave)}
            >
              {p.nombre}
            </button>
          ))}
        </GlidingTabList>
        {bases.varias ? (
          <div className="tablero-bib-base">
            <span>
              <Database size={14} aria-hidden="true" />
              Base
            </span>
            {/* La base se cambia en un solo lugar, junto a las pestañas de página; aquí se dice de cuál son las preguntas. */}
            <strong className="tablero-bib-base-nombre" title={bases.rotulo(capas.base_datos)}>
              {bases.rotulo(capas.base_datos)}
            </strong>
          </div>
        ) : null}
        <div className="tablero-bib-fila-buscar">
          <label className="tablero-bib-buscar">
            <Search size={15} aria-hidden="true" />
            <PulsoInput
              type="search"
              size="sm"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder={pestana === "preguntas" ? "Buscar" : "Buscar bloque"}
              aria-label={pestana === "preguntas" ? "Buscar pregunta por texto, código o sección" : "Buscar en la biblioteca"}
              {...{ [BUSCADOR_DE_LA_BIBLIOTECA]: "" }}
              autoComplete="off"
            />
          </label>
          {conGuia ? <MenuDeClases variables={fuente.variables} excluidas={capas.excluidas} territorio={capas.territorio} /> : null}
          {conGuia ? <IndiceDeSecciones variables={fuente.variables} excluidas={capas.excluidas} rotulos={capas.rotulos} territorio={capas.territorio} busqueda={busqueda} /> : null}
        </div>
        {conGuia ? <ClasesActivas variables={fuente.variables} excluidas={capas.excluidas} territorio={capas.territorio} /> : null}
      </div>
      <div className="tablero-bib-cuerpo" id={idPanel} role="tabpanel" aria-labelledby={`${id}-${pestana}`} data-qa-geometry-capacity="owned">
        {pestana === "bloques" && resumen ? (
          fuente ? (
            <ResumenEnLaBiblioteca
              clave={resumen}
              pagina={pagina}
              filtroDePagina={paginaAbierta.filtro}
              variables={fuente.variables.filter((v) => !capas.excluidas.includes(v.variable))}
              excluidas={capas.excluidas}
              rotulo={(v) => rotuloEnBiblioteca(v, capas.rotulos)}
              base={bases.varias ? capas.base_datos : null}
              bases={bases.lista.length || undefined}
              alVolver={() => setResumen(null)}
            />
          ) : (
            <LoadingBlock label="Leyendo las preguntas" variant="inline" />
          )
        ) : pestana === "bloques" ? (
          <BibliotecaBloques
            conTerritorio={conTerritorio}
            busqueda={busqueda}
            alAnadir={(tipo, estilo) => anadirBloque(pagina, tipo, estilo)}
            alResumen={setResumen}
            alBorrarBusqueda={() => setBusqueda("")}
            alBuscarEnPreguntas={() => setPestana("preguntas")}
          />
        ) : fuente ? (
          <BibliotecaPreguntas
            tablero={documento}
            variables={fuente.variables}
            busqueda={busqueda}
            alAnadir={alAnadirPregunta}
            alBorrarBusqueda={alBorrarBusqueda}
            alBuscarEnBloques={alBuscarEnBloques}
          />
        ) : cargaDeFuente === "error" ? (
          <p className="tablero-bib-nota" role="status">{errorDeFuente ?? "No se pudo leer la base del tablero."}</p>
        ) : (
          <LoadingBlock label="Leyendo las preguntas" variant="inline" />
        )}
      </div>
    </Panel>
  );
}
