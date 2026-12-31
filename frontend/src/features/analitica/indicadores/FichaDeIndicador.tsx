// La ficha de un indicador (prototipo, `ficha`, `datosBase` y `pesosHtml`): el
// valor grande con su lectura, la definición redactada, los datos de la base,
// el peso de cada pregunta en un índice, la desagregación por una pregunta y
// quién lo usa. "Editar" abre el constructor (F2.2); al pie, Duplicar y Borrar.

import { useId, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";

import type { CeldaDeIndicador, Indicador, ResumenDeIndicador } from "../../../api/indicadores";
import { BotonCerrar } from "../../../components/BotonCerrar";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { Skeleton } from "../../../components/Skeleton";
import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { AccionesDeLaFicha } from "./BorrarIndicador";
import { DistribucionDeNiveles, LecturaDeCifra, ValorDeCifra } from "./CifraDelIndicador";
import { DesagregacionDeIndicador } from "./DesagregacionDeIndicador";
import {
  NOMBRE_DE_TIPO,
  cambioFrenteAlAnterior,
  decimalesDe,
  cifraConUnidad,
  conteo,
  definicionDe,
  formatoNumero,
  coberturaEnBreve,
  geometriaDeBarra,
  pesosDePreguntas,
  referenciaConUnidad,
  type EtiquetasDeBase,
  type UsoQueCuenta,
} from "./modeloDeIndicadores";
import type { CifraLeida } from "./store";
import type { CorteDisponible } from "./useEtiquetasDeLaBase";

function conMayuscula(texto: string): string {
  return texto ? texto.charAt(0).toLocaleUpperCase("es-PE") + texto.slice(1) : texto;
}

function Dato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="ind-dato" role="listitem">
      <span>{rotulo}</span>
      <b>{children}</b>
    </div>
  );
}

/** Cuántos casos tiene la base de la celda: con valor más los que quedan fuera, por cualquier causa. */
function casosDeLaBase(celda: CeldaDeIndicador): number | null {
  if (celda.n === null) return null;
  const e = celda.excluidos;
  return celda.n + e.sinDato + e.cobertura + e.denominadorCero + e.pesoCero + e.fueraDeBase;
}

