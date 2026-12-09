/**
 * Grupo Datos del inspector de un bloque. Arriba de todo, los roles del gráfico
 * en casillas con nombre (`Casilla`): "Pregunta" (qué muestra) y "Comparar por"
 * (el segmento). Debajo, el tipo de gráfico. Los filtros, del bloque, de la
 * página y del lector, van en la pestaña Filtros.
 *
 * Cada casilla elige con un desplegable con buscador (`SelectorDePregunta`, en
 * forma de botón). Un bloque de varias preguntas no pasa del tope del motor
 * (`TOPE_DE_PREGUNTAS`, `TOPE_DE_CIFRAS`).
 */

import { VerEnFrecuencias } from "./VerEnFrecuencias";
import { comparaDePartida } from "../../modelo/compararDePartida";
import { useEffect } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { Hash, MessageCircleQuestion, Trash2 } from "../../../../../vendor/lucide-react";
import { nombreDePregunta } from "../../bloques/partes";
import { rotuloDeItem } from "../../bloques/FilaCifras";
import { CATALOGO, resumenDe } from "../../modelo/catalogo";
import { admite, admitePromedio, medidaPara, perfilDe, preguntasQueSeSuman, TOPE_DE_CIFRAS, TOPE_DE_PREGUNTAS } from "../../modelo/compatibles";
import type { CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, ItemDeCifra, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { rotuloEnBiblioteca } from "../biblioteca/modeloBiblioteca";
import { opcionesDePreguntas, type OpcionDePregunta } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { cambiarTipoDelBloque, completarTipo, conAspecto, parcharBloque, ponerAspecto, reemplazarBloque } from "./accionesInspector";
import { bloqueConResumen } from "../galeria/resumenes";
import { BateriaDelResumen, DatosDelResumen } from "./DatosDelResumen";
import { BateriaPorBase } from "./BateriaPorBase";
import { LineaPorNivel } from "./LineaPorNivel";
import { CAPACIDAD_DE_RESUMENES } from "../../modelo/capacidadDeTipos";
import { DatosSinCifras, FraseDelHallazgo } from "./DatosSinCifras";
import { bloqueConPreguntaQuitada, bloqueConPreguntaSumada, conEnunciado, consultaConPregunta, esDeVarias, itemNuevo, perfilDelBloque, preguntasParaSumar } from "./modeloInspector";
import { Casilla } from "./Casilla";
import { Estantes } from "./Estantes";
import { TipoDeGrafico } from "./TipoDeGrafico";
import { TramosDelHistograma } from "./TramosDelHistograma";
import { ES_MAPA, MedidaDelMapa } from "./MedidaDelMapa";
import { opcionParaFijar } from "../../bloques/opcionDeLaCifra";
import { useCapasVigentes } from "../../estado/baseVigente";
import { CasillaDeBase } from "../bases/CasillaDeBase";
import { CifraDeNumerica, CifraDeNumericaEnItem } from "./CifraDeNumerica";

export type GrupoDatosProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
};

const CASOS = "__casos";
const PROMEDIO = "__promedio";

/** Enunciado de la fuente, para que el inspector nunca muestre el nombre interno de una pregunta. */
const deFuente = (fuente: ReadonlyMap<string, VariableDeFuente>) => (v: string) => fuente.get(v)?.etiqueta || undefined;

function enunciadosDe(fuente: ReadonlyMap<string, VariableDeFuente>, vars: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const v of vars) {
    const e = fuente.get(v)?.etiqueta;
    if (e) out[v] = e;
  }
  return out;
}
const LA_MAYOR = "__mayor";

/** La opción que no es una pregunta: cuenta los casos del estudio. */
const OPCION_CASOS: OpcionDePregunta = { valor: CASOS, rotulo: "Casos del estudio" };

function enunciadosCon(b: Bloque, v: VariableDeFuente) {
  const previos = b.aspecto.enunciados;
  const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
  return conAspecto(b.aspecto, "enunciados", { ...base, [v.variable]: v.etiqueta });
}

