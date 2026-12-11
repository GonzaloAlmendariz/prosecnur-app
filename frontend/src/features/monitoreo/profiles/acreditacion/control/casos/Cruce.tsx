import { useMemo } from "react";
import { GitMerge } from "lucide-react";
import type { MonitoreoInternalQueries } from "../../../../../../api/client";
import { fmt } from "../../formato";
import { useTamano } from "../../avance/graficosDeAvance";
import { COLUMNAS, conteoPor, dibujarFlujo, esSinRespuesta, flujoDeRespuestas, rotulosSinChoque, type EnlaceDeFlujo } from "./flujoDeCruce";
import "../../avance/avance.css";
import "./cruce.css";
import { enlacesDeRespuestas, esRespuestaRecibida } from "./respuestasModelo";
import { internalCaseResponseStateValue } from "../../../../internalQueries";
import { CabeceraDeTarjeta } from "../../navegacion/rotuloDePestana";
import { PestanaSinContenido, VacioDeBloque } from "../../piezas/AvisoDeTarjeta";

/** Rótulos que el motor publica con su nombre interno de etapa. */
// «Llave usada» es lo que pone el motor cuando la respuesta cruzó por la llave
// configurada del estudio; como fila de «Llave usada» repetía el título.
const ROTULO_DE_LLAVE: Record<string, string> = {
  "Llave en base": "Código del padrón, sin respuesta",
  "Llave usada": "Código personal configurado",
};

/** "1 persona", "2 personas". */
function cuantas(n: number, unidad: string) {
  return `${fmt(n)} ${n === 1 ? unidad.replace(/s$/, "") : unidad}`;
}

function Lista({ titulo, filas, unidad }: { titulo: string; filas: Array<{ rotulo: string; casos: number }>; unidad: string }) {
  const maximo = Math.max(1, ...filas.map((fila) => fila.casos));
  const total = filas.reduce((suma, fila) => suma + fila.casos, 0);
  return (
    <section className="acr-av-panel acr-cr-lista-tarjeta" aria-label={titulo}>
      <header className="acr-av-panel-cabecera">
        <h3>{titulo}{filas.length ? <span className="acr-av-tenue">{cuantas(total, unidad)}</span> : null}</h3>
      </header>
      {filas.length ? (
        <div className="acr-cr-lista">
        <ul>
          {filas.map((fila) => (
            <li key={fila.rotulo}>
              <span>{fila.rotulo}</span>
              <span className="acr-av-pista"><i style={{ width: `${(fila.casos / maximo) * 100}%` }} /></span>
              <b className="acr-av-num">{fmt(fila.casos)}</b>
            </li>
          ))}
        </ul>
        </div>
      ) : <VacioDeBloque icono={<GitMerge size={15} />} titulo="El corte no trae esta lectura." descripcion="Se publica con el cruce del padrón al actualizar." />}
    </section>
  );
}

/**
 * Una lectura con una sola categoría es un dato, no un desglose (K1, 30/10:
 * tres tarjetas con una barra al 100 % cada una). Esas van juntas en una ficha
 * «Cómo se cruzó»; sólo las que reparten casos llevan su tarjeta con barras.
 */
