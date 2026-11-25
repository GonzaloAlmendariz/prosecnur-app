/**
 * Cifra, hallazgo y promedio comparados (tanda 5 del diseño de comparar gráficos; prototipo `dibujo-cifras.js`,
 * `D.cifras`, capturas `01-hoja-cifra.png`, `01-hoja-hallazgo.png` y `01-hoja-promedio.png`):
 *
 * - **Cifras** (hasta 4 grupos; 3 en un promedio): arriba el Total, con su rótulo, su cifra y "Total del estudio,
 *   1,283 casos" (en un hallazgo, la frase con la cifra del Total); debajo de un filete, una cifra grande por grupo, del
 *   mismo cuerpo, con el filete de su color, su nombre y sus casos.
 * - **Lista** (más grupos): la frase del hallazgo arriba, si la hay, y la lista de `PuntosPorGrupo.tsx`.
 *
 * La cifra de cada grupo se escribe como la de la cifra destacada (`vistaDeCelda`: porcentaje, promedio, conteo con
 * base insuficiente o guion). Las diferencias no se dibujan: las da la tarjeta al abrir un grupo (`useDiferencias`).
 * No calcula ninguna cifra.
 */

import { useId, type CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos } from "../../modelo/formato";
import type { Bloque, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga, textoDelAspecto, tituloDelBloque } from "../BloqueMarco";
import { encabezadoDeGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import { decimalesDeLaCifra, rotuloDeLaCifra } from "../Cifra";
import { categoriaDe, tonoSegmento, type Interaccion } from "../Cruce";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio } from "../estados";
import { partesDeLaFrase } from "../Hallazgo";
import { TablaEquivalente } from "../Tabla";
import type { CifrasPorGrupo as Cifras } from "./cifras";
import type { DatosComparados } from "./comparado";
import { Cifra, DefinicionDeTrama, NotasDelComparado, textoDeCifra } from "./piezas";
import { SIN_CIFRA } from "./escrituraDeCelda";
import { interaccionDelComparado, Lista } from "./PuntosPorGrupo";
import type { Reparto } from "./reparto/reparto";
import "./comparado.css";
import "./cifras.css";
import "./puntos.css";

export type CifrasPorGrupoProps = BloqueProps & {
  datos: DatosComparados;
  cifras: Cifras;
  /** El gráfico sin comparar: su frase (hallazgo), sus decimales y el rótulo de su cifra. */
  original: Bloque;
  forma: "cifras" | "lista";
  /** El reparto de la lista entre su barra y su tabla, si lo lleva quien dibuja el bloque; sin él, lo guarda el bloque. */
  reparto?: Reparto | null;
  alReparto?: (r: Reparto) => void;
};

/** La frase del hallazgo con la cifra del Total en su lugar; sin marca de cifra, la cifra y después la frase. */
function Frase({ original, cifra, centro }: { original: Bloque; cifra: string | null; centro: boolean }) {
  const frase = partesDeLaFrase(textoDelAspecto(original.aspecto, "texto"));
  return (
    <p className={`tb-cifras-frase${centro ? " is-centro" : ""}`}>
      {frase.enLinea ? frase.antes : null}
      <Cifra texto={cifra} />
      {frase.enLinea ? frase.despues : frase.despues ? ` ${frase.despues}` : null}
    </p>
  );
}