/** Lo que acompaña a la pregunta de ciertos tipos: la cifra que se muestra y la frase del hallazgo. */
function ExtrasDeLaPregunta({ bloque, tablero, fuente, carga, contexto }: GrupoDatosProps) {
  // Total y línea por nivel elige sus series en su propia sección: no lleva "Cifra que se compara".
  const conCifra = bloque.tipo === "cifra" || bloque.tipo === "hallazgo" || (DE_COMPARACION.has(bloque.tipo) && resumenDe(bloque) !== "lineas_nivel");
  if (!conCifra && bloque.tipo !== "hallazgo") return null;
  return (
    <>
      {conCifra ? <OpcionDeLaCifra bloque={bloque} fuente={fuente} tablero={tablero} carga={carga} contexto={contexto} /> : null}
      {bloque.tipo === "cifra" || bloque.tipo === "hallazgo" ? <CifraDeNumerica bloque={bloque} /> : null}
      {bloque.tipo === "hallazgo" ? <FraseDelHallazgo bloque={bloque} /> : null}
    </>
  );
}

function PreguntaUnica({ bloque, tablero, fuente, carga, contexto }: GrupoDatosProps) {
  const capas = useCapasVigentes(tablero);
  const acepta = CATALOGO[bloque.tipo].acepta;
  // Los mapas no aceptan un tipo de pregunta sino un papel: el de cobertura y las áreas, la pregunta territorial;
  // el de resultado, cualquier otra de una opción o de escala (`compatibles.ts`).
  const territorial = capas.territorio?.variable ?? null;
  const sirve = (v: VariableDeFuente) => (CATALOGO[bloque.tipo].territorio ? admite(perfilDe(v, territorial), bloque.tipo) : acepta.includes(v.tipo));
  const candidatas = [...fuente.values()].filter((v) => sirve(v) && !capas.excluidas.includes(v.variable));
  // Un bloque que compara bases lleva su pregunta en cada parte: aquí se dice la de la base del panel y se
  // cambia en la casilla Base, base por base.
  const partes = bloque.consulta?.comparar_bases ?? [];
  const actual = partes.length ? (partes.find((p) => p.base_datos === capas.base_datos) ?? partes[0]).variable : bloque.consulta?.variables[0];
  const elegida = actual ? fuente.get(actual) : undefined;
  const opciones = opcionesDePreguntas(candidatas, capas.rotulos);
  if (partes.length) {
    return (
      <Casilla
        icono={MessageCircleQuestion}
        nombre="Pregunta"
        valor={elegida ? rotuloEnBiblioteca(elegida, capas.rotulos) : "La misma pregunta en cada base"}
        titulo={elegida?.etiqueta}
        vacio="Sin elegir"
      />
    );
  }
  // Solo estos tipos llevan algo más bajo la pregunta; sin ellos la casilla no reserva espacio.
  const conExtras = elegida !== undefined && (bloque.tipo === "cifra" || bloque.tipo === "hallazgo" || DE_COMPARACION.has(bloque.tipo));
  const extras = conExtras ? <ExtrasDeLaPregunta bloque={bloque} tablero={tablero} fuente={fuente} carga={carga} contexto={contexto} /> : null;
  const elegir = (nombre: string) => {
    const v = fuente.get(nombre);
    if (!v) return;
    parcharBloque(bloque.id, { consulta: consultaConPregunta(bloque, v), aspecto: conAspecto(conEnunciado(bloque.aspecto, v), "titulo", v.etiqueta) });
  };
  return (
    <Casilla
      icono={MessageCircleQuestion}
      nombre="Pregunta"
      valor={elegida ? (opciones.find((o) => o.valor === actual)?.rotulo ?? rotuloEnBiblioteca(elegida, capas.rotulos)) : null}
      titulo={elegida?.etiqueta}
      vacio={candidatas.length ? "Sin elegir" : "El estudio no tiene preguntas que este bloque sepa mostrar."}
      soltar={{ opciones, alSoltar: elegir }}
      accion={(
        <SelectorDePregunta
          boton={elegida ? "Cambiar" : "Elegir"}
          ariaLabel="Pregunta"
          valor={elegida ? actual : undefined}
          opciones={opciones}
          disabled={!candidatas.length}
          alElegir={elegir}
        />
      )}
    >
      {extras}
      {elegida && actual ? <VerEnFrecuencias variable={actual} /> : null}
    </Casilla>
  );
}