// Las lecturas de la derecha van persona por persona (`case_rollup`): el diagrama cuenta respuestas, y una persona
// con dos respuestas suma una vez aquí y dos allá. La unidad lo dice.
function LecturasDelCruce({ lecturas, unidad }: { lecturas: ReadonlyArray<{ titulo: string; filas: Array<{ rotulo: string; casos: number }> }>; unidad: string }) {
  const unicas = lecturas.filter((lectura) => lectura.filas.length === 1);
  const resto = lecturas.filter((lectura) => lectura.filas.length !== 1);
  return (
    <>
      {unicas.length ? (
        <section className="acr-av-panel acr-cr-lista-tarjeta" aria-label="Cómo se cruzó">
          <header className="acr-av-panel-cabecera"><h3>Cómo se cruzó</h3></header>
          <dl className="acr-cr-datos">
            {unicas.map((lectura) => (
              <div key={lectura.titulo}>
                <dt>{lectura.titulo}</dt>
                <dd><span>{lectura.filas[0].rotulo}</span><b className="acr-av-num">{cuantas(lectura.filas[0].casos, unidad)}</b></dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {resto.map((lectura) => <Lista key={lectura.titulo} titulo={lectura.titulo} filas={lectura.filas} unidad={unidad} />)}
    </>
  );
}

function Diagrama({ enlaces }: { enlaces: readonly EnlaceDeFlujo[] }) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const arriba = 26;
  const anchoRotulo = 190;
  const dibujo = useMemo(
    () => dibujarFlujo(enlaces, Math.max(0, ancho - anchoRotulo), Math.max(0, alto - arriba)),
    [enlaces, ancho, alto],
  );
  const paso = COLUMNAS.length > 1 ? (Math.max(0, ancho - anchoRotulo) - 12) / (COLUMNAS.length - 1) : 0;
  const rotulos = useMemo(() => rotulosSinChoque(dibujo.nodos, Math.max(0, alto - arriba - 4)), [dibujo.nodos, alto]);
  return (
    <div ref={ref} className="acr-cr-diagrama" role="img" aria-label={dibujo.nodos.map((nodo) => `${nodo.nombre}: ${fmt(nodo.valor)}`).join("; ")}>
      {ancho > 0 && alto > 0 ? (
        <svg width={ancho} height={alto} aria-hidden="true">
          {COLUMNAS.map((columna, indice) => (
            <text key={columna.id} className="acr-av-eje-titulo" x={indice * paso} y={12}>{columna.rotulo}</text>
          ))}
          <g transform={`translate(0, ${arriba})`}>
            {dibujo.cintas.map((cinta) => (
              <path key={cinta.clave} className={`acr-cr-cinta is-${cinta.tono}`} d={cinta.d}>
                <title>{`${cinta.origen} a ${cinta.destino}: ${fmt(cinta.valor)}`}</title>
              </path>
            ))}
            {dibujo.nodos.map((nodo) => (
              <g key={nodo.nombre}>
                <rect className={`acr-cr-nodo is-${nodo.tono}`} x={nodo.x} y={nodo.y} width={12} height={nodo.alto} rx={2} />
                <text className="acr-cr-rotulo" x={nodo.x + 18} y={rotulos.get(nodo.nombre) ?? nodo.y + Math.min(nodo.alto / 2, 16) + 4}>
                  <tspan className="is-nombre">{nodo.nombre}</tspan>
                  <tspan className="is-cifra" dx={6}>{fmt(nodo.valor)}</tspan>
                </text>
              </g>
            ))}
          </g>
        </svg>
      ) : null}
    </div>
  );
}

/**
 * Control › Cruce (ficha Ctl6): cómo se volvió avance cada respuesta. El
 * diagrama recorre origen, canal, plataforma y resultado con los registros del
 * corte; a la derecha, la llave usada, cómo cruzó con el padrón y la estrategia
 * de cada canal, persona por persona (`case_rollup`).
 */
export function Cruce({ consultas }: { consultas: MonitoreoInternalQueries }) {
  // Sólo las respuestas: el padrón que aún no respondió se dice aparte (ver flujoDeRespuestas).
  // Con los casos del corte, el diagrama cuenta las mismas respuestas que el embudo de Avance y Control › Respuestas;
  // el flujo del motor queda para cortes viejos que no traen los casos.
  const { enlaces, sinRespuesta } = useMemo(() => {
    const casos = consultas.cases ?? [];
    if (casos.some(esRespuestaRecibida)) {
      return { enlaces: enlacesDeRespuestas(casos), sinRespuesta: casos.filter((caso) => esSinRespuesta(caso)).length };
    }
    return flujoDeRespuestas(consultas.flow?.links ?? []);
  }, [consultas.cases, consultas.flow?.links]);
  const personas = useMemo(
    () => (consultas.case_rollup?.length ? consultas.case_rollup : consultas.cases).filter((caso) => !esSinRespuesta(caso)),
    [consultas.case_rollup, consultas.cases],
  );
  const registros = useMemo(() => dibujarFlujo(enlaces, 1, 1).registros, [enlaces]);
  const fuera = useMemo(
    () => enlaces.filter((enlace) => enlace.source === "Fuera de base").reduce((suma, enlace) => suma + enlace.value, 0),
    [enlaces],
  );
  const llave = useMemo(() => conteoPor(personas, (caso) => {
    const rotulo = String(caso.primary_identity_label ?? "");
    return ROTULO_DE_LLAVE[rotulo] ?? rotulo;
  }), [personas]);
  // Un rechazo trae su código y "cruza" con el padrón, pero no suma al avance: va en su propia fila para que
  // "Cruzó por código personal" cuente lo mismo que Por resolver (M3 del mapa de Monitoreo).
  const cruce = useMemo(() => conteoPor(personas.filter((caso) => String(caso.base_result ?? "").toLowerCase().startsWith("cruz")), (caso) => {
    if (internalCaseResponseStateValue(caso) === "refusal") return "Rechazó la encuesta, no suma";
    const valor = String(caso.base_result ?? "");
    return valor === "Cruzó" ? "Cruzó por código personal" : valor;
  }), [personas]);
  const estrategia = useMemo(() => conteoPor(personas, (caso) => String(caso.channel_key_strategy_label ?? "")), [personas]);

  if (!enlaces.length) {
    return (
      <PestanaSinContenido
        titulo="De la respuesta al avance"
        icono={<GitMerge size={18} />}
        motivo={sinRespuesta > 0 ? "Todavía no llega ninguna respuesta." : "El corte todavía no trae el cruce del padrón con las respuestas."}
        descripcion={sinRespuesta > 0 ? `${fmt(sinRespuesta)} personas del padrón esperan responder.` : "Se calcula al actualizar, con el padrón y las encuestas de cada público."}
      />
    );
  }
  return (
    <div className="acr-cr" data-qa-geometry-group="acreditacion-control-cruce" data-qa-geometry-contract="intrinsic">
      <section className="acr-av-panel acr-cr-principal" aria-label="De la respuesta al avance">
        <CabeceraDeTarjeta primera>
          <h3>
            De la respuesta al avance
            <span className="acr-av-tenue" title={`${fmt(registros - fuera)} del padrón y ${fmt(fuera)} fuera de él`}>
              {`${fmt(registros)} ${registros === 1 ? "respuesta" : "respuestas"}`}
            </span>
            {sinRespuesta > 0 ? <span className="acr-av-tenue">{`${fmt(sinRespuesta)} del padrón sin responder`}</span> : null}
          </h3>
        </CabeceraDeTarjeta>
        <div className="acr-cr-cuerpo" data-qa-geometry-capacity="owned">
          <Diagrama enlaces={enlaces} />
        </div>
      </section>
      <aside className="acr-cr-derecha acr-cr-pila" aria-label="Código personal y estrategia">
        <LecturasDelCruce unidad={consultas.case_rollup?.length ? "personas" : "respuestas"} lecturas={[
          { titulo: "Código personal usado", filas: llave },
          { titulo: "Cruce con el padrón", filas: cruce },
          { titulo: "Estrategia por canal", filas: estrategia },
        ]} />
      </aside>
    </div>
  );
}