function TotalYGrupos({ r, datos, cifras, original, decimales, contexto, ia }: { r: Resultado; datos: DatosComparados; cifras: Cifras; original: Bloque; decimales: number; contexto: ContextoDeBloque; ia: Interaccion }) {
  const totalR = datos.resultadoTotal ?? null;
  const hallazgo = original.tipo === "hallazgo";
  const total = totalR && cifras.total ? textoDeCifra(cifras.total, totalR, decimales, contexto) : null;
  const rotulo = totalR ? rotuloDeLaCifra(cifras.total, totalR, tituloDelBloque(original, contexto.rotulos), contexto.base) : null;
  const base = datos.total ? `${datos.total.rotulo}${datos.total.base !== null ? `, ${formatoCasos(datos.total.base)}` : ""}` : null;
  return (
    <div className="tb-cifras-grupo" style={{ "--tb-g": cifras.grupos.length } as CSSProperties} data-qa-geometry-group="comparado-cifras" data-qa-geometry-contract="equal" data-qa-geometry-member=".tb-cifras-grupo-celda">
      {total ? (
        <div className="tb-cifras-grupo-total">
          {hallazgo ? (
            <Frase original={original} cifra={total.texto} centro />
          ) : (
            <>
              {rotulo ? <span className="tb-cifras-grupo-rot">{rotulo}</span> : null}
              <b className="tb-cifras-grupo-total-num">
                <Cifra texto={total.texto} lector={total.lector} />
              </b>
            </>
          )}
          {base ? <small className="tb-cifras-grupo-base">{base}</small> : null}
        </div>
      ) : null}
      <ol className="tb-cifras-grupo-fila">
        {cifras.grupos.map(({ grupo: s, celda: c }, j) => {
          const t = textoDeCifra(c, r, decimales, contexto);
          const marca = c ? ia.marca({ celda: { ...c, etiqueta: s.etiqueta }, resultado: r, categoria: categoriaDe(ia, c.codigo) }, true) : {};
          return (
            <li
              key={s.codigo}
              className={`tb-cifras-grupo-celda${s.chica ? " is-chica" : ""}${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`}
              style={tonoSegmento(contexto, ia.segmento, s.codigo, j)}
              title={t.causa ?? tituloDeGrupo(s)}
            >
              <i className="tb-cifras-grupo-filete" aria-hidden="true" />
              <b className={`tb-cifras-grupo-num${t.publicada ? "" : " is-sin"}`} {...marca}>
                <Cifra texto={t.texto} lector={t.lector} />
              </b>
              <span className="tb-cifras-grupo-nombre">{s.etiqueta}</span>
              {s.base !== null ? <small className={`tb-cifras-grupo-casos${s.chica ? " tb-comparado-chica-casos" : ""}`}>{formatoCasos(s.base)}</small> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Las cifras en una tabla para el lector de pantalla: el Total y cada grupo. */
function equivalente(r: Resultado, datos: DatosComparados, cifras: Cifras, decimales: number, contexto: ContextoDeBloque) {
  const totalR = datos.resultadoTotal ?? null;
  const total = datos.total ? [encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base })] : [];
  const fila = [
    "Cifra",
    ...(datos.total ? [totalR && cifras.total ? textoDeCifra(cifras.total, totalR, decimales, contexto).lector : SIN_CIFRA] : []),
    ...cifras.grupos.map(({ celda }) => textoDeCifra(celda, r, decimales, contexto).lector),
  ];
  return { columnas: ["", ...total, ...cifras.grupos.map(({ grupo }) => encabezadoDeGrupo(grupo))], filas: [fila] };
}

export function CifrasPorGrupo({ bloque, carga, contexto, resaltado, alResaltar, datos, cifras, original, forma, reparto, alReparto }: CifrasPorGrupoProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
  const decimales = decimalesDeLaCifra(original, datos.resultadoTotal ?? r);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          // Con partes, la base y las celdas viajan en cada parte: la situación se decide sobre ellas.
          const sinCifra = resultadoSinCifra(res);
          if (sinCifra) return <EstadoSinCifra titulo={tituloSinCifra(sinCifra)} causa={causaDelResultado(sinCifra, contexto.minimo)} />;
          const eq = equivalente(res, datos, cifras, decimales, contexto);
          const totalR = datos.resultadoTotal ?? null;
          return (
            <>
              <DefinicionDeTrama id={trama} />
              {forma === "cifras" ? (
                <TotalYGrupos r={res} datos={datos} cifras={cifras} original={original} decimales={decimales} contexto={contexto} ia={ia} />
              ) : (
                <div className="tb-cifras-lista">
                  {original.tipo === "hallazgo" && totalR && cifras.total ? <Frase original={original} cifra={textoDeCifra(cifras.total, totalR, decimales, contexto).texto} centro={false} /> : null}
                  <Lista r={res} datos={datos} cifras={cifras} decimales={decimales} contexto={contexto} ia={ia} trama={trama} reparto={reparto} alReparto={alReparto} />
                </div>
              )}
              <NotasDelComparado datos={datos} contexto={contexto} trama />
              <TablaEquivalente titulo="Cifras del gráfico comparado" columnas={eq.columnas} filas={eq.filas} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