function PreguntasVarias({ bloque, tablero, fuente, carga, contexto }: GrupoDatosProps) {
  const capas = useCapasVigentes(tablero);
  const vars = bloque.consulta?.variables ?? [];
  const primera = vars.length ? (fuente.get(vars[0]) ?? null) : null;
  const candidatas = preguntasQueSeSuman(primera, [...fuente.values()], vars, capas.excluidas);
  // Las que no se suman también se listan, apagadas y con su causa: así no desaparecen sin explicación.
  const ofrecidas = preguntasParaSumar(primera, [...fuente.values()], vars, capas.excluidas);
  // Un panorama o unas fortalezas llevan de 2 a 12 preguntas (tabla de capacidad): en el tope, la casilla dice su causa.
  const resumen = resumenDe(bloque);
  const topeDelResumen = resumen === "panorama" || resumen === "fortalezas" ? CAPACIDAD_DE_RESUMENES[resumen].topes.preguntas : undefined;
  const minimo = topeDelResumen?.minimo ?? 1;
  const lleno = vars.length >= (topeDelResumen?.maximo ?? TOPE_DE_PREGUNTAS);
  const quitar = (nombre: string) => {
    if (!bloque.consulta) return;
    parcharBloque(bloque.id, bloqueConPreguntaQuitada(bloque, nombre, fuente));
  };
  return (
    <Casilla
      icono={MessageCircleQuestion}
      nombre="Preguntas"
      valor={`${vars.length} ${vars.length === 1 ? "pregunta" : "preguntas"}`}
      vacio="Sin elegir"
      accion={(
        <SelectorDePregunta
          boton="Añadir"
          ariaLabel="Añadir pregunta"
          valor={undefined}
          opciones={opcionesDePreguntas(ofrecidas.variables, capas.rotulos, ofrecidas.causa)}
          disabled={lleno || !ofrecidas.variables.length}
          vacio="No quedan preguntas con las mismas opciones"
          alElegir={(nombre) => {
            const v = fuente.get(nombre);
            if (!v) return;
            parcharBloque(bloque.id, bloqueConPreguntaSumada(bloque, v, fuente));
          }}
        />
      )}
    >
      <ul className="tablero-insp-items" data-qa-geometry-group="tablero/inspector/items" data-qa-geometry-contract="intrinsic" aria-label="Preguntas del bloque">
        {vars.map((nombre) => {
          const rotulo = nombreDePregunta(bloque, nombre, contexto.rotulos, deFuente(fuente));
          return (
            <li key={nombre} className="tablero-insp-item" data-qa-geometry-member>
              <span className="tablero-insp-item-texto" title={fuente.get(nombre)?.etiqueta}>{rotulo}</span>
              <PulsoButton variant="icon" size="sm" intent="remove" aria-label={`Quitar ${rotulo}`} ayuda="Quitar pregunta" disabled={vars.length <= minimo} onClick={() => quitar(nombre)}>
                <Trash2 size={14} aria-hidden="true" />
              </PulsoButton>
            </li>
          );
        })}
      </ul>
      <p className="tablero-insp-nota">
        {topeDelResumen && (lleno || vars.length <= minimo)
          ? topeDelResumen.causa
          : lleno ? `Un bloque admite hasta ${TOPE_DE_PREGUNTAS} preguntas.` : candidatas.length ? "Solo se suman preguntas con las mismas opciones." : "No quedan preguntas con las mismas opciones."}
      </p>
      {DE_COMPARACION.has(bloque.tipo) && resumenDe(bloque) !== "lineas_nivel" ? <OpcionDeLaCifra bloque={bloque} fuente={fuente} tablero={tablero} carga={carga} contexto={contexto} /> : null}
    </Casilla>
  );
}

