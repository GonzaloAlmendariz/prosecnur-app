/**
 * Batería comparada con pocas filas (tanda 4 del diseño de comparar gráficos; prototipo `dibujo-partes.js`,
 * `D.apiladasItems`, captura `01-hoja-bateria-2`): bajo cada pregunta, una barra fina con el reparto del Total y una
 * barra al 100 % por grupo, con su nombre y sus casos a la izquierda y la cifra de cada tramo dentro. Arriba, la leyenda
 * de las respuestas. Se dibuja cuando preguntas por grupos son 12 filas o menos.
 *
 * El Total del estudio es la primera fila de cada pregunta, del mismo alto que las de los grupos y en tono atenuado. Si la
 * escala sin comparar lleva Top Two Box (`topTwoBox.ts`, `aspecto.top_two_box`), cada fila lleva el suyo a la derecha.
 *
 * Los colores son los de las respuestas (el grupo no lleva color). Un grupo con base pequeña lleva trama y sus casos en
 * aviso. No calcula ninguna cifra: cada tramo mide el porcentaje que publica el motor.
 */

import type { CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoPorcentaje } from "../../modelo/formato";
import type { Bloque, Celda, ParteDeResultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { baseDeCelda, encabezadoDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import { ANCHO_CON_CIFRA, tonoOpcion, type Interaccion } from "../Cruce";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio } from "../estados";
import { TablaEquivalente } from "../Tabla";
import { TramosApilados } from "../TramosApilados";
import { ID_OTROS } from "../grupos";
import { noSustantivasDe } from "../opcionesResiduales";
import { conTopTwoBoxComparado, nombreDeLaColumna, topTwoBoxDelGrupo } from "../topTwoBox";
import type { BateriaComparada } from "./bateria";
import { opcionesDeLaBateria } from "./bateria";
import type { GrupoComparado } from "./comparado";
import { NotasDelComparado } from "./piezas";
import { escrituraDeCelda } from "./escrituraDeCelda";
import { interaccionDelComparado } from "./PuntosPorGrupo";
import "./comparado.css";
import "./bateria.css";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

type Opcion = { codigo: string | null; etiqueta: string };

/** La celda de una respuesta en una parte, para un grupo (o sin grupo, en el Total). */
const celdaDeLaParte = (p: ParteDeResultado | undefined, o: Opcion, segmento: string | null): Celda | undefined =>
  p?.resultado.celdas.find((c) => c.codigo === o.codigo && c.segmento_codigo === segmento && (o.codigo !== null || c.etiqueta === o.etiqueta));

function Tramos({ parte, opciones, segmento, nombre, contexto, ia, cifras }: { parte: ParteDeResultado | undefined; opciones: readonly Opcion[]; segmento: string | null; nombre: string; contexto: ContextoDeBloque; ia: Interaccion; cifras: boolean }) {
  const k = opciones.length;
  return (
    <TramosApilados
      grupoQa="bateria-tramos"
      tramos={opciones.map((o, i) => {
        const c = celdaDeLaParte(parte, o, segmento);
        const v = publicable(c) && c.valor > 0 ? Math.min(1, c.valor) : 0;
        const tono = tonoOpcion(contexto, parte?.clave ?? null, o.codigo, i, k);
        return {
          clave: o.codigo ?? `x${i}`,
          proporcion: v,
          cifra: cifras && v * 100 >= ANCHO_CON_CIFRA ? formatoPorcentaje(v) : null,
          claro: tono.claro,
          estilo: tono.estilo,
          titulo: v > 0 ? `${nombre}, ${o.etiqueta}: ${formatoPorcentaje(v)}` : null,
          // El detalle del puntero del tablero (no el recuadro del navegador) y el resaltado de la respuesta en su pregunta.
          marca: c && parte
            ? ia.marca({ celda: { ...c, etiqueta: `${nombre}, ${o.etiqueta}` }, resultado: parte.resultado, categoria: ia.puedeResaltar && o.codigo !== null ? { variable: parte.clave, codigo: o.codigo } : null }, false)
            : undefined,
          atenuado: atenuada(ia.resaltado, parte?.clave ?? null, o.codigo),
        };
      })}
    />
  );
}

type FilaDeGrupoProps = {
  /** El grupo; `null` en la fila del Total. */
  s: GrupoComparado | null;
  etiqueta: string;
  base: number | null;
  parte: ParteDeResultado | undefined;
  opciones: readonly Opcion[];
  contexto: ContextoDeBloque;
  ia: Interaccion;
  pregunta: string;
  /** Con la columna Top Two Box: la cifra de la fila (`null`, celda vacía); sin ella, `undefined`. */
  ttb: number | null | undefined;
};

function FilaDeGrupo({ s, etiqueta, base, parte, opciones, contexto, ia, pregunta, ttb }: FilaDeGrupoProps) {
  const chica = s?.chica ?? false;
  const clase = `tb-bat-grupo${s === null ? " is-total" : ""}${chica ? " is-chica" : ""}${s && atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`;
  return (
    <div className={clase}>
      <span className="tb-bat-grupo-rot" title={`${etiqueta}${base !== null ? `: ${formatoCasos(base)}` : ""}`}>
        <b>{etiqueta}</b>
        {base !== null ? <span className={chica ? "tb-comparado-chica-casos" : undefined}>{`, ${formatoCasos(base)}`}</span> : null}
      </span>
      <Tramos parte={parte} opciones={opciones} segmento={s?.codigo ?? null} nombre={`${pregunta}, ${etiqueta}`} contexto={contexto} ia={ia} cifras />
      {ttb !== undefined ? <b className="tb-bat-ttb">{ttb === null ? "" : formatoPorcentaje(ttb, 0)}</b> : null}
    </div>
  );
}

export type BateriaApiladaProps = BloqueProps & {
  bateria: BateriaComparada;
  /** La escala sin comparar: decide si lleva Top Two Box. */
  original?: Bloque;
};

export function BateriaApilada({ bloque, carga, contexto, resaltado, alResaltar, bateria, original }: BateriaApiladaProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const { datos, partes, partesTotal } = bateria;
  const opciones = opcionesDeLaBateria(partes);
  const k = opciones.length;
  const primera = partes[0]?.clave ?? null;
  const conExtremo = partesTotal.some((p) => p.resultado.grupos.some((g) => g.codigo !== ID_OTROS));
  const celdasDelTotal = partesTotal.find((p) => p.resultado.celdas.length)?.resultado.celdas ?? [];
  const ttb = original ? conTopTwoBoxComparado(original, celdasDelTotal, noSustantivasDe(contexto, primera), conExtremo) : false;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          // Con partes, la base y las celdas viajan en cada parte: la situación se decide sobre ellas.
          const sinCifra = resultadoSinCifra(res);
          if (sinCifra) return <EstadoSinCifra titulo={tituloSinCifra(sinCifra)} causa={causaDelResultado(sinCifra, contexto.minimo)} />;
          const filasEq = partes.flatMap((p, i) =>
            datos.grupos.map((s) => [
              `${datos.filas[i]?.etiqueta ?? p.clave}, ${s.etiqueta}`,
              ...opciones.map((o) => {
                const c = celdaDeLaParte(p, o, s.codigo);
                const b = c ? baseDeCelda(s, c.denominador) : null;
                return publicable(c) ? `${formatoPorcentaje(c.valor)}${b ? `, ${b}` : ""}` : escrituraDeCelda(c, p.resultado, contexto.minimo, formatoPorcentaje).lector;
              }),
            ]),
          );
          return (
            <>
              <div className={`tb-bat-cab${ttb ? " con-ttb" : ""}`}>
                <ul className="tb-escala-ley tb-comparado-ley" aria-hidden="true">
                  {opciones.map((o, i) => (
                    <li key={`${o.codigo ?? "x"}-${i}`} style={tonoOpcion(contexto, primera, o.codigo, i, k).estilo} title={o.etiqueta || undefined}>
                      <i />
                      {o.etiqueta}
                    </li>
                  ))}
                </ul>
                {ttb ? <p className="tb-bat-cab-ttb">{nombreDeLaColumna(celdasDelTotal, noSustantivasDe(contexto, primera))}</p> : null}
              </div>
              <ol className={`tb-bat${ttb ? " con-ttb" : ""}`} style={{ "--tb-filas": partes.length, "--tb-g": datos.grupos.length } as CSSProperties} data-qa-geometry-group="comparado-bateria" data-qa-geometry-contract="intrinsic">
                {partes.map((p, i) => {
                  const nombre = datos.filas[i]?.etiqueta ?? p.clave;
                  const total = partesTotal.find((x) => x.clave === p.clave);
                  return (
                    <li key={p.clave} className="tb-bat-fila" data-ancla={p.clave}>
                      <span className="tb-bat-rot" title={nombre}>
                        {nombre}
                      </span>
                      <span className="tb-bat-barras">
                        {total ? (
                          <FilaDeGrupo s={null} etiqueta={datos.total && datos.total.rotulo !== "Total del estudio" ? datos.total.rotulo : "Total"} base={total.resultado.celdas.find((c) => c.segmento_codigo === null)?.denominador ?? total.resultado.base ?? datos.total?.base ?? null} parte={total} opciones={opciones} contexto={contexto} ia={ia} pregunta={nombre} ttb={ttb ? topTwoBoxDelGrupo(total.resultado.celdas, null, noSustantivasDe(contexto, p.clave)) : undefined} />
                        ) : null}
                        {datos.grupos.map((s) => (
                          <FilaDeGrupo
                            key={s.codigo}
                            s={s}
                            etiqueta={s.etiqueta}
                            base={p.resultado.celdas.find((c) => c.segmento_codigo === s.codigo)?.denominador ?? s.base}
                            parte={p}
                            opciones={opciones}
                            contexto={contexto}
                            ia={ia}
                            pregunta={nombre}
                            ttb={ttb ? topTwoBoxDelGrupo(p.resultado.celdas, s.codigo, noSustantivasDe(contexto, p.clave)) : undefined}
                          />
                        ))}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <NotasDelComparado datos={datos} contexto={contexto} trama={false} />
              <TablaEquivalente titulo="Cifras del gráfico comparado" columnas={["Pregunta y grupo", ...opciones.map((o) => o.etiqueta)]} filas={filasEq} />
              {datos.total ? <span className="tb-solo-lector">{encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base })}</span> : null}
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
