/**
 * Un gráfico comparado ("Comparar por") en las formas que la app ya dibuja (tanda 1 del diseño de comparar gráficos):
 * barras pegadas, barras apiladas y mapa de calor, derecho o girado. La forma la elige `escenas/formaComparada.ts`;
 * las filas, los grupos y el Total los arma `comparado.ts`.
 *
 * Siempre a la vista (diseño, sección 3.3): la base de cada grupo junto a su nombre; el Total, que es el gráfico sin
 * comparar con el filtro vigente ("Total del estudio" o "Total con el filtro"), como raya en las pegadas con "Total
 * 34.2 %" bajo cada respuesta, como fila en las apiladas y como columna (o fila, girado) en el mapa de calor; un grupo
 * con base pequeña con trama y sus casos en aviso; los grupos sin casos nombrados una vez y, con más de 12, cuántos
 * se dibujan de cuántos.
 *
 * Usa la rejilla y las clases del cruce (`bloques.css`), que la escena ya sabe ajustar; lo propio del comparado va en
 * `comparado.css`. No calcula ninguna cifra: cada porcentaje es el que publica el motor.
 */

import { useRef, type CSSProperties, type ReactNode } from "react";
import { useBarrasEnLaCelda } from "../BarrasEnLaCelda";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { encabezadoDeGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, leyendaDeFilasSinCifra, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import { ANCHO_CON_CIFRA, categoriaDe, tonoOpcion, tonoSegmento, type Interaccion } from "../Cruce";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio, GuionSinCifra, LeyendaDeEstados } from "../estados";
import { textoDeGruposSinCasos } from "../gruposSinCasos";
import { RellenoAnimado } from "../animacion/RellenoAnimado";
import { TablaEquivalente } from "../Tabla";
import { TramosApilados } from "../TramosApilados";
import { celdaDe, gruposDeTodos, type DatosComparados, type FilaComparada, type GrupoComparado } from "./comparado";
import { escrituraDeCelda, type EscrituraDeCelda } from "./escrituraDeCelda";
import "./comparado.css";

/** Formas que dibuja este bloque. */
export type FormaDibujada = "pegadas" | "apiladas" | "calor" | "calorGirado";

/** `r`: las celdas que se comparan cuando no son las del resultado (una batería: las de su indicador por pregunta). */
export type CruceComparadoProps = BloqueProps & { datos: DatosComparados; forma: FormaDibujada; r?: Resultado };

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

/** La cifra de una celda: el porcentaje o, en una batería o un radar de promedios, el promedio con dos decimales. */
const cifraDe = (datos: Pick<DatosComparados, "escala">) => (v: number): string => (datos.escala?.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v));

/** La celda escrita como en todas las formas del comparado (`escrituraDeCelda`): cifra, casos o guion con su causa. */
const escrita = (c: Celda | null | undefined, r: Resultado | null, contexto: ContextoDeBloque, fmt: (v: number) => string = formatoPorcentaje): EscrituraDeCelda =>
  escrituraDeCelda(c, r, contexto.minimo, fmt);

/** Lo escrito a la vista: la cifra, los casos o el guion. */
function CeldaEscrita({ e }: { e: EscrituraDeCelda }) {
  return e.visible !== null ? <>{e.visible}</> : <GuionSinCifra />;
}

function Casos({ base, chica }: { base: number | null; chica: boolean }) {
  return base !== null ? <small className={`tb-escala-ley-base${chica ? " tb-comparado-chica-casos" : ""}`}>{formatoCasos(base)}</small> : null;
}

/** "Mujer, 655 casos": la coma junto al nombre y los casos en su letra. */
function CasosEnLeyenda({ base, chica }: { base: number | null; chica: boolean }) {
  return base !== null ? (
    <>
      {", "}
      <small className={`tb-escala-ley-base tb-comparado-coma${chica ? " tb-comparado-chica-casos" : ""}`}>{formatoCasos(base)}</small>
    </>
  ) : null;
}

/** Leyenda de grupos con su base y el Total (pegadas). */
function LeyendaDeGrupos({ datos, contexto, ia, extra }: { datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion; extra: ReactNode }) {
  return (
    <ul className="tb-escala-ley tb-comparado-ley" aria-hidden="true">
      {datos.grupos.map((s, j) => (
        <li key={s.codigo} className={s.chica ? "is-chica" : undefined} style={tonoSegmento(contexto, ia.segmento, s.codigo, j)} title={tituloDeGrupo(s)}>
          <i />
          {s.etiqueta}
          <CasosEnLeyenda base={s.base} chica={s.chica} />
        </li>
      ))}
      {datos.total ? (
        <li className="tb-comparado-ley-total">
          <i />
          {datos.total.rotulo}
          <CasosEnLeyenda base={datos.total.base} chica={false} />
        </li>
      ) : null}
      {extra}
    </ul>
  );
}

