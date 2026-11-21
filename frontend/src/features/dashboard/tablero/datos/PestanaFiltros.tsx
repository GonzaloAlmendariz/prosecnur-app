/**
 * Datos > Filtros (prototipo, captura `22-v17-maq-datos-cortes`): la barra de filtros
 * tal como la verá el lector, las preguntas que pueden ser filtro y, de las
 * declaradas, su orden, su forma y los casos de cada categoría. Una categoría con
 * menos casos que el mínimo no se puede elegir y se avisa.
 */

import { useState } from "react";

import { Alert } from "../../../../components/Alert";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { ArrowDown, ArrowUp, Filter, ListChecks, Monitor } from "../../../../vendor/lucide-react";
import { filtrosDeLaBarra } from "../lector/VistaPrevia";
import type { FiltroActivo } from "../modelo/contratoVista";
import { combinarDosFiltros, declararFiltro, formaDeFiltro, moverFiltro } from "../modelo/operaciones";
import { FORMAS_DE_CORTE, type FormaDeCorte, type FuenteDelTablero, type Tablero, type VariableDeFuente } from "../modelo/tipos";
import { BarraFiltros, formaDe } from "../vista/BarraFiltros";
import { editarDocumento } from "./editarDocumento";
import { categoriasChicas, filtrosCandidatos, nombreDe } from "./modeloDatos";

const NOMBRE_FORMA: Record<FormaDeCorte, string> = { fichas: "Fichas", segmentado: "Segmentado", desplegable: "Desplegable" };

