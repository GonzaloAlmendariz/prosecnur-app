/**
 * Batería comparada con pocas filas (tanda 4 del diseño de comparar gráficos; prototipo `dibujo-partes.js`,
 * `D.apiladasItems`, captura `01-hoja-bateria-2`): bajo cada pregunta, una barra fina con el reparto del Total y una
 * barra al 100 % por grupo, con su nombre y sus casos a la izquierda y la cifra de cada tramo dentro. Arriba, la leyenda
 * de las respuestas y qué es la barra fina. Se dibuja cuando preguntas por grupos son 12 filas o menos.
 *
 * Los colores son los de las respuestas (el grupo no lleva color). Un grupo con base pequeña lleva trama y sus casos en
 * aviso. No calcula ninguna cifra: cada tramo mide el porcentaje que publica el motor.
 */

import type { CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, ParteDeResultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { baseDeCelda, encabezadoDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import { ANCHO_CON_CIFRA, tonoOpcion, type Interaccion } from "../Cruce";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio } from "../estados";
import { TablaEquivalente } from "../Tabla";
import { TramosApilados } from "../TramosApilados";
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
          atenuado: atenuada(ia.resaltado, parte?.clave ?? null, o.codigo),
        };
      })}
    />
  );
}

function FilaDeGrupo({ s, parte, opciones, contexto, ia, pregunta }: { s: GrupoComparado; parte: ParteDeResultado | undefined; opciones: readonly Opcion[]; contexto: ContextoDeBloque; ia: Interaccion; pregunta: string }) {
  // La base de este grupo en esta pregunta (puede diferir entre preguntas).
  const base = parte?.resultado.celdas.find((c) => c.segmento_codigo === s.codigo)?.denominador ?? s.base;
  return (
    <div className={`tb-bat-grupo${s.chica ? " is-chica" : ""}${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`}>
      <span className="tb-bat-grupo-rot" title={`${s.etiqueta}${base !== null ? `: ${formatoCasos(base)}` : ""}`}>
        <b>{s.etiqueta}</b>
        {base !== null ? <span className={s.chica ? "tb-comparado-chica-casos" : undefined}>{`, ${formatoCasos(base)}`}</span> : null}
      </span>
      <Tramos parte={parte} opciones={opciones} segmento={s.codigo} nombre={`${pregunta}, ${s.etiqueta}`} contexto={contexto} ia={ia} cifras />
    </div>
  );
}

export type BateriaApiladaProps = BloqueProps & { bateria: BateriaComparada };

export function BateriaApilada({ bloque, carga, contexto, resaltado, alResaltar, bateria }: BateriaApiladaProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const { datos, partes, partesTotal } = bateria;
  const opciones = opcionesDeLaBateria(partes);
  const k = opciones.length;
  const primera = partes[0]?.clave ?? null;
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
              <div className="tb-bat-cab">
                <ul className="tb-escala-ley tb-comparado-ley" aria-hidden="true">
                  {opciones.map((o, i) => (
                    <li key={`${o.codigo ?? "x"}-${i}`} style={tonoOpcion(contexto, primera, o.codigo, i, k).estilo} title={o.etiqueta || undefined}>
                      <i />
                      {o.etiqueta}
                    </li>
                  ))}
                </ul>
                {datos.total ? <p className="tb-bat-fina-rot">{`Barra fina: ${datos.total.rotulo.toLocaleLowerCase("es")}${datos.total.base !== null ? `, ${formatoCasos(datos.total.base)}` : ""}`}</p> : null}
              </div>
              <ol className="tb-bat" style={{ "--tb-filas": partes.length, "--tb-g": datos.grupos.length } as CSSProperties} data-qa-geometry-group="comparado-bateria" data-qa-geometry-contract="intrinsic">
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
                          <span className="tb-bat-fina">
                            <Tramos parte={total} opciones={opciones} segmento={null} nombre={`${nombre}, Total`} contexto={contexto} ia={ia} cifras={false} />
                          </span>
                        ) : null}
                        {datos.grupos.map((s) => (
                          <FilaDeGrupo key={s.codigo} s={s} parte={p} opciones={opciones} contexto={contexto} ia={ia} pregunta={nombre} />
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