/** Lo que va al final de cualquier leyenda: grupos sin casos y "12 de 16 grupos". */
function Extra({ datos }: { datos: DatosComparados }) {
  const sin = textoDeGruposSinCasos({ con: datos.grupos, sin: datos.sinCasos });
  const de = gruposDeTodos(datos);
  return (
    <>
      {de ? <li className="tb-escala-ley-sin tb-comparado-de">{de}</li> : null}
      {sin ? <li className="tb-escala-ley-sin">{sin}</li> : null}
    </>
  );
}

function Pegadas({ r, datos, contexto, ia }: { r: Resultado; datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion }) {
  // En una celda de filas fijas, las respuestas que no caben salen enteras y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  return (
    <ol ref={lista} className="tb-agrupadas tb-comparado-pegadas" data-qa-geometry-group="cruce-opciones" data-qa-geometry-contract="intrinsic">
      {datos.filas.map((f) => (
        <li key={`${f.codigo ?? "x"}-${f.etiqueta}`} className="tb-agrupada" data-ancla={f.codigo ?? undefined}>
          <span className="tb-agrupada-cab">
            <span className="tb-agrupada-rot" title={f.etiqueta || undefined}>
              {f.rotulo ?? f.etiqueta}
            </span>
            {publicable(f.total) ? <small className="tb-comparado-total-op">{`Total ${formatoPorcentaje(f.total.valor)}`}</small> : null}
          </span>
          <span className="tb-agrupada-barras" aria-hidden="true">
            {datos.grupos.map((s, j) => {
              const c = celdaDe(r, f.codigo, s.codigo, f.etiqueta);
              return (
                <span
                  key={s.codigo}
                  className={`tb-agrupada-fila${s.chica ? " is-chica" : ""}${atenuada(ia.resaltado, ia.segmento, s.codigo) || atenuada(ia.resaltado, ia.variable, f.codigo) ? " is-atenuado" : ""}`}
                  style={tonoSegmento(contexto, ia.segmento, s.codigo, j)}
                  {...(c ? ia.marca({ celda: { ...c, etiqueta: `${f.etiqueta}, ${s.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, f.codigo) }, false) : {})}
                >
                  <span className="tb-agrupada-pista">
                    <RellenoAnimado proporcion={publicable(c) ? Math.min(1, c.valor) : 0} className="tb-agrupada-relleno" />
                  </span>
                  {/* La raya del Total: donde terminaba la barra sin comparar. */}
                  {publicable(f.total) ? <i className="tb-comparado-raya" style={{ "--tb-total": Math.min(1, f.total.valor) } as CSSProperties} /> : null}
                  <small>
                    <CeldaEscrita e={escrita(c, r, contexto)} />
                  </small>
                </span>
              );
            })}
          </span>
        </li>
      ))}
    </ol>
  );
}

function FilaApilada({ nombre, base, chica, celdas, filas, contexto, ia, r, rTexto, clase }: { nombre: string; base: number | null; chica: boolean; celdas: readonly (Celda | null | undefined)[]; filas: readonly FilaComparada[]; contexto: ContextoDeBloque; ia: Interaccion; r: Resultado | null; rTexto: Resultado | null; clase: string }) {
  const k = filas.length;
  // Sin ningún tramo que dibujar (un grupo con base insuficiente), sus casos por respuesta, como la escala.
  const escritas = celdas.map((c) => escrita(c, rTexto, contexto));
  const conteos = celdas.every((c) => !publicable(c) || c.valor <= 0) && escritas.some((e) => e.visible !== null);
  return (
    <li className={`tb-cruce-fila ${clase}${chica ? " is-chica" : ""}`}>
      <span className="tb-cruce-rot">
        <span className="tb-cruce-nombre" title={nombre || undefined}>
          {nombre}
        </span>
        <Casos base={base} chica={chica} />
      </span>
      {conteos ? (
        <span className="tb-escala-pista is-conteo" data-qa-geometry-group="cruce-conteos" data-qa-geometry-contract="intrinsic" aria-hidden="true">
          {filas.map((f, i) =>
            escritas[i].visible !== null ? (
              <span key={`${f.codigo ?? "x"}-${i}`} className="tb-escala-conteo" style={tonoOpcion(contexto, ia.variable, f.codigo, i, k).estilo} title={`${f.etiqueta}: ${escritas[i].visible}`}>
                <i />
                {escritas[i].visible}
              </span>
            ) : null,
          )}
        </span>
      ) : (
      <TramosApilados
        grupoQa="cruce-tramos"
        tramos={filas.map((f, i) => {
          const c = celdas[i];
          const v = publicable(c) && c.valor > 0 ? Math.min(1, c.valor) : 0;
          const tono = tonoOpcion(contexto, ia.variable, f.codigo, i, k);
          return {
            clave: f.codigo ?? `x${i}`,
            proporcion: v,
            cifra: v * 100 >= ANCHO_CON_CIFRA ? formatoPorcentaje(v) : null,
            claro: tono.claro,
            estilo: tono.estilo,
            titulo: v > 0 && c ? `${nombre}, ${f.etiqueta}: ${formatoPorcentaje(c.valor)}` : null,
            marca: c && r ? ia.marca({ celda: { ...c, etiqueta: `${nombre}, ${f.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, f.codigo) }, false) : undefined,
            atenuado: atenuada(ia.resaltado, ia.variable, f.codigo),
          };
        })}
      />
      )}
    </li>
  );
}

function Apiladas({ r, datos, contexto, ia }: { r: Resultado; datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion }) {
  const comun = { filas: datos.filas, contexto, ia };
  // Los grupos que no caben salen enteros, con "y N más"; el Total va primero y queda.
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  return (
    <ol ref={lista} className="tb-cruce tb-comparado-apiladas" style={{ "--tb-filas": datos.grupos.length + (datos.total ? 1 : 0) } as CSSProperties} data-qa-geometry-group="cruce-segmentos" data-qa-geometry-contract="intrinsic">
      {datos.total ? <FilaApilada {...comun} r={null} rTexto={datos.resultadoTotal ?? null} nombre="Total" base={datos.total.base} chica={false} celdas={datos.filas.map((f) => f.total)} clase="is-total" /> : null}
      {datos.grupos.map((s) => (
        <FilaApilada key={s.codigo} {...comun} r={r} rTexto={r} nombre={s.etiqueta} base={s.base} chica={s.chica} celdas={datos.filas.map((f) => celdaDe(r, f.codigo, s.codigo, f.etiqueta))} clase={atenuada(ia.resaltado, ia.segmento, s.codigo) ? "is-atenuado" : ""} />
      ))}
    </ol>
  );
}

/** Intensidad de una celda del mapa de calor: la cifra contra la mayor del gráfico (geometría, como el largo de una barra). */
const intensidad = (v: number, maximo: number): number => Math.round(12 + (maximo > 0 ? Math.min(1, v / maximo) : 0) * 88);

function CeldaDeCalor({ c, maximo, r, rTexto, contexto, ia, fila, grupo, clase = "", fmt = formatoPorcentaje }: { c: Celda | null | undefined; maximo: number; r: Resultado | null; rTexto: Resultado | null; contexto: ContextoDeBloque; ia: Interaccion; fila: FilaComparada; grupo: GrupoComparado | null; clase?: string; fmt?: (v: number) => string }) {
  const chica = grupo?.chica ? " is-chica" : "";
  if (!publicable(c)) {
    const e = escrita(c, rTexto, contexto, fmt);
    return (
      <span className={`tb-calor-celda is-vacia${clase}${chica}`} title={e.causa ?? undefined}>
        <small>
          <CeldaEscrita e={e} />
        </small>
      </span>
    );
  }
  const pct = intensidad(c.valor, maximo);
  const atenuado = atenuada(ia.resaltado, ia.variable, fila.codigo) || (grupo ? atenuada(ia.resaltado, ia.segmento, grupo.codigo) : false);
  const marca = r && grupo ? ia.marca({ celda: { ...c, etiqueta: `${fila.etiqueta}, ${grupo.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, fila.codigo) }, false) : {};
  return (
    <span className={`tb-calor-celda${pct > 55 ? " is-oscura" : ""}${atenuado ? " is-atenuado" : ""}${clase}${chica}`} style={{ "--tb-calor": `${pct}%` } as CSSProperties} {...marca}>
      {/* En su propio elemento: sobre la trama de un grupo chico lleva fondo propio y se lee en cualquier tono. */}
      <span className="tb-calor-cifra">{fmt(c.valor)}</span>
    </span>
  );
}

const maximoDe = (r: Resultado, datos: DatosComparados): number =>
  Math.max(0, ...[...r.celdas, ...r.grupos, ...datos.filas.map((f) => f.total)].filter(publicable).map((c) => c.valor));

/** Respuestas en filas, el Total y los grupos en columnas. */
function Calor({ r, datos, contexto, ia }: { r: Resultado; datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion }) {
  const maximo = maximoDe(r, datos);
  return (
    <div className="tb-calor tb-calor-opciones tb-comparado-calor" style={{ "--tb-cols": datos.grupos.length + (datos.total ? 1 : 0) } as CSSProperties} aria-hidden="true" data-qa-geometry-group="cruce-calor" data-qa-geometry-contract="intrinsic">
      <span className="tb-calor-esquina" data-qa-geometry-capacity="owned" />
      {datos.total ? (
        <span className="tb-calor-col is-total">
          Total
          {datos.total.base !== null ? <small className="tb-calor-base">{formatoCasos(datos.total.base)}</small> : null}
        </span>
      ) : null}
      {datos.grupos.map((s) => (
        <span key={s.codigo} className={`tb-calor-col${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`} title={tituloDeGrupo(s)}>
          {s.etiqueta}
          {s.base !== null ? <small className={`tb-calor-base${s.chica ? " tb-comparado-chica-casos" : ""}`}>{formatoCasos(s.base)}</small> : null}
        </span>
      ))}
      {datos.filas.map((f) => (
        <div key={`${f.codigo ?? "x"}-${f.etiqueta}`} className="tb-calor-fila" data-ancla={f.codigo ?? undefined}>
          <span className="tb-calor-rot" title={f.etiqueta || undefined}>
            {f.rotulo ?? f.etiqueta}
          </span>
          {datos.total ? <CeldaDeCalor c={f.total} maximo={maximo} r={null} rTexto={datos.resultadoTotal ?? null} contexto={contexto} ia={ia} fila={f} grupo={null} clase=" is-total" fmt={cifraDe(datos)} /> : null}
          {datos.grupos.map((s) => (
            <CeldaDeCalor key={s.codigo} c={celdaDe(r, f.codigo, s.codigo, f.etiqueta)} maximo={maximo} r={r} rTexto={r} contexto={contexto} ia={ia} fila={f} grupo={s} fmt={cifraDe(datos)} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Mapa de calor girado: el Total y los grupos en filas (rótulos de grupo largos), las respuestas en columnas. */
function CalorGirado({ r, datos, contexto, ia }: { r: Resultado; datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion }) {
  const maximo = maximoDe(r, datos);
  const fila = (clave: string, nombre: string, base: number | null, grupo: GrupoComparado | null, celdas: readonly (Celda | null | undefined)[], clase: string) => (
    <div key={clave} className={`tb-calor-fila${clase}`}>
      <span className="tb-calor-rot tb-comparado-girado-rot" title={grupo ? tituloDeGrupo(grupo) : nombre}>
        <span className="tb-comparado-girado-nombre">{nombre}</span>
        <Casos base={base} chica={grupo?.chica ?? false} />
      </span>
      {datos.filas.map((f, i) => (
        <CeldaDeCalor key={`${f.codigo ?? "x"}-${i}`} c={celdas[i]} maximo={maximo} r={grupo ? r : null} rTexto={grupo ? r : (datos.resultadoTotal ?? null)} contexto={contexto} ia={ia} fila={f} grupo={grupo} clase={clase} fmt={cifraDe(datos)} />
      ))}
    </div>
  );
  return (
    <div className="tb-calor tb-calor-opciones tb-comparado-calor tb-comparado-girado" style={{ "--tb-cols": datos.filas.length } as CSSProperties} aria-hidden="true" data-qa-geometry-group="cruce-calor" data-qa-geometry-contract="intrinsic">
      <span className="tb-calor-esquina" data-qa-geometry-capacity="owned" />
      {datos.filas.map((f) => (
        <span key={`${f.codigo ?? "x"}-${f.etiqueta}`} className={`tb-calor-col${atenuada(ia.resaltado, ia.variable, f.codigo) ? " is-atenuado" : ""}`} title={f.etiqueta || undefined} data-ancla={f.codigo ?? undefined}>
          {f.rotulo ?? f.etiqueta}
        </span>
      ))}
      {datos.total ? fila("total", "Total", datos.total.base, null, datos.filas.map((f) => f.total), " is-total") : null}
      {datos.grupos.map((s) =>
        fila(
          s.codigo,
          s.etiqueta,
          s.base,
          s,
          datos.filas.map((f) => celdaDe(r, f.codigo, s.codigo, f.etiqueta)),
          atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : "",
        ),
      )}
    </div>
  );
}

/** Las cifras del comparado en una tabla para el lector de pantalla: el Total y cada grupo. */
function equivalente(r: Resultado, datos: DatosComparados, contexto: ContextoDeBloque) {
  const fmt = cifraDe(datos);
  const texto = (c: Celda | null | undefined, de: Resultado | null) => escrita(c, de, contexto, fmt).lector;
  const filas = datos.filas.map((f) => [f.etiqueta, ...(datos.total ? [texto(f.total, datos.resultadoTotal ?? null)] : []), ...datos.grupos.map((s) => texto(celdaDe(r, f.codigo, s.codigo, f.etiqueta), r))]);
  const total = datos.total ? [encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base })] : [];
  return { columnas: ["Opción", ...total, ...datos.grupos.map(encabezadoDeGrupo)], filas };
}

export function CruceComparado({ bloque, carga, contexto, resaltado, alResaltar, datos, forma, r: propio }: CruceComparadoProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia: Interaccion = { variable: bloque.consulta?.variables[0] ?? null, segmento: bloque.consulta?.cruce ?? null, resaltado, puedeResaltar: !!alResaltar, marca };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          // Con partes, la base y las celdas viajan en cada parte: la situación se decide sobre ellas.
          const sinCifra = resultadoSinCifra(crudo);
          if (sinCifra) return <EstadoSinCifra titulo={tituloSinCifra(sinCifra)} causa={causaDelResultado(sinCifra, contexto.minimo)} />;
          const res = propio ?? crudo;
          const eq = equivalente(res, datos, contexto);
          const k = datos.filas.length;
          const chicas = datos.grupos.some((g) => g.chica);
          return (
            <>
              {forma === "pegadas" ? (
                <LeyendaDeGrupos datos={datos} contexto={contexto} ia={ia} extra={<Extra datos={datos} />} />
              ) : forma === "apiladas" ? (
                <ul className="tb-escala-ley tb-comparado-ley" aria-hidden="true">
                  {datos.filas.map((f, i) => (
                    <li key={`${f.codigo ?? "x"}-${i}`} style={tonoOpcion(contexto, ia.variable, f.codigo, i, k).estilo} title={f.etiqueta || undefined}>
                      <i />
                      {f.rotulo ?? f.etiqueta}
                    </li>
                  ))}
                  <Extra datos={datos} />
                </ul>
              ) : gruposDeTodos(datos) || datos.sinCasos.length ? (
                <ul className="tb-escala-ley tb-comparado-ley" aria-hidden="true">
                  <Extra datos={datos} />
                </ul>
              ) : null}
              {forma === "pegadas" ? (
                <Pegadas r={res} datos={datos} contexto={contexto} ia={ia} />
              ) : forma === "apiladas" ? (
                <Apiladas r={res} datos={datos} contexto={contexto} ia={ia} />
              ) : forma === "calor" ? (
                <Calor r={res} datos={datos} contexto={contexto} ia={ia} />
              ) : (
                <CalorGirado r={res} datos={datos} contexto={contexto} ia={ia} />
              )}
              {chicas || forma === "calorGirado" || datos.notas?.length ? (
                <p className="tb-comparado-notas">
                  {forma === "calorGirado" ? <span>Porcentaje de cada grupo.</span> : null}
                  {(datos.notas ?? []).map((x) => (
                    <span key={x} className="tb-comparado-extra">{x}</span>
                  ))}
                  {chicas ? (
                    <span className="tb-comparado-nota-chica">
                      <i aria-hidden="true" />
                      {`Menos de ${contexto.minimo.insuficiente} casos.`}
                    </span>
                  ) : null}
                </p>
              ) : null}
              <TablaEquivalente titulo="Cifras del gráfico comparado" columnas={eq.columnas} filas={eq.filas} />
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(crudo, contexto.minimo)} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