function CifrasDeLaFila({ bloque, tablero, fuente, carga, contexto }: GrupoDatosProps) {
  const capas = useCapasVigentes(tablero);
  const items = bloque.consulta?.items ?? [];
  const lleno = items.length >= TOPE_DE_CIFRAS;
  const r = carga.estado === "listo" ? carga.resultado : null;
  const candidatas = [...fuente.values()].filter((v) => !capas.excluidas.includes(v.variable));
  const escribir = (siguientes: ItemDeCifra[], aspecto = bloque.aspecto) => {
    const consulta = bloque.consulta ?? { medida: "conteo" as const, variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: comparaDePartida(bloque.tipo), base_datos: null };
    parcharBloque(bloque.id, { consulta: { ...consulta, medida: "conteo", variables: [], items: siguientes }, aspecto });
  };
  return (
    <Casilla
      icono={Hash}
      nombre="Cifras"
      valor={`${items.length} de ${TOPE_DE_CIFRAS}`}
      vacio="Sin cifras"
      accion={(
        <SelectorDePregunta
          boton="Añadir"
          ariaLabel="Añadir cifra"
          valor={undefined}
          disabled={lleno}
          opciones={[OPCION_CASOS, ...opcionesDePreguntas(candidatas, capas.rotulos)]}
          alElegir={(nombre) => {
            const v = nombre === CASOS ? null : (fuente.get(nombre) ?? null);
            escribir([...items, itemNuevo(items, v)], v ? enunciadosCon(bloque, v) : bloque.aspecto);
          }}
        />
      )}
    >
      <ul className="tablero-insp-items" data-qa-geometry-group="tablero/inspector/items" data-qa-geometry-contract="intrinsic" aria-label="Cifras del bloque">
        {items.map((it) => {
          const v = it.variables[0] ? fuente.get(it.variables[0]) : undefined;
          const parte = r?.partes.find((p) => p.clave === it.id)?.resultado ?? null;
          const rotulo = rotuloDeItem(bloque, it, parte, contexto.rotulos, deFuente(fuente));
          return (
            <li key={it.id} className="tablero-insp-item" data-qa-geometry-member>
              <span className="tablero-insp-item-texto" title={v?.etiqueta}>{rotulo}</span>
              <PulsoButton variant="icon" size="sm" intent="remove" aria-label={`Quitar ${rotulo}`} ayuda="Quitar cifra" onClick={() => escribir(items.filter((x) => x.id !== it.id))}>
                <Trash2 size={14} aria-hidden="true" />
              </PulsoButton>
              {v && v.opciones.length && (it.medida === "frecuencia" || it.medida === "multiple" || it.medida === "promedio") ? (
                <span className="tablero-insp-item-sub">
                  <PulsoSelect
                    size="sm"
                    ariaLabel={`Cifra de ${rotulo}`}
                    value={it.medida === "promedio" ? PROMEDIO : (it.codigo ?? undefined)}
                    placeholder="Elegir una opción"
                    options={[
                      // Una múltiple no suma agrupaciones (contrato E3, D4) ni tiene promedio.
                      ...(v.tipo === "multiple" ? [] : (capas.agrupaciones[v.variable] ?? []).map((g) => ({ value: g.id, label: g.etiqueta }))),
                      ...v.opciones.map((o) => ({ value: o.codigo, label: o.etiqueta || o.codigo })),
                      ...(admitePromedio(v) ? [{ value: PROMEDIO, label: "Promedio" }] : []),
                    ]}
                    onValueChange={(valor) =>
                      escribir(
                        items.map((x) =>
                          x.id !== it.id
                            ? x
                            : valor === PROMEDIO
                              ? { ...x, medida: "promedio", codigo: null }
                              : { ...x, medida: v.tipo === "multiple" ? "multiple" : "frecuencia", codigo: valor },
                        ),
                      )
                    }
                  />
                </span>
              ) : null}
              <CifraDeNumericaEnItem item={it} rotulo={rotulo} alCambiar={(sig) => escribir(items.map((x) => (x.id === it.id ? sig : x)))} />
            </li>
          );
        })}
      </ul>
      {lleno ? <p className="tablero-insp-nota">{`Una fila admite hasta ${TOPE_DE_CIFRAS} cifras.`}</p> : null}
    </Casilla>
  );
}