function FiltroDeclarado({ v, tablero, fuente, posicion, total }: { v: VariableDeFuente; tablero: Tablero; fuente: FuenteDelTablero; posicion: number; total: number }) {
  const nombre = nombreDe(v, tablero);
  // Sin forma declarada se muestra la que usará el lector (la de partida según cuántas categorías tiene).
  const deBarra = filtrosDeLaBarra(tablero, fuente).find((f) => f.variable === v.variable);
  const forma = deBarra ? formaDe(deBarra) : "fichas";
  return (
    <li className="tablero-datos-filtro-declarado">
      <div className="tablero-datos-filtro-cab">
        <span className="tablero-datos-filtro-nombre">
          <strong>{nombre}</strong>
          {nombre !== v.etiqueta ? <small>{v.etiqueta}</small> : null}
        </span>
        <span className="tablero-datos-filtro-acciones">
          <PulsoSelect
            size="sm"
            ariaLabel={`Forma de ${nombre} en la barra`}
            value={forma}
            onValueChange={(f) => editarDocumento((d) => formaDeFiltro(d, v.variable, f as FormaDeCorte))}
            options={FORMAS_DE_CORTE.map((f) => ({ value: f, label: NOMBRE_FORMA[f] }))}
          />
          <PulsoButton variant="icon" size="sm" aria-label={`Subir ${nombre}`} ayuda="Subir" disabled={posicion === 0} onClick={() => editarDocumento((d) => moverFiltro(d, v.variable, -1))}>
            <ArrowUp size={14} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton variant="icon" size="sm" aria-label={`Bajar ${nombre}`} ayuda="Bajar" disabled={posicion === total - 1} onClick={() => editarDocumento((d) => moverFiltro(d, v.variable, 1))}>
            <ArrowDown size={14} aria-hidden="true" />
          </PulsoButton>
        </span>
      </div>
      <ul className="tablero-datos-categorias" data-qa-geometry-group={`tablero/datos/categorias/${v.variable}`} data-qa-geometry-contract="intrinsic">
        {v.categorias.map((c) => (
          <li key={c.codigo} className={`tablero-datos-categoria${c.menos_del_minimo ? " is-chica" : ""}`}>
            <span className="tablero-datos-categoria-nombre">{c.etiqueta ?? c.codigo}</span>
            <span className="tablero-datos-categoria-casos">{c.menos_del_minimo ? `Menos de ${tablero.minimo_casos.suprimir} casos` : formatoConteoDe(c.n, "caso")}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function PestanaFiltros({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const [activo, setActivo] = useState<FiltroActivo>([]);
  // Un filtro sirve si el lector puede elegir al menos dos categorías con casos; los declarados se listan siempre.
  const candidatos = filtrosCandidatos(fuente).filter(
    (v) => tablero.cortes.variables.includes(v.variable) || v.categorias.filter((c) => !c.menos_del_minimo).length >= 2,
  );
  const declarados = tablero.cortes.variables
    .map((id) => fuente.variables.find((v) => v.variable === id))
    .filter((v): v is VariableDeFuente => v !== undefined);
  const chicas = declarados.flatMap((v) => categoriasChicas(v).map((c) => `${c.etiqueta ?? c.codigo} (${nombreDe(v, tablero)})`));

  return (
    <div className="tablero-datos-filtros">
      <Panel
        className="tablero-datos-panel"
        title={<span className="tablero-datos-titulo"><Monitor size={16} aria-hidden="true" />Barra de filtros del lector</span>}
      >
        <div className="tablero-datos-barra">
          {declarados.length ? (
            <BarraFiltros filtros={filtrosDeLaBarra(tablero, fuente)} activo={activo} cruzarDos={tablero.cortes.cruzar_dos} alCambiar={setActivo} />
          ) : (
            <p className="tablero-datos-nota">El tablero no declara filtros: el lector ve todo el estudio.</p>
          )}
        </div>
      </Panel>
      <div className="tablero-datos-dos">
        <Panel
          className="tablero-datos-panel"
          title={<span className="tablero-datos-titulo"><ListChecks size={16} aria-hidden="true" />Preguntas que pueden ser filtro</span>}
        >
          {candidatos.length ? (
            <ul className="tablero-datos-lista">
              {candidatos.map((v) => {
                const conCasos = v.categorias.filter((c) => !c.menos_del_minimo).length;
                return (
                  <li key={v.variable}>
                    <PulsoSwitch
                      label={nombreDe(v, tablero)}
                      description={formatoConteoDe(conCasos, "categoría con casos", "categorías con casos")}
                      checked={tablero.cortes.variables.includes(v.variable)}
                      onCheckedChange={(si) => editarDocumento((d) => declararFiltro(d, v.variable, si))}
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="tablero-datos-nota">Ninguna pregunta del estudio puede ser filtro.</p>
          )}
        </Panel>
        <Panel
          className="tablero-datos-panel"
          title={(
            <span className="tablero-datos-titulo">
              <Filter size={16} aria-hidden="true" />
              Filtros declarados
              <span className="tablero-datos-cuenta">{`${declarados.length} de ${candidatos.length}`}</span>
            </span>
          )}
        >
          {chicas.length ? (
            <Alert kind="warn">
              <strong>{chicas.length === 1 ? "1 categoría con menos de 5 casos" : `${chicas.length} categorías con menos de 5 casos`}</strong>
              {` ${chicas.join(", ")}. ${chicas.length === 1 ? "El lector no la puede elegir" : "El lector no las puede elegir"}, y el tablero publicado no dice cuántos casos tiene cada categoría.`}
            </Alert>
          ) : null}
          {declarados.length ? (
            <ol className="tablero-datos-declarados">
              {declarados.map((v, i) => <FiltroDeclarado key={v.variable} v={v} tablero={tablero} fuente={fuente} posicion={i} total={declarados.length} />)}
            </ol>
          ) : (
            <p className="tablero-datos-nota">Activa una pregunta de la lista para que el lector pueda filtrar por ella.</p>
          )}
          <div className="tablero-datos-pie">
            <PulsoSwitch
              label="Combinar dos filtros"
              description="El lector puede usar dos filtros a la vez."
              checked={tablero.cortes.cruzar_dos}
              disabled={declarados.length < 2}
              onCheckedChange={(si) => editarDocumento((d) => combinarDosFiltros(d, si))}
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}