export function DatosDeLaBase({ ind, resumen }: { ind: Indicador; resumen: ResumenDeIndicador }) {
  const t = resumen.total;
  const total = casosDeLaBase(t);
  const lectura = ind.lectura;
  const partes = ind.tipo === "compuesto" ? ind.componentes.length || (ind.caso?.componentes.length ?? 0) : ind.caso?.preguntas.length || ind.caso?.fuentes.length || 0;
  const sinMargen = resumen.pie.find((p) => p.startsWith("Sin margen de error: "))?.replace(/^Sin margen de error: /, "No se publica: ");
  const conCobertura = (ind.tipo === "puntaje" || ind.tipo === "suma" || ind.tipo === "compuesto") && partes > 0;
  return (
    // C1: filas independientes; su alto lo da el texto (una o dos líneas).
    <div className="ind-datos" role="list" aria-label="Datos de la base" data-qa-geometry-group="analitica/indicadores-datos" data-qa-geometry-contract="intrinsic">
      {ind.tipo === "porcentaje" && t.numerador !== null && t.n !== null ? (
        <Dato rotulo="Cumplen">{formatoNumero(t.numerador, 0)} de {conteo(t.n, "caso", "casos")}</Dato>
      ) : null}
      {ind.tipo === "neto" && t.numeradorNeto ? (
        <>
          <Dato rotulo="Suman">{conteo(t.numeradorNeto.positivo, "caso", "casos")}</Dato>
          <Dato rotulo="Restan">{conteo(t.numeradorNeto.negativo, "caso", "casos")}</Dato>
        </>
      ) : null}
      <Dato rotulo="Casos con valor">
        {t.n === null ? "Menos de 5" : total !== null ? `${formatoNumero(t.n, 0)} de ${formatoNumero(total, 0)}` : formatoNumero(t.n, 0)}
      </Dato>
      <Dato rotulo="Sin dato">{conteo(t.excluidos.sinDato, "caso", "casos")}</Dato>
      {t.excluidos.fueraDeBase > 0 ? (
        <Dato rotulo="Fuera de la base">{conteo(t.excluidos.fueraDeBase, "caso", "casos")}</Dato>
      ) : null}
      {conCobertura ? (
        <Dato rotulo="Cobertura mínima">
          {conMayuscula(coberturaEnBreve(ind.cobertura, partes, ind.tipo === "compuesto" ? "componentes" : "preguntas"))}
          {ind.coberturaHeredada ? ", como en el cálculo anterior" : ""}
        </Dato>
      ) : null}
      {conCobertura && t.excluidos.cobertura > 0 ? (
        <Dato rotulo="Fuera por cobertura">{conteo(t.excluidos.cobertura, "caso", "casos")}</Dato>
      ) : null}
      {t.excluidos.denominadorCero > 0 ? <Dato rotulo="Denominador cero">{conteo(t.excluidos.denominadorCero, "caso", "casos")}</Dato> : null}
      <Dato rotulo="Ponderación">{resumen.ponderado ? "Con el peso del estudio" : "Sin peso: el estudio no tiene ponderación"}</Dato>
      {t.desviacion !== null ? (
        <Dato rotulo="Desviación estándar">
          <span title={resumen.pie.find((p) => p.startsWith("Desviación")) ?? undefined}>{ind.tipo === "porcentaje" || ind.tipo === "neto" ? formatoNumero(t.desviacion, decimalesDe(ind, resumen)) : cifraConUnidad(ind, t.desviacion, resumen)}</span>
        </Dato>
      ) : null}
      {t.margen !== null ? (
        <Dato rotulo="Margen de error (95 %)">
          <span title={resumen.pie.find((p) => p.startsWith("Margen")) ?? undefined}>
            {"± "}{ind.tipo === "porcentaje" || ind.tipo === "neto"
              // El margen de un porcentaje va en pp, como en Cálculo de muestra y Hojas de ruta; el neto ya se mide en puntos.
              ? `${formatoNumero(t.margen, decimalesDe(ind, resumen))} ${ind.tipo === "porcentaje" ? "pp" : "puntos"}`
              : cifraConUnidad(ind, t.margen, resumen)}
            {t.nEfectivo !== null && resumen.ponderado ? ` (n efectivo ${formatoNumero(t.nEfectivo, 0)})` : ""}
          </span>
        </Dato>
      ) : null}
      {t.margen === null && sinMargen ? <Dato rotulo="Margen de error (95 %)">{sinMargen}</Dato> : null}
      {resumen.consistencia ? (
        <Dato rotulo="Consistencia interna">
          {resumen.consistencia.alfa !== null
            ? `Alfa de Cronbach ${formatoNumero(resumen.consistencia.alfa, 2)} (${conteo(resumen.consistencia.casos, "caso", "casos")} con las ${resumen.consistencia.preguntas} preguntas)`
            : resumen.consistencia.motivo ?? "Sin cálculo"}
        </Dato>
      ) : null}
      {lectura?.tipo === "semaforo" && lectura.modo === "bandas" ? (
        <Dato rotulo="Semáforo">Bajo hasta {formatoNumero(lectura.cortes[0], 0)}, Alto desde {formatoNumero(lectura.cortes[1], 0)}</Dato>
      ) : null}
      {lectura?.tipo === "semaforo" && lectura.modo === "degradado" ? (
        <Dato rotulo="Semáforo">De {referenciaConUnidad(ind, lectura.min, resumen)} a {referenciaConUnidad(ind, lectura.max, resumen)}</Dato>
      ) : null}
      {lectura?.tipo === "meta" ? (
        <>
          <Dato rotulo="Meta">{referenciaConUnidad(ind, lectura.meta, resumen)}</Dato>
          <Dato rotulo="Línea de base">{referenciaConUnidad(ind, lectura.linea_base, resumen)}</Dato>
        </>
      ) : null}
    </div>
  );
}