/**
 * Qué muestra la cifra destacada: una opción, una agrupación del documento
 * (por su id, la suma la hace R) o el promedio de la escala (E3).
 */
/** Bloques que comparan una misma cifra entre preguntas o categorías: la cifra hay que elegirla. */
export const DE_COMPARACION = new Set(["radar", "mapa_calor", "lineas", "dispersion", "mapa_resultado"]);

/**
 * La opción de una cifra o un hallazgo es fija (revisión metodológica del 2026-11-24, M8): "La opción con más casos"
 * se resuelve una vez, contra el total sin filtro, y se guarda su código. Un bloque que llega sin código (creado ahora
 * o guardado antes) se fija en cuanto el inspector tiene sus cifras sin filtro.
 */
function useFijarLaOpcion(bloque: Bloque, carga: CargaDeBloque, contexto: ContextoDeBloque, aplica: boolean): string | null {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const paraFijar = aplica ? opcionParaFijar(bloque, r, contexto) : null;
  const id = bloque.id;
  const aspecto = bloque.aspecto;
  useEffect(() => {
    if (paraFijar !== null) parcharBloque(id, { aspecto: conAspecto(aspecto, "codigo", paraFijar) });
  }, [paraFijar, id, aspecto]);
  return paraFijar;
}

function OpcionDeLaCifra({ bloque, fuente, tablero, carga, contexto }: GrupoDatosProps) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  const v = c?.variables[0] ? fuente.get(c.variables[0]) : undefined;
  const comparacion = DE_COMPARACION.has(bloque.tipo);
  const deUnaCifra = (bloque.tipo === "cifra" || bloque.tipo === "hallazgo") && !!c && (c.medida === "frecuencia" || c.medida === "multiple");
  const paraFijar = useFijarLaOpcion(bloque, carga, contexto, deUnaCifra);
  if (!c || !v || !v.opciones.length || c.medida === "media" || c.medida === "conteo") return null;
  const grupos = capas.agrupaciones[v.variable] ?? [];
  // En un bloque de varias preguntas, el promedio solo si todas lo admiten.
  const conPromedio = c.variables.every((x) => {
    const f = fuente.get(x);
    return !!f && admitePromedio(f);
  });
  // La brecha compara porcentajes (frecuencia, múltiple o cruce): su indicador no es un promedio.
  const brecha = resumenDe(bloque) === "brecha";
  const actual = c.medida === "promedio" ? PROMEDIO : typeof bloque.aspecto.codigo === "string" ? bloque.aspecto.codigo : comparacion ? undefined : LA_MAYOR;
  const elegir = (valor: string) => {
    if (valor === PROMEDIO) return parcharBloque(bloque.id, { consulta: { ...c, medida: "promedio" }, aspecto: conAspecto(bloque.aspecto, "codigo", null) });
    const consulta = c.medida === "promedio" ? { ...c, medida: medidaPara(bloque.tipo, v.tipo) } : c;
    // "La opción con más casos" guarda la opción concreta; si todavía no llegan las cifras sin filtro, queda por fijar.
    const codigo = valor === LA_MAYOR ? paraFijar : valor;
    return parcharBloque(bloque.id, { consulta, aspecto: conAspecto(bloque.aspecto, "codigo", codigo) });
  };
  return (
    <PulsoField
      label={brecha ? "Indicador" : bloque.tipo === "mapa_resultado" ? "Opción que colorea el mapa" : comparacion ? "Cifra que se compara" : "Cifra"}
      hint={
        actual === PROMEDIO
          ? "Promedio de los códigos numéricos de la escala."
          : actual === LA_MAYOR
            ? "Falta fijar la opción: se guarda la más frecuente del total sin filtro."
            : actual === undefined
              ? undefined
              : "El porcentaje de esta opción o agrupación."
      }
    >
      <PulsoSelect
        size="sm"
        value={actual}
        placeholder="Elegir una opción"
        options={[
          ...(comparacion ? [] : [{ value: LA_MAYOR, label: "La opción con más casos" }]),
          ...grupos.map((g) => ({ value: g.id, label: g.etiqueta })),
          ...v.opciones.map((o) => ({ value: o.codigo, label: o.etiqueta || o.codigo })),
          ...(conPromedio && !brecha ? [{ value: PROMEDIO, label: "Promedio" }] : []),
        ]}
        onValueChange={elegir}
      />
    </PulsoField>
  );
}

