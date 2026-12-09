/**
 * Donas por grupo (tanda 2 del diseño de comparar gráficos; prototipo `dibujo-partes.js`, `D.donas`, capturas
 * `00-pantalla-dona-sexo` y `03-uno-donas`): una dona con 2 o 3 grupos se compara como una dona por grupo, todas del
 * mismo diámetro, con los colores de las respuestas (el grupo no lleva color: su nombre y sus casos van bajo su anillo).
 * Dentro de cada dona, un anillo fino con el Total.
 *
 * - Dos grupos en un lugar ancho: las donas a los lados y la leyenda al centro, con la cifra de cada grupo junto a su
 *   dona y "Total 55.9 %" bajo cada respuesta; al pie, qué es el anillo fino.
 * - Tres grupos (o dos en un lugar angosto): las donas en fila y, debajo de un filete, la tabla de respuestas con el
 *   Total en tenue y la cifra de cada grupo bajo su dona. En el lugar ancho, una columna a la izquierda lleva el anillo
 *   del Total con su nombre y sus casos.
 *
 * Siempre a la vista (sección 3.3): la base de cada grupo y del Total; un grupo con base pequeña lleva trama y sus
 * casos en aviso. No calcula ninguna cifra: cada arco mide el porcentaje que publica el motor.
 */

