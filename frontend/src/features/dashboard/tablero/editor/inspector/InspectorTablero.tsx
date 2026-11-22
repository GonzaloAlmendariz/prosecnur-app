/**
 * Inspector sin selección: el tablero entero y la página abierta (prototipo
 * aprobado, `22-v14-maq-despues-biblioteca-variables`, columna derecha):
 * título y subtítulo, el estudio con el que se calcula, la página y los
 * filtros del lector.
 */

import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { Database, Filter } from "../../../../../vendor/lucide-react";
import { formatoCasos } from "../../modelo/formato";
import type { FuenteDelTablero, Pagina, Tablero } from "../../modelo/tipos";
import { cruzarDosFiltros, subtitularTablero, titularTablero } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { Temas } from "../Temas";
import { InspectorPagina } from "./InspectorPagina";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { rotulosSinRepetir } from "../../modelo/rotulos";

export type InspectorTableroProps = { tablero: Tablero; pagina: Pagina | null; fuente: FuenteDelTablero | null };

export function InspectorTablero({ tablero, pagina, fuente }: InspectorTableroProps) {
  const nb = tablero.paginas.reduce((s, p) => s + p.bloques.length, 0);
  const np = tablero.paginas.length;
  const filtros = tablero.cortes.variables;
  const enunciado = (v: string) => fuente?.variables.find((x) => x.variable === v)?.etiqueta ?? v;
  const rotulos = rotulosSinRepetir(filtros.map((v) => ({ clave: v, propio: tablero.rotulos[v] ?? null, enunciado: enunciado(v) })));
  return (
    <>
      <header className="tablero-insp-cab">
        <span className="tablero-insp-cab-meta">
          Tablero
          <span className="tablero-insp-cab-tam">{`${np} ${np === 1 ? "página" : "páginas"}, ${nb} ${nb === 1 ? "bloque" : "bloques"}`}</span>
        </span>
        <strong className="tablero-insp-cab-tit">{tablero.identidad.titulo || "Tablero sin título"}</strong>
      </header>
      <div className="tablero-insp-cuerpo" data-qa-geometry-group="tablero/inspector/tablero" data-qa-geometry-contract="intrinsic">
        <SeccionDelInspector titulo="Tablero">
          <CampoDeTexto rotulo="Título" valor={tablero.identidad.titulo} alCambiar={titularTablero} />
          <CampoDeTexto rotulo="Subtítulo" valor={tablero.identidad.subtitulo} alCambiar={subtitularTablero} />
          {fuente ? (
            <p className="tablero-insp-estudio">
              <Database size={15} aria-hidden="true" />
              <span>
                <b>{fuente.base}</b>
                <small>{`${formatoCasos(fuente.casos.cuentan)}${fuente.ponderado ? ", con peso" : ""}`}</small>
              </span>
            </p>
          ) : null}
        </SeccionDelInspector>
        {pagina ? <InspectorPagina pagina={pagina} /> : null}
        <SeccionDelInspector titulo="Filtros del lector" resumen={`${filtros.length} ${filtros.length === 1 ? "filtro" : "filtros"}`}>
          {filtros.length ? (
            <ul className="tablero-insp-lista is-filtros" aria-label="Filtros del lector">
              {filtros.map((v) => {
                const cats = fuente?.variables.find((x) => x.variable === v)?.categorias.length ?? 0;
                return (
                  <li key={v}>
                    <Filter size={13} aria-hidden="true" />
                    <span title={enunciado(v)}>{rotulos.get(v)}</span>
                    {cats ? <small>{`${cats} ${cats === 1 ? "categoría" : "categorías"}`}</small> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="tablero-insp-nota">El tablero no declara filtros. Se declaran en Datos.</p>
          )}
          <PulsoSwitch
            size="sm"
            label="Combinar dos filtros"
            description="El lector puede usar dos filtros a la vez."
            checked={tablero.cortes.cruzar_dos}
            disabled={filtros.length < 2}
            onCheckedChange={cruzarDosFiltros}
          />
        </SeccionDelInspector>
        <Temas tablero={tablero} fuente={fuente} />
      </div>
    </>
  );
}
