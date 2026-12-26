/**
 * Datos > Filtros (prototipo, captura `22-v17-maq-datos-cortes`): la barra de filtros
 * tal como la verá el lector, las preguntas que pueden ser filtro y, de las
 * declaradas, si se ofrece en "Comparar por" (`cortes.comparar`) y los casos de cada categoría.
 * El orden, la forma de cada control, combinar dos y varias opciones a la vez se deciden en la Barra del lector,
 * en el panel del tablero de Dashboard (decisión I4 del 19-12); la sección de arriba lleva ahí. Con la regla de
 * partida (sección 11 del contrato E3) una categoría con pocos casos se puede elegir y
 * se avisa que sus cifras llevan la nota de base pequeña; en modo estricto no se puede
 * elegir.
 */

import { AvisoDeChicas } from "./AvisoDeChicas";
import { EmptyState } from "../../../../components/States";
import { useState } from "react";
import { useInRouterContext, useNavigate } from "react-router-dom";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { useSeleccionStore } from "../estado/useSeleccionStore";

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Filter, ListChecks, Monitor } from "../../../../vendor/lucide-react";
import { ColumnasDeHoja, Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { filtrosDeLaBarra, opcionesDeLaBarra } from "../lector/VistaPrevia";
import type { FiltroActivo } from "../modelo/contratoVista";
import { filtrosParaComparar } from "../modelo/filtrosParaComparar";
import { declararFiltro, ofrecerParaComparar } from "../modelo/operaciones";
import { type FuenteDelTablero, type Tablero, type VariableDeFuente } from "../modelo/tipos";
import { BarraFiltros } from "../vista/BarraFiltros";
import { editarDocumento } from "./editarDocumento";
import { useColorDeOpciones } from "./useColorDeOpciones";
import { avisoDeCategoriasChicas, categoriaElegible, categoriasChicas, filtrosCandidatos, nombreDe } from "./modeloDatos";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDelEstudio } from "../estado/useBases";
import { baseDelFiltro } from "../modelo/bases";


function FiltroDeclarado({ v, tablero }: { v: VariableDeFuente; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const nombre = nombreDe(v, capas);
  const elegible = (c: VariableDeFuente["categorias"][number]) => categoriaElegible(c, tablero.proteccion);
  const mayor = Math.max(0, ...v.categorias.filter(elegible).map((c) => c.n));
  return (
    <li className="tablero-datos-filtro-declarado">
      {/* Dos filas (auditoría estética D7): el nombre entero, y debajo si se ofrece para comparar. */}
      <div className="tablero-datos-filtro-cab">
        <div className="tablero-datos-filtro-titulo">
          <span className="tablero-datos-filtro-nombre">
            <strong>{nombre}</strong>
            {nombre !== v.etiqueta ? <small>{v.etiqueta}</small> : null}
          </span>
        </div>
        <div className="tablero-datos-filtro-acciones">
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

/** Lleva al panel del tablero en Dashboard, donde vive la Barra del lector. */
function IrADiseno() {
  const { hrefDe } = useSeccion("dashboard");
  const navigate = useNavigate();
  return (
    <PulsoButton variant="secondary" size="sm" nav onClick={() => {
        // La Barra del lector está en el panel del tablero, que se ve sin bloque elegido.
        useSeleccionStore.getState().seleccionar(null);
        navigate(hrefDe("seccion", "diseno"));
      }}>
      Cambiar en Dashboard
    </PulsoButton>
  );
}

export function PestanaFiltros({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const capas = useCapasVigentes(tablero);
  const bases = useBasesDelEstudio();
  // Fuera de un router (una prueba suelta de Datos) no hay a dónde ir.
  const conRouter = useInRouterContext();
  const base = capas.base_datos;
  // Los filtros de esta base: un filtro es de la base donde se declaró (contrato E3, 15.1).
  const deEstaBase = (variable: string) => baseDelFiltro(tablero, variable, bases.predeterminada) === base;
  const colorDe = useColorDeOpciones(tablero);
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
  return (
    <Hoja className="tablero-datos-filtros">
      <SeccionDeHoja
        titulo="Barra de filtros del lector"
        icono={Monitor}
        acciones={conRouter ? <IrADiseno /> : undefined}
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
                        <i key={c.codigo} data-i={i % 6} data-chica={c.menos_del_minimo || undefined} style={{ flexGrow: c.n, background: colorDe(v.variable, c.codigo) ?? undefined }} title={`${c.etiqueta ?? c.codigo}: ${formatoConteoDe(c.n, "caso")}`} />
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
        >
          {chicas.length ? (
            <AvisoDeChicas kind={tablero.proteccion === "aviso" ? "info" : "warn"} titulo={`${aviso.titulo}: ${aviso.detalle}.`} chicas={chicas} />
          ) : null}
          {declarados.length ? (
            <ol className="tablero-datos-declarados" data-qa-geometry-group="tablero/datos/declarados" data-qa-geometry-contract="intrinsic">
              {declarados.map((v) => <FiltroDeclarado key={v.variable} v={v} tablero={tablero} />)}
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