export function PesosDeLasPreguntas({ ind, porId, etiquetas }: { ind: Indicador; porId: ReadonlyMap<string, Indicador>; etiquetas: EtiquetasDeBase }) {
  const id = useId();
  const pesos = pesosDePreguntas(ind, porId, etiquetas);
  if (!pesos.length) return null;
  const mayor = pesos[0].peso;
  return (
    <section className="ind-ficha-seccion" aria-labelledby={`${id}-rotulo`}>
      <h3 id={`${id}-rotulo`} className="ind-ficha-rotulo">Peso de cada pregunta</h3>
      <div className="ind-pesos" role="list" data-qa-geometry-group="analitica/indicadores-pesos" data-qa-geometry-contract="intrinsic">
        {pesos.map((p) => {
          const geo = geometriaDeBarra(p.peso * 100, { lo: 0, hi: mayor * 100 });
          return (
            <div key={p.clave} className="ind-peso" role="listitem">
              <span className="ind-peso-nombre" title={p.etiqueta}>{p.etiqueta}</span>
              <span className="ind-pista" aria-hidden="true">
                <i style={{ "--ind-izquierda": "0%", "--ind-ancho": `${geo.ancho}%` } as CSSProperties} />
              </span>
              <b>{formatoNumero(p.peso * 100, 1)} %</b>
            </div>
          );
        })}
      </div>
      <p className="ind-nota">
        Con todas las preguntas respondidas. Cada componente pesa lo mismo dentro de su nivel salvo que tenga otro peso,
        así que una pregunta pesa menos cuantas más la acompañan.
      </p>
    </section>
  );
}

