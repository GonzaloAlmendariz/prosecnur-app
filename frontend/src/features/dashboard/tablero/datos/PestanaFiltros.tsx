/**
 * Datos > Filtros (prototipo, captura `22-v17-maq-datos-cortes`): la barra de filtros
 * tal como la verá el lector, las preguntas que pueden ser filtro y, de las
 * declaradas, su orden, su forma, si se ofrece en "Comparar por" (`cortes.comparar`) y los casos de cada categoría. Con la regla de
 * partida (sección 11 del contrato E3) una categoría con pocos casos se puede elegir y
 * se avisa que sus cifras llevan la nota de base pequeña; en modo estricto no se puede
 * elegir.
 */

import { AvisoDeChicas } from "./AvisoDeChicas";
import { EmptyState } from "../../../../components/States";
import { useState } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { formatoConteo, formatoConteoDe } from "../../../../lib/formatoNumero";
import { ArrowDown, ArrowUp, Filter, ListChecks, Monitor } from "../../../../vendor/lucide-react";
import { ColumnasDeHoja, Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { Segmentado } from "../editor/controles/Segmentado";
import { filtrosDeLaBarra, opcionesDeLaBarra } from "../lector/VistaPrevia";
import type { FiltroActivo } from "../modelo/contratoVista";
import { filtrosParaComparar } from "../modelo/filtrosParaComparar";
import { combinarDosFiltros, declararFiltro, formaDeFiltro, moverFiltro, ofrecerParaComparar, variasOpcionesALaVez } from "../modelo/operaciones";
import { estadosDeSiempre, estadosPorVarias, opcionesALaVez, textoDeTopes } from "../modelo/opcionesALaVez";
import { FORMAS_DE_CORTE, type FormaDeCorte, type FuenteDelTablero, type Tablero, type VariableDeFuente } from "../modelo/tipos";
import { BarraFiltros, formaDe } from "../vista/BarraFiltros";
import { editarDocumento } from "./editarDocumento";
import { avisoDeCategoriasChicas, categoriaElegible, categoriasChicas, filtrosCandidatos, nombreDe } from "./modeloDatos";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDelEstudio } from "../estado/useBases";
import { baseDelFiltro } from "../modelo/bases";

const NOMBRE_FORMA: Record<FormaDeCorte, string> = { fichas: "Fichas", segmentado: "Segmentado", desplegable: "Desplegable" };

