/**
 * Pregunta filtro y subpregunta (diseño de gráficos de resumen; prototipo `tmp/revamp-resumen/js/dibujos-prioritarios.js`,
 * `R.D.filtro`): la pregunta que abre el salto a la izquierda y la subpregunta a la derecha, unidas por un puente que
 * sale de la respuesta que la habilita y llega a la base de la subpregunta, escrita por el motor bajo su enunciado
 * (una línea por grupo si el bloque compara). En una celda angosta, la filtro va arriba (sin grupos, como una barra
 * partida) y la subpregunta abajo; con grupos, el rótulo de cada respuesta va a la izquierda de sus barras para que las
 * dos partes quepan sin desplazarse.
 *
 * Cada barra mide su porcentaje sobre una pista de 0 a 100 %. Las cifras son las que publica el motor
 * (`salto.ts`): no calcula ninguna. El dibujo es inerte para el lector de pantalla, que oye una tabla por pregunta.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga, unirNotas } from "../BloqueMarco";
import { casosDelGrupo, encabezadoDeGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { escrituraDeCelda } from "../comparado/escrituraDeCelda";
import { useMedidaDeLaCaja } from "../comparado/reparto/medida";
import { tonoSegmento } from "../Cruce";
import { EstadoVacio, GuionSinCifra } from "../estados";
import type { Segmento } from "../indicador";
import { nombreDePregunta } from "../partes";
import { TablaEquivalente } from "../Tabla";
import { armarSalto, notaFueraDelSalto, pieDelSalto, type ParteDelSalto, type SaltoParaDibujar } from "./salto";
import "./resumen.css";

/** Ancho desde el que las dos preguntas van lado a lado. */
const ANCHO_LADO_A_LADO = 600;

const indiceDeGrupo = (grupos: readonly Segmento[], codigo: string, j: number): number => {
  const i = grupos.findIndex((g) => g.codigo === codigo);
  return i >= 0 ? i : j;
};