export function FichaDeIndicador({
  base,
  ind,
  dimension,
  porId,
  leida,
  usos,
  avisos,
  etiquetas,
  cortes,
  corte,
  onCorte,
  onCerrar,
  acciones,
}: {
  base: string;
  ind: Indicador;
  /** Nombre de la dimensión del indicador, si tiene. */
  dimension: string | null;
  porId: ReadonlyMap<string, Indicador>;
  leida: CifraLeida | undefined;
  /** Los usos ya redactados, con su destino si se ven en otro lugar; `null` mientras no se leen. */
  usos: UsoQueCuenta[] | null;
  avisos: string[];
  etiquetas: EtiquetasDeBase;
  cortes: readonly CorteDisponible[];
  corte: string | null;
  onCorte: (variable: string) => void;
  onCerrar: () => void;
  /** Editar, Duplicar y Borrar; sin ellas la ficha es solo de lectura. */
  acciones?: {
    onEditar: () => void;
    onDuplicar: () => void;
    bloqueos: readonly string[];
    confirmando: boolean;
    ocupado: boolean;
    onPedirBorrar: () => void;
    onBorrar: () => void;
    onCancelarBorrar: () => void;
  };
}) {
  const id = useId();
  const resumen = leida?.fase === "lista" ? leida.resumen : null;
  const anterior = cambioFrenteAlAnterior(ind, resumen);
  return (
    <PanelDeMesa
      zona="indicadores-ficha"
      entra="lado"
      etiquetaCuerpo={`Ficha de ${ind.nombre}`}
      titulo={(
        <span className="ind-ficha-titulo">
          <small>{NOMBRE_DE_TIPO[ind.tipo]}{dimension ? `, en ${dimension}` : ""}</small>
          <span>{ind.nombre}</span>
        </span>
      )}
      acciones={(
        <>
          {acciones ? <PulsoButton variant="primary" size="sm" onClick={acciones.onEditar}>Editar</PulsoButton> : null}
          <BotonCerrar aria-label="Cerrar ficha del indicador" onClick={onCerrar} />
        </>
      )}
    >
      {/* C1: las secciones de la ficha son independientes y miden lo suyo. */}
      <div className="ind-ficha" data-qa-geometry-group="analitica/indicadores-ficha" data-qa-geometry-contract="intrinsic">
        {!resumen ? (
          leida?.fase === "error" ? (
            <Alert kind="error">No se pudo calcular la cifra: {leida.mensaje}</Alert>
          ) : (
            <div aria-busy="true">
              <Skeleton forma="kpi" />
            </div>
          )
        ) : ind.tipo === "clasificacion" ? (
          <div className="ind-ficha-valor ind-ficha-valor--niveles">
            <DistribucionDeNiveles ind={ind} celda={resumen.total} grande />
            {resumen.total.estado === "ok" && resumen.total.distribucion ? (
              <div className="ind-leyenda">
                {resumen.total.distribucion.map((d, k) => (
                  <span key={d.codigo}>
                    <i data-tramo={Math.min(k, 4)} aria-hidden="true" />
                    {ind.niveles.find((n) => n.codigo === d.codigo)?.etiqueta || d.codigo} {d.valor === null ? "-" : `${formatoNumero(d.valor, 0)} %`}
                  </span>
                ))}
              </div>
            ) : (
              <span className="ind-valor ind-valor--insuf">{resumen.total.estado === "insuf" ? "Base insuficiente" : "-"}</span>
            )}
          </div>
        ) : (
          <div className="ind-ficha-valor">
            <ValorDeCifra ind={ind} celda={resumen.total} resumen={resumen} grande />
            <LecturaDeCifra ind={ind} celda={resumen.total} resumen={resumen} />
          </div>
        )}

        {anterior !== null && resumen ? (
          <Alert kind="info">
            {resumen.ponderado ? "Ahora usa el peso del estudio" : "La cifra cambió con el cálculo nuevo"}: antes daba{" "}
            {cifraConUnidad(ind, anterior, resumen)}{resumen.ponderado ? " sin peso" : ""}.
          </Alert>
        ) : null}

        <p className="ind-definicion">{definicionDe(ind, porId, etiquetas)}</p>

        {resumen ? <DatosDeLaBase ind={ind} resumen={resumen} /> : null}

        {avisos.length ? (
          <Alert kind="warn">{avisos.join(" ")}</Alert>
        ) : null}

        <PesosDeLasPreguntas ind={ind} porId={porId} etiquetas={etiquetas} />

        <DesagregacionDeIndicador base={base} ind={ind} cortes={cortes} corte={corte} onCorte={onCorte} etiquetas={etiquetas} />

        <section className="ind-ficha-seccion" aria-labelledby={`${id}-usos`}>
          <h3 id={`${id}-usos`} className="ind-ficha-rotulo">Uso</h3>
          {usos === null ? (
            <Skeleton ancho="60%" />
          ) : usos.length ? (
            <ul className="ind-usos">
              {usos.map((u, k) => (
                <li key={`${u.texto}-${k}`}>
                  {u.destino ? <Link to={u.destino} className="ind-uso-enlace">{u.texto}</Link> : u.texto}
                </li>
              ))}
            </ul>
          ) : (
            <p className="ind-tenue">Todavía no se usa en láminas ni en el tablero.</p>
          )}
        </section>

        {acciones ? (
          <AccionesDeLaFicha
            usos={usos ? usos.map((u) => u.texto) : null}
            bloqueos={acciones.bloqueos}
            confirmando={acciones.confirmando}
            ocupado={acciones.ocupado}
            onDuplicar={acciones.onDuplicar}
            onPedirBorrar={acciones.onPedirBorrar}
            onBorrar={acciones.onBorrar}
            onCancelar={acciones.onCancelarBorrar}
          />
        ) : null}
      </div>
    </PanelDeMesa>
  );
}