function FiltroDeclarado({ v, tablero, fuente, posicion, total }: { v: VariableDeFuente; tablero: Tablero; fuente: FuenteDelTablero; posicion: number; total: number }) {
  const capas = useCapasVigentes(tablero);
  const nombre = nombreDe(v, capas);
  // Sin forma declarada se muestra la que usará el lector (la de partida según cuántas categorías tiene).
  const deBarra = filtrosDeLaBarra(tablero, fuente, capas.base_datos).find((f) => f.variable === v.variable);
  const forma = deBarra ? formaDe(deBarra) : "fichas";
  const elegible = (c: VariableDeFuente["categorias"][number]) => categoriaElegible(c, tablero.proteccion);
  const mayor = Math.max(0, ...v.categorias.filter(elegible).map((c) => c.n));
  return (
    <li className="tablero-datos-filtro-declarado">
      {/* Dos filas (auditoría estética D7): el nombre entero con su orden, y debajo cómo se ofrece. */}
      <div className="tablero-datos-filtro-cab">
        <div className="tablero-datos-filtro-titulo">
          <span className="tablero-datos-filtro-nombre">
            <strong>{nombre}</strong>
            {nombre !== v.etiqueta ? <small>{v.etiqueta}</small> : null}
          </span>
          <span className="tablero-datos-filtro-orden">
            <PulsoButton variant="icon" size="sm" aria-label={`Subir ${nombre}`} ayuda="Subir" disabled={posicion === 0} onClick={() => editarDocumento((d) => moverFiltro(d, v.variable, -1))}>
              <ArrowUp size={14} aria-hidden="true" />
            </PulsoButton>
            <PulsoButton variant="icon" size="sm" aria-label={`Bajar ${nombre}`} ayuda="Bajar" disabled={posicion === total - 1} onClick={() => editarDocumento((d) => moverFiltro(d, v.variable, 1))}>
              <ArrowDown size={14} aria-hidden="true" />
            </PulsoButton>
          </span>
        </div>
        <div className="tablero-datos-filtro-acciones">
          <Segmentado
            compacto
            etiqueta={`Forma de ${nombre} en la barra`}
            valor={forma}
            opciones={FORMAS_DE_CORTE.map((f) => [f, NOMBRE_FORMA[f]] as const)}
            alCambiar={(f) => editarDocumento((d) => formaDeFiltro(d, v.variable, f))}
          />
          <PulsoSwitch
            size="sm"
            label="Ofrecer para comparar"
            checked={filtrosParaComparar(tablero.cortes).includes(v.variable)}
            onCheckedChange={(si) => editarDocumento((d) => ofrecerParaComparar(d, v.variable, si))}
          />
        </div>
      </div>
      <ul className="tablero-datos-categorias" data-qa-geometry-group={`tablero/datos/categorias/${v.variable}`} data-qa-geometry-contract="intrinsic">
        {v.categorias.map((c) => (
          <li key={c.codigo} className={`tablero-datos-categoria${elegible(c) ? "" : " is-chica"}`}>
            <span className="tablero-datos-categoria-nombre" title={c.etiqueta ?? c.codigo}>{c.etiqueta ?? c.codigo}</span>
            {/* La barra dibuja los casos que da R, a escala de la categoría con más casos de este filtro. */}
            <span className="tablero-datos-categoria-barra" aria-hidden="true">
              {elegible(c) ? <i style={{ transform: `scaleX(${mayor > 0 ? c.n / mayor : 0})` }} /> : null}
            </span>
            <span className="tablero-datos-categoria-casos">
              {elegible(c) ? formatoConteoDe(c.n, "caso") : `Menos de ${tablero.minimo_casos.suprimir} casos, no se puede elegir`}
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function PestanaFiltros({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const capas = useCapasVigentes(tablero);
  const bases = useBasesDelEstudio();
  const base = capas.base_datos;
  // Los filtros de esta base: un filtro es de la base donde se declaró (contrato E3, 15.1).
  const deEstaBase = (variable: string) => baseDelFiltro(tablero, variable, bases.predeterminada) === base;
  const [activo, setActivo] = useState<FiltroActivo>([]);
  // Un filtro sirve si el lector puede elegir al menos dos categorías con casos; los declarados se listan siempre.
  const candidatos = filtrosCandidatos(fuente).filter(
    (v) => (tablero.cortes.variables.includes(v.variable) && deEstaBase(v.variable)) || v.categorias.filter((c) => c.n > 0 && categoriaElegible(c, tablero.proteccion)).length >= 2,
  );
  const declarados = tablero.cortes.variables
    .filter(deEstaBase)
    .map((id) => fuente.variables.find((v) => v.variable === id))
    .filter((v): v is VariableDeFuente => v !== undefined);
  const chicas = declarados.flatMap((v) => categoriasChicas(v).map((c) => `${c.etiqueta ?? c.codigo} (${nombreDe(v, capas)})`));
  const aviso = avisoDeCategoriasChicas(chicas.length, tablero.proteccion, tablero.minimo_casos);

  const barra = filtrosDeLaBarra(tablero, fuente, bases.predeterminada);
  const variasEncendida = tablero.cortes.varias_opciones === true;
  const estricta = tablero.proteccion === "estricta";
  // Lo que cuesta en el publicado: cada combinación de opciones es un estado más del paquete (modelo/opcionesALaVez.ts).
  const conCategorias = barra.map((f) => ({ variable: f.variable, categorias: f.categorias.length }));
  const topes = opcionesALaVez(conCategorias, tablero.cortes.cruzar_dos, tablero.proteccion, true);
  const textoTopes = textoDeTopes(Object.values(topes));
  const masEstados = estadosPorVarias(conCategorias, topes);
  const siempre = estadosDeSiempre(conCategorias, tablero.cortes.cruzar_dos);
  const detalleVarias = estricta
    ? "Con protección estricta, una opción por filtro."
    : variasEncendida && textoTopes
      ? `${textoTopes}; el tablero publicado pasa de ${formatoConteo(siempre)} a ${formatoConteo(siempre + masEstados)} combinaciones de filtros.`
      : undefined;
  return (
    <Hoja className="tablero-datos-filtros">
      <SeccionDeHoja
        titulo="Barra de filtros del lector"
        icono={Monitor}
        acciones={declarados.length ? (
          <PulsoSwitch
            size="sm"
            label="Varias opciones a la vez"
            description={detalleVarias}
            checked={variasEncendida && !estricta}
            disabled={estricta}
            onCheckedChange={(si) => editarDocumento((d) => variasOpcionesALaVez(d, si))}
          />
        ) : undefined}
      >
        <div className="tablero-datos-barra">
          {declarados.length ? (
            <BarraFiltros filtros={barra} opcionesALaVez={opcionesDeLaBarra(tablero, barra)} activo={activo} cruzarDos={tablero.cortes.cruzar_dos} alCambiar={setActivo} minimo={tablero.minimo_casos.suprimir} proteccion={tablero.proteccion} />
          ) : (
            <div className="tablero-datos-barra-vacia">
              <Filter size={15} aria-hidden="true" />
              <span>Sin filtros: el lector ve todo el estudio.</span>
            </div>
          )}
        </div>
      </SeccionDeHoja>
      <ColumnasDeHoja grupo="tablero/datos/filtros">
        <SeccionDeHoja data-qa-geometry-capacity="owned" titulo="Preguntas que pueden ser filtro" icono={ListChecks} cuenta={candidatos.length}>
          {candidatos.length ? (
            <ul className="tablero-hoja-lista tablero-datos-candidatos" data-qa-geometry-group="tablero/datos/candidatos" data-qa-geometry-contract="intrinsic">
              {candidatos.map((v) => {
                const conCasos = v.categorias.filter((c) => c.n > 0 && categoriaElegible(c, tablero.proteccion)).length;
                // El mismo nombre ya es un filtro de otra base: el tablero lo declara una sola vez.
                const deOtra = tablero.cortes.variables.includes(v.variable) && !deEstaBase(v.variable);
                return (
                  <li key={v.variable} className="tablero-hoja-renglon">
                    <PulsoSwitch
                      size="sm"
                      label={nombreDe(v, capas)}
                      description={deOtra ? `Ya es un filtro de la base ${bases.rotulo(baseDelFiltro(tablero, v.variable, bases.predeterminada))}` : undefined}
                      checked={tablero.cortes.variables.includes(v.variable) && !deOtra}
                      disabled={deOtra}
                      onCheckedChange={(si) => editarDocumento((d) => declararFiltro(d, v.variable, si, base === bases.predeterminada ? null : base))}
                    />
                    {/* Los casos de cada categoría (de R), uno junto al otro: se ve de un vistazo si alguna queda chica. */}
                    <span className="tablero-datos-candidato-tira" aria-hidden="true">
                      {v.categorias.filter((c) => c.n > 0).map((c, i) => (
                        <i key={c.codigo} data-i={i % 6} data-chica={c.menos_del_minimo || undefined} style={{ flexGrow: c.n }} title={`${c.etiqueta ?? c.codigo}: ${formatoConteoDe(c.n, "caso")}`} />
                      ))}
                    </span>
                    <span className="tablero-datos-candidato-cuenta">{formatoConteoDe(conCasos, "categoría", "categorías")}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="tablero-hoja-vacio">Ninguna pregunta del estudio puede ser filtro.</p>
          )}
        </SeccionDeHoja>
        <SeccionDeHoja
          data-qa-geometry-capacity="owned"
          titulo="Filtros declarados"
          icono={Filter}
          cuenta={declarados.length}
          acciones={(
            <PulsoSwitch
              size="sm"
              label="Combinar dos filtros"
              checked={tablero.cortes.cruzar_dos}
              disabled={declarados.length < 2}
              onCheckedChange={(si) => editarDocumento((d) => combinarDosFiltros(d, si))}
            />
          )}
        >
          {chicas.length ? (
            <AvisoDeChicas kind={tablero.proteccion === "aviso" ? "info" : "warn"} titulo={`${aviso.titulo}: ${aviso.detalle}.`} chicas={chicas} />
          ) : null}
          {declarados.length ? (
            <ol className="tablero-datos-declarados" data-qa-geometry-group="tablero/datos/declarados" data-qa-geometry-contract="intrinsic">
              {declarados.map((v, i) => <FiltroDeclarado key={v.variable} v={v} tablero={tablero} fuente={fuente} posicion={i} total={declarados.length} />)}
            </ol>
          ) : (
            <EmptyState
              variant="inline"
              icon={<Filter size={20} aria-hidden="true" />}
              title="Ningún filtro declarado"
              hint="Enciende una pregunta de la lista para ofrecerla como filtro al lector."
            />
          )}
        </SeccionDeHoja>
      </ColumnasDeHoja>
    </Hoja>
  );
}