const publicable = (c: Celda | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

function equivalente(p: ParteDelSalto, grupos: readonly Segmento[], r: Resultado, contexto: ContextoDeBloque): { columnas: string[]; filas: string[][] } {
  return {
    columnas: ["Respuesta", ...(grupos.length ? grupos.map(encabezadoDeGrupo) : ["Porcentaje"])],
    filas: p.opciones.map((o) => [o.etiqueta, ...o.celdas.map((c) => escrituraDeCelda(c, r, contexto.minimo, formatoPorcentaje).lector)]),
  };
}

export function FiltroYSubpregunta({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const d = r ? armarSalto(r) : null;
  const pie = d ? unirNotas([...pieDelSalto(d), notaFueraDelSalto(d)]) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={r?.avisos}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (!d) return <EstadoVacio titulo="Sin subpregunta" detalle="Estas cifras no traen la subpregunta: vuelve a publicar el tablero." />;
          const nombre = (p: ParteDelSalto) => nombreDePregunta(bloque, { clave: p.clave, etiqueta: crudo.partes.find((x) => x.clave === p.clave)?.etiqueta }, contexto.rotulos);
          return <DibujoDelSalto d={d} contexto={contexto} segmento={bloque.consulta?.cruce ?? null} nombre={nombre} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

type PropsDelDibujo = { d: SaltoParaDibujar; contexto: ContextoDeBloque; segmento: string | null; nombre: (p: ParteDelSalto) => string };

function DibujoDelSalto({ d, contexto, segmento, nombre }: PropsDelDibujo) {
  const caja = useRef<HTMLDivElement | null>(null);
  const desde = useRef<HTMLDivElement | null>(null);
  const hasta = useRef<HTMLDivElement | null>(null);
  const lienzo = useRef<HTMLSpanElement | null>(null);
  const { ancho } = useMedidaDeLaCaja(caja);
  const ladoALado = ancho === 0 || ancho >= ANCHO_LADO_A_LADO;
  const partida = !ladoALado && !d.grupos.length;
  const [puente, setPuente] = useState<{ y1: number; y2: number } | null>(null);
  // El puente une la respuesta que habilita con la base de la subpregunta: se mide por layout (`offsetTop`).
  useLayoutEffect(() => {
    const a = desde.current;
    const b = hasta.current;
    const svg = lienzo.current;
    if (!ladoALado || !a || !b || !svg) {
      setPuente(null);
      return;
    }
    // El lienzo empieza en la fila de las preguntas: sus coordenadas se cuentan desde su borde de arriba.
    const arriba = svg.offsetTop;
    const y1 = a.offsetTop + a.offsetHeight / 2 - arriba;
    const y2 = b.offsetTop + Math.min(b.offsetHeight / 2, 9) - arriba;
    setPuente((p) => (p && Math.abs(p.y1 - y1) < 0.5 && Math.abs(p.y2 - y2) < 0.5 ? p : { y1, y2 }));
  }, [ladoALado, ancho, d]);
  const tono = (codigo: string, j: number) => tonoSegmento(contexto, segmento, codigo, j);
  const ef = equivalente(d.filtro, d.grupos, d.filtro.resultado, contexto);
  const es = equivalente(d.sub, d.gruposDeLaSub, d.sub.resultado, contexto);
  return (
    <>
      <div
        ref={caja}
        className={`tb-salto${ladoALado ? " is-lado" : " is-apilado"}${d.grupos.length ? " is-grupos" : ""}`}
        style={{ "--tb-grupos": Math.max(1, d.grupos.length) } as CSSProperties}
        data-qa-geometry-group="resumen-salto"
        data-qa-geometry-contract="intrinsic"
        aria-hidden="true"
      >
        {d.grupos.length ? (
          <div className="tb-salto-leyenda">
            {d.grupos.map((g, j) => (
              <span key={g.codigo} className="tb-salto-ley" style={tono(g.codigo, j)} title={tituloDeGrupo(g)}>
                <i className="tb-salto-ley-marca" />
                <b>{g.etiqueta}</b>
                {casosDelGrupo(g.base, g.baseHasta) ? <small>{`, ${casosDelGrupo(g.base, g.baseHasta)}`}</small> : null}
              </span>
            ))}
          </div>
        ) : null}
        <section className="tb-salto-parte is-filtro">
          <h4 className="tb-salto-enunciado">{nombre(d.filtro)}</h4>
          {partida ? <BarraPartida p={d.filtro} contexto={contexto} /> : <Opciones p={d.filtro} grupos={d.grupos} contexto={contexto} tono={tono} desde={desde} />}
        </section>
        {ladoALado ? (
          <span ref={lienzo} className="tb-salto-puente" style={{ gridRow: d.grupos.length ? 2 : 1 }} aria-hidden="true">
            <svg focusable="false">
              {puente ? (
                <>
                  <path d={`M 2 ${puente.y1} C 28 ${puente.y1}, 16 ${puente.y2}, 36 ${puente.y2}`} />
                  <circle cx={36} cy={puente.y2} r={3} />
                </>
              ) : null}
            </svg>
          </span>
        ) : (
          <span className="tb-salto-puente-vertical" aria-hidden="true" />
        )}
        <section className="tb-salto-parte is-sub">
          {ladoALado ? <h4 className="tb-salto-enunciado">{nombre(d.sub)}</h4> : null}
          <div ref={hasta} className="tb-salto-bases">
            {d.bases.map((b, j) => (
              <p key={b.grupo?.codigo ?? "total"} className="tb-salto-base" style={b.grupo ? tono(b.grupo.codigo, indiceDeGrupo(d.grupos, b.grupo.codigo, j)) : undefined}>
                {b.grupo ? (
                  <span className="tb-salto-base-grupo">
                    <i className="tb-salto-ley-marca" />
                    {b.grupo.etiqueta}
                  </span>
                ) : null}
                <span>{b.texto}</span>
                {b.textoBase ? <span className="tb-salto-base-sub">{b.textoBase}</span> : null}
              </p>
            ))}
          </div>
          {ladoALado ? null : <h4 className="tb-salto-enunciado">{nombre(d.sub)}</h4>}
          <Opciones p={d.sub} grupos={d.gruposDeLaSub} contexto={contexto} tono={tono} />
        </section>
      </div>
      <TablaEquivalente titulo={nombre(d.filtro)} columnas={ef.columnas} filas={ef.filas} />
      <TablaEquivalente titulo={nombre(d.sub)} columnas={es.columnas} filas={es.filas} />
    </>
  );
}

type PropsDeOpciones = {
  p: ParteDelSalto;
  grupos: readonly Segmento[];
  contexto: ContextoDeBloque;
  tono: (codigo: string, j: number) => CSSProperties;
  desde?: Ref<HTMLDivElement>;
};

/** Una fila por respuesta: su rótulo y una barra por grupo (o una sola), con su cifra a la derecha. */
function Opciones({ p, grupos, contexto, tono, desde }: PropsDeOpciones) {
  return (
    <div className="tb-salto-opciones">
      {p.opciones.map((o) => (
        <div key={`${o.codigo ?? ""}-${o.etiqueta}`} ref={o.habilita ? desde : undefined} className={`tb-salto-op${o.habilita ? " is-habilita" : ""}`}>
          <span className="tb-salto-op-rot" title={o.etiqueta}>
            {o.etiqueta}
          </span>
          {o.celdas.map((c, j) => {
            const g = grupos[j];
            const e = escrituraDeCelda(c, p.resultado, contexto.minimo, formatoPorcentaje);
            return (
              <span key={g?.codigo ?? "total"} className="tb-salto-barra" style={g ? tono(g.codigo, j) : undefined} title={e.causa ?? undefined}>
                <span className="tb-salto-pista">
                  {publicable(c) ? <i className="tb-salto-relleno" style={{ width: `${Math.min(1, Math.max(0, c.valor)) * 100}%` }} /> : null}
                </span>
                <small className="tb-salto-cifra">{e.visible ?? <GuionSinCifra />}</small>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** La filtro sin grupos en una celda angosta: una barra partida con la respuesta que habilita destacada. */
function BarraPartida({ p, contexto }: { p: ParteDelSalto; contexto: ContextoDeBloque }) {
  const si = p.opciones.find((o) => o.habilita);
  const otras = p.opciones.filter((o) => !o.habilita);
  const texto = (o: ParteDelSalto["opciones"][number]) => `${o.etiqueta} ${escrituraDeCelda(o.celdas[0], p.resultado, contexto.minimo, formatoPorcentaje).visible ?? "sin cifra"}`;
  return (
    <div className="tb-salto-partida">
      <span className="tb-salto-partida-barra">
        {p.opciones.map((o) => {
          const c = o.celdas[0];
          return publicable(c) ? <i key={`${o.codigo ?? ""}-${o.etiqueta}`} className={o.habilita ? "is-habilita" : undefined} style={{ flexGrow: Math.max(0, c.valor) }} /> : null;
        })}
      </span>
      <span className="tb-salto-partida-rot">
        {si ? <b>{texto(si)}</b> : null}
        {otras.map((o) => (
          <span key={`${o.codigo ?? ""}-${o.etiqueta}`}>{texto(o)}</span>
        ))}
      </span>
    </div>
  );
}