export function GrupoDatos(props: GrupoDatosProps) {
  const capas = useCapasVigentes(props.tablero);
  const { bloque, tablero, fuente, contexto } = props;
  const perfil = perfilDelBloque(bloque, fuente, capas.territorio);
  const c = CATALOGO[bloque.tipo];
  const vars = bloque.consulta?.variables ?? [];
  if (!c.conConsulta) return <DatosSinCifras bloque={bloque} tablero={tablero} fuente={fuente} />;
  const candidatas = preguntasQueSeSuman(vars.length ? (fuente.get(vars[0]) ?? null) : null, [...fuente.values()], vars, capas.excluidas).filter(
    (v) => !!vars.length && v.tipo === fuente.get(vars[0])?.tipo,
  );
  const deVarias = esDeVarias(bloque);
  // La página del bloque: su base es la que hereda el gráfico (contrato E3, sección 15).
  const pagina = tablero.paginas.find((p) => p.bloques.some((b) => b.id === bloque.id)) ?? null;
  return (
    <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/datos" data-qa-geometry-contract="intrinsic">
      <div className="tablero-roles" role="group" aria-label="Roles del gráfico" data-qa-geometry-group="tablero/inspector/roles" data-qa-geometry-contract="intrinsic">
        {bloque.tipo === "mapa_cobertura" ? (
          <Casilla icono={MessageCircleQuestion} nombre="Pregunta" vacio="" causa="Cuenta los casos por área del territorio." />
        ) : bloque.consulta?.cobertura ? (
          <Casilla icono={MessageCircleQuestion} nombre="Pregunta" vacio="" causa="Cuenta los casos de cada base del estudio." />
        ) : bloque.tipo === "fila_cifras" ? (
          <CifrasDeLaFila {...props} />
        ) : deVarias ? (
          <PreguntasVarias {...props} />
        ) : (
          <PreguntaUnica {...props} />
        )}
        <Estantes bloque={bloque} tablero={tablero} fuente={fuente} contexto={contexto} />
        <DatosDelResumen bloque={bloque} tablero={tablero} fuente={fuente} />
        <TramosDelHistograma bloque={bloque} />
        <LineaPorNivel bloque={bloque} tablero={tablero} fuente={fuente} filtroDePagina={contexto.filtroDePagina ?? null} resultado={props.carga.estado === "listo" ? props.carga.resultado : null} />
        {pagina ? <CasillaDeBase bloque={bloque} tablero={tablero} pagina={pagina} /> : null}
      </div>
      <TipoDeGrafico
        bloque={bloque}
        perfil={perfil}
        alElegir={(t, v) => cambiarTipoDelBloque(bloque, t, perfil?.tipo ?? null, enunciadosDe(fuente, vars), v ?? null)}
        completar={{
          candidatas,
          rotulo: (v) => rotuloEnBiblioteca(v, capas.rotulos),
          yaTiene: vars.length,
          tope: TOPE_DE_PREGUNTAS,
          alCompletar: (t, sumar) => completarTipo(bloque, t, perfil?.tipo ?? null, sumar, enunciadosDe(fuente, [...vars, ...sumar]), TOPE_DE_PREGUNTAS),
        }}
        resumenes={{
          variables: [...fuente.values()].filter((v) => !capas.excluidas.includes(v.variable)),
          filtroDePagina: contexto.filtroDePagina ?? null,
          alAplicar: (eleccion) => reemplazarBloque(bloque, bloqueConResumen(bloque, eleccion)),
        }}
      />
      <BateriaDelResumen bloque={bloque} tablero={tablero} fuente={fuente} />
      <BateriaPorBase bloque={bloque} tablero={tablero} />
      {ES_MAPA.has(bloque.tipo) ? <MedidaDelMapa bloque={bloque} tablero={tablero} /> : null}
    </div>
  );
}
