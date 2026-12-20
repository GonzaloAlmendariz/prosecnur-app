/**
 * Inspector sin selección: el tablero entero y la página abierta (prototipo
 * aprobado, `22-v14-maq-despues-biblioteca-variables`, columna derecha), en el
 * orden en que se arma: cómo se llama el tablero, la página abierta con la
 * relación entre sus bloques, la barra del lector, sus logos y cómo se ve.
 */

import { useMemo } from "react";
import { Database, LayoutDashboard } from "../../../../../vendor/lucide-react";
import { useBasesDelEstudio } from "../../estado/useBases";
import { ELABORADO_POR_DE_PARTIDA } from "../../modelo/creditosDeRecorrido";
import { formatoCasos } from "../../modelo/formato";
import type { FuenteDelTablero, Pagina, Tablero } from "../../modelo/tipos";
import { elaborarTablero, encargarTablero, subtitularTablero, titularTablero } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { Temas } from "../Temas";
import { FiltrosDelLector } from "./FiltrosDelLector";
import { InspectorPagina } from "./InspectorPagina";
import { LogosDelTablero } from "./LogosDelTablero";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { porNombre } from "./modeloInspector";
import { useClienteDelEstudio } from "./useClienteDelEstudio";

export type InspectorTableroProps = { tablero: Tablero; pagina: Pagina | null; fuente: FuenteDelTablero | null };

export function InspectorTablero({ tablero, pagina, fuente }: InspectorTableroProps) {
  const nb = tablero.paginas.reduce((s, p) => s + p.bloques.length, 0);
  const np = tablero.paginas.length;
  // La base se dice con su rótulo ("Base del estudio" si no tiene); el nombre interno no se muestra.
  const bases = useBasesDelEstudio();
  const cliente = useClienteDelEstudio();
  const { elaborado_por: elaboradoPor, por_encargo_de: encargo } = tablero.identidad;
  const variables = useMemo(() => porNombre(fuente?.variables ?? []), [fuente]);
  const encargoDeLaFicha = encargo === undefined && cliente !== "";
  return (
    <>
      <header className="tablero-insp-cab">
        <span className="tablero-insp-cab-textos">
          <span className="tablero-insp-cab-meta">
            Tablero
            <span className="tablero-insp-cab-tam">{`${np} ${np === 1 ? "página" : "páginas"}, ${nb} ${nb === 1 ? "bloque" : "bloques"}`}</span>
          </span>
          <strong className="tablero-insp-cab-tit">{tablero.identidad.titulo || "Tablero sin título"}</strong>
        </span>
      </header>
      <div className="tablero-insp-cuerpo" data-qa-geometry-group="tablero/inspector/tablero" data-qa-geometry-contract="intrinsic">
        <SeccionDelInspector icono={LayoutDashboard} titulo="Tablero">
          {/* Sin título, la barra y la cabecera del inspector dicen "Tablero sin título": el campo lo muestra de partida. */}
          <CampoDeTexto rotulo="Título" valor={tablero.identidad.titulo} partida="Tablero sin título" alCambiar={titularTablero} />
          <CampoDeTexto rotulo="Subtítulo" valor={tablero.identidad.subtitulo} alCambiar={subtitularTablero} />
          <CampoDeTexto rotulo="Elaborado por" valor={elaboradoPor ?? ELABORADO_POR_DE_PARTIDA} alCambiar={elaborarTablero} />
          <CampoDeTexto
            rotulo="Por encargo de"
            valor={encargo ?? cliente}
            ayuda={encargoDeLaFicha ? "Del cliente de la Ficha del estudio" : undefined}
            alCambiar={encargarTablero}
          />
          {fuente ? (
            <p className="tablero-insp-estudio">
              <Database size={14} aria-hidden="true" />
              <b>{bases.rotulo(fuente.base)}</b>
              <small>{`${formatoCasos(fuente.casos.cuentan)}${fuente.ponderado ? ", con peso" : ""}`}</small>
            </p>
          ) : null}
        </SeccionDelInspector>
        {pagina ? <InspectorPagina pagina={pagina} fuente={variables} /> : null}
        <FiltrosDelLector tablero={tablero} fuente={fuente} />
        <LogosDelTablero tablero={tablero} />
        <Temas tablero={tablero} fuente={fuente} />
      </div>
    </>
  );
}