import { useId, type CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { encabezadoDeGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, leyendaDeFilasSinCifra, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import { colorDeOpcion } from "../colorDeOpcion";
import { categoriaDe, type Interaccion } from "../Cruce";
import { TONOS_CATEGORICOS, tonoCategorico } from "../partes";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "../estados";
import { TablaEquivalente } from "../Tabla";
import { celdaDe, type DatosComparados, type FilaComparada, type GrupoComparado } from "./comparado";
import { arcosDelAnillo, cortesDelAnillo, disposicionDeDonas, trazoDelArco, type DisposicionDeDonas } from "./donas";
import { Cifra, NotasDelComparado, textoDeCifra } from "./piezas";
import { interaccionDelComparado } from "./PuntosPorGrupo";
import "./comparado.css";
import "./donas.css";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

/** El color de una respuesta, el mismo de la dona sin comparar (`Dona.tsx`): el de su lista o el categórico de su lugar. */
const tonoDeRespuesta = (contexto: ContextoDeBloque, variable: string | null, codigo: string | null, i: number): CSSProperties =>
  ({ "--tb-tono": colorDeOpcion(contexto, variable, codigo) ?? TONOS_CATEGORICOS[tonoCategorico(i)] }) as CSSProperties;

/** Radio y grosor del anillo de un grupo (de 0.6 a 1 del radio, como el prototipo) y del anillo fino del Total. */
const ANILLO = { r: 40, grosor: 20 } as const;
const FINO = { r: 27.6, grosor: 2.2 } as const;
/**
 * El anillo del Total suelto (columna de la izquierda) va con el grosor de un grupo: con el fino solo, en un dibujo más
 * chico que los demás, se leía como una dona vacía (revisión de la guía, 2026-12-08). El fino sigue dentro de cada
 * grupo para compararlo con el Total.
 */

type Anillo = {
  celdas: readonly (Celda | null | undefined)[];
  /** Con trama: un grupo con base pequeña. */
  trama: string | null;
  /** Lo que se marca al pasar por cada arco (solo los grupos). */
  r: Resultado | null;
  grupo: GrupoComparado | null;
};

/** Un anillo con sus arcos (`grosor`: el de un grupo o el fino del Total) y los filetes del color del fondo entre ellos. */
function Arcos({ celdas, filas, contexto, ia, r, grupo, trama, medida, clase }: Anillo & { filas: readonly FilaComparada[]; contexto: ContextoDeBloque; ia: Interaccion; medida: { r: number; grosor: number }; clase: string }) {
  const arcos = arcosDelAnillo(celdas, filas.map((f) => f.codigo));
  return (
    <g className={clase}>
      <circle className="tb-donas-pista" cx="50" cy="50" r={medida.r} fill="none" strokeWidth={medida.grosor} />
      {arcos.map((a) => {
        const f = filas[a.i];
        const c = celdas[a.i];
        const marca = r && grupo && c ? ia.marca({ celda: { ...c, etiqueta: `${f.etiqueta}, ${grupo.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, f.codigo) }, false) : {};
        return (
          <circle
            key={`${f.codigo ?? "x"}-${a.i}`}
            className={`tb-donas-arco${atenuada(ia.resaltado, ia.variable, f.codigo) || (grupo ? atenuada(ia.resaltado, ia.segmento, grupo.codigo) : false) ? " is-atenuado" : ""}`}
            style={tonoDeRespuesta(contexto, ia.variable, f.codigo, a.i)}
            cx="50"
            cy="50"
            r={medida.r}
            fill="none"
            strokeWidth={medida.grosor}
            pathLength={100}
            data-cmp-op={f.codigo ?? undefined}
            data-cmp-desde={a.desde.toFixed(3)}
            data-cmp-largo={a.largo.toFixed(3)}
            {...trazoDelArco(a)}
            {...marca}
          >
            <title>{`${grupo ? `${grupo.etiqueta}, ` : ""}${f.etiqueta}: ${formatoPorcentaje(a.largo / 100)}`}</title>
          </circle>
        );
      })}
      {trama ? <circle className="tb-donas-trama" cx="50" cy="50" r={medida.r} fill="none" strokeWidth={medida.grosor} style={{ stroke: `url(#${trama})` }} /> : null}
      {/* Filetes del color del fondo entre arcos, como el prototipo (cada arco con su borde). */}
      {medida.grosor > 4
        ? cortesDelAnillo(arcos).map((d) => {
            const ang = (d / 100) * 2 * Math.PI - Math.PI / 2;
            const r0 = medida.r - medida.grosor / 2;
            const r1 = medida.r + medida.grosor / 2;
            return <line key={`c-${d.toFixed(3)}`} className="tb-donas-corte" x1={50 + r0 * Math.cos(ang)} y1={50 + r0 * Math.sin(ang)} x2={50 + r1 * Math.cos(ang)} y2={50 + r1 * Math.sin(ang)} />;
          })
        : null}
    </g>
  );
}

/** El dibujo de una dona: el anillo del grupo con el fino del Total dentro, o el Total suelto con el grosor de un grupo. */
function Dibujo({ grupo, j, r, celdasGrupo, celdasTotal, filas, contexto, ia, trama }: { grupo: GrupoComparado | null; j: number | null; r: Resultado | null; celdasGrupo: readonly (Celda | null | undefined)[] | null; celdasTotal: readonly (Celda | null | undefined)[]; filas: readonly FilaComparada[]; contexto: ContextoDeBloque; ia: Interaccion; trama: string }) {
  return (
    <span className="tb-donas-marco">
      <svg className="tb-donas-anillo" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-cmp-anillo={j === null ? "total" : String(j)}>
        {celdasGrupo ? <Arcos celdas={celdasGrupo} filas={filas} contexto={contexto} ia={ia} r={r} grupo={grupo} trama={grupo?.chica ? trama : null} medida={ANILLO} clase="tb-donas-grupo" /> : null}
        <Arcos celdas={celdasTotal} filas={filas} contexto={contexto} ia={ia} r={null} grupo={null} trama={null} medida={celdasGrupo ? FINO : ANILLO} clase="tb-donas-total" />
      </svg>
    </span>
  );
}

/** Nombre y casos bajo una dona. */
function Pie({ nombre, base, chica, total = false }: { nombre: string; base: number | null; chica: boolean; total?: boolean }) {
  return (
    <span className={`tb-donas-pie${total ? " is-total" : ""}`}>
      <b>{nombre}</b>
      {base !== null ? <small className={chica ? "tb-comparado-chica-casos" : undefined}>{formatoCasos(base)}</small> : null}
    </span>
  );
}

const muestra = (contexto: ContextoDeBloque, ia: Interaccion, f: FilaComparada, i: number): CSSProperties => tonoDeRespuesta(contexto, ia.variable, f.codigo, i);

type Cuerpo = { r: Resultado; datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion; trama: string; disposicion: DisposicionDeDonas };

function celdasDe(r: Resultado, datos: DatosComparados, s: GrupoComparado): (Celda | undefined)[] {
  return datos.filas.map((f) => celdaDe(r, f.codigo, s.codigo, f.etiqueta));
}

/** Dos donas a los lados y la leyenda al centro. */
function AlCentro({ r, datos, contexto, ia, trama }: Cuerpo) {
  const [a, b] = datos.grupos;
  const totales = datos.filas.map((f) => f.total);
  const cifra = (c: Celda | undefined, clase: string) => {
    const t = textoDeCifra(c, r, 1, contexto);
    return (
      <b className={`tb-donas-cifra ${clase}`} title={t.causa ?? undefined}>
        <Cifra texto={t.texto} lector={t.lector} />
      </b>
    );
  };
  return (
    <div className="tb-donas is-centro" data-qa-geometry-group="comparado-donas" data-qa-geometry-contract="equal">
      {[a, b].map((s, j) => (
        <figure key={s.codigo} className={`tb-donas-col is-lado-${j === 0 ? "a" : "b"}`} data-qa-geometry-member="" title={tituloDeGrupo(s)}>
          <Dibujo grupo={s} j={j} r={r} celdasGrupo={celdasDe(r, datos, s)} celdasTotal={totales} filas={datos.filas} contexto={contexto} ia={ia} trama={trama} />
          <Pie nombre={s.etiqueta} base={s.base} chica={s.chica} />
        </figure>
      ))}
      <div className="tb-donas-centro">
        <div className="tb-donas-cab" aria-hidden="true">
          <span>{a.etiqueta}</span>
          <span>{b.etiqueta}</span>
        </div>
        <ol className="tb-donas-ley">
          {datos.filas.map((f, i) => (
            <li key={`${f.codigo ?? "x"}-${i}`} className={atenuada(ia.resaltado, ia.variable, f.codigo) ? "is-atenuado" : undefined} data-ancla={f.codigo ?? undefined}>
              {cifra(celdaDe(r, f.codigo, a.codigo, f.etiqueta), "is-a")}
              <span className="tb-donas-op" style={muestra(contexto, ia, f, i)}>
                <i aria-hidden="true" />
                <span className="tb-donas-op-rot" title={f.etiqueta || undefined}>
                  {f.etiqueta}
                </span>
                {publicable(f.total) ? <small className="tb-donas-op-total">{`Total ${formatoPorcentaje(f.total.valor)}`}</small> : null}
              </span>
              {cifra(celdaDe(r, f.codigo, b.codigo, f.etiqueta), "is-b")}
            </li>
          ))}
        </ol>
        {datos.total ? <p className="tb-donas-fino">{`Anillo fino: ${datos.total.rotulo.toLocaleLowerCase("es")}${datos.total.base !== null ? `, ${formatoCasos(datos.total.base)}` : ""}`}</p> : null}
      </div>
    </div>
  );
}

/** Las donas en fila y la tabla de respuestas debajo; en el lugar ancho, el anillo del Total a la izquierda. */
function EnFila({ r, datos, contexto, ia, trama, disposicion }: Cuerpo) {
  const ancha = disposicion === "fila";
  const totales = datos.filas.map((f) => f.total);
  return (
    <div className={`tb-donas is-fila${ancha ? "" : " is-angosta"}`} style={{ "--tb-g": datos.grupos.length } as CSSProperties}>
      <div className="tb-donas-figuras" data-qa-geometry-group="comparado-donas" data-qa-geometry-contract="equal">
        {ancha ? (
          <figure className="tb-donas-col is-total" title={datos.total ? encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base }) : undefined}>
            <Dibujo grupo={null} j={null} r={null} celdasGrupo={null} celdasTotal={totales} filas={datos.filas} contexto={contexto} ia={ia} trama={trama} />
            <Pie nombre={datos.total?.rotulo ?? "Total"} base={datos.total?.base ?? null} chica={false} total />
          </figure>
        ) : null}
        {datos.grupos.map((s, j) => (
          <figure key={s.codigo} className="tb-donas-col" data-qa-geometry-member="" title={tituloDeGrupo(s)}>
            <Dibujo grupo={s} j={j} r={r} celdasGrupo={celdasDe(r, datos, s)} celdasTotal={totales} filas={datos.filas} contexto={contexto} ia={ia} trama={trama} />
            <Pie nombre={s.etiqueta} base={s.base} chica={s.chica} />
          </figure>
        ))}
      </div>
      <div className="tb-donas-tabla" role="presentation">
        {ancha ? null : (
          <div className="tb-donas-fila is-cab" aria-hidden="true">
            <span />
            <span className="tb-donas-num is-total">{datos.total ? `Total${datos.total.base !== null ? `, ${formatoCasos(datos.total.base)}` : ""}` : "Total"}</span>
            {datos.grupos.map((s) => (
              <span key={s.codigo} className="tb-donas-num is-nombre">
                {s.etiqueta}
              </span>
            ))}
          </div>
        )}
        {datos.filas.map((f, i) => (
          <div key={`${f.codigo ?? "x"}-${i}`} className={`tb-donas-fila${atenuada(ia.resaltado, ia.variable, f.codigo) ? " is-atenuado" : ""}`} data-ancla={f.codigo ?? undefined}>
            <span className="tb-donas-op" style={muestra(contexto, ia, f, i)}>
              <i aria-hidden="true" />
              <span className="tb-donas-op-rot" title={f.etiqueta || undefined}>
                {f.etiqueta}
              </span>
            </span>
            <span className="tb-donas-num is-total">{publicable(f.total) ? formatoPorcentaje(f.total.valor) : ""}</span>
            {datos.grupos.map((s) => {
              const t = textoDeCifra(celdaDe(r, f.codigo, s.codigo, f.etiqueta), r, 1, contexto);
              return (
                <b key={s.codigo} className={`tb-donas-num${s.chica ? " is-chica" : ""}`} title={t.causa ?? undefined}>
                  <Cifra texto={t.texto} lector={t.lector} />
                </b>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Las cifras de las donas en una tabla para el lector de pantalla: el Total y cada grupo. */
function equivalente(r: Resultado, datos: DatosComparados, contexto: ContextoDeBloque) {
  const texto = (c: Celda | null | undefined) => (publicable(c) ? formatoPorcentaje(c.valor) : textoDeCifra(c ?? undefined, r, 1, contexto).lector);
  const filas = datos.filas.map((f) => [f.etiqueta, ...(datos.total ? [texto(f.total)] : []), ...datos.grupos.map((s) => texto(celdaDe(r, f.codigo, s.codigo, f.etiqueta)))]);
  const total = datos.total ? [encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base })] : [];
  return { columnas: ["Opción", ...total, ...datos.grupos.map(encabezadoDeGrupo)], filas };
}

export type DonasPorGrupoProps = BloqueProps & { datos: DatosComparados; ancho: number };

export function DonasPorGrupo({ bloque, carga, contexto, resaltado, alResaltar, datos, ancho }: DonasPorGrupoProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const trama = `tb-donas-trama-${useId().replace(/:/g, "")}`;
  const disposicion = disposicionDeDonas(datos.grupos.length, ancho);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          // Con partes, la base y las celdas viajan en cada parte: la situación se decide sobre ellas.
          const sinCifra = resultadoSinCifra(res);
          if (sinCifra) return <EstadoSinCifra titulo={tituloSinCifra(sinCifra)} causa={causaDelResultado(sinCifra, contexto.minimo)} />;
          const eq = equivalente(res, datos, contexto);
          const cuerpo = { r: res, datos, contexto, ia, trama, disposicion };
          return (
            <>
              <svg className="tb-cmp-defs" aria-hidden="true" focusable="false" width="0" height="0">
                <defs>
                  <pattern id={trama} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect className="tb-cmp-trama" width="1.3" height="3" />
                  </pattern>
                </defs>
              </svg>
              {disposicion === "centro" && datos.grupos.length === 2 ? <AlCentro {...cuerpo} /> : <EnFila {...cuerpo} />}
              <NotasDelComparado datos={datos} contexto={contexto} trama />
              <TablaEquivalente titulo="Cifras del gráfico comparado" columnas={eq.columnas} filas={eq.filas} />
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
