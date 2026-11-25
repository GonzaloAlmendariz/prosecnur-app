/**
 * Hallazgo: una frase con una cifra viva, enlazada a un dato del tablero que
 * cambia con el filtro (prototipo aprobado, `bloques.js`, `hallazgo`;
 * `22-v15-lec-hallazgo-conteo`).
 *
 * La cifra es la de una Cifra destacada (misma consulta y misma elección de
 * celda: `aspecto.codigo`, una agrupación o el promedio) y se escribe en
 * grande; la frase es `aspecto.texto`. Si la frase lleva `{cifra}`, la cifra va
 * en ese lugar, dentro del texto. Con base de 5 a 29 la cifra pasa a conteo
 * ("19 de 22 casos"); sin cifra, la frase no se muestra sola: el bloque dice
 * "Sin cifra" y su causa, para que el texto no afirme algo sin dato. Toda
 * cifra declara su base al pie. No calcula nada.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { leerFormato } from "../modelo/formatoBloque";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueMarco, codigoDelAspecto, segunCarga, textoDelAspecto } from "./BloqueMarco";
import { avisoDeConteos } from "./causas";
import { CifraQueCuenta } from "./animacion/CifraQueCuenta";
import { celdaPorCodigo, decimalesDeLaCifra, vistaDeCelda } from "./Cifra";
import { baseDelTotal } from "./CifraSuelta";
import { EstadoPorCompletar, EstadoSinCifra, EstadoVacio } from "./estados";
import { comparaConTotal } from "./marcas/MarcaTotal";
import { formatoDiferencia } from "../modelo/formato";

export const MARCA_DE_CIFRA = "{cifra}";

/** La frase partida por la marca de la cifra: antes y después. Sin marca, la cifra va arriba y la frase debajo. */
export function partesDeLaFrase(texto: string | null): { antes: string; despues: string; enLinea: boolean } {
  const t = texto ?? "";
  const i = t.indexOf(MARCA_DE_CIFRA);
  if (i < 0) return { antes: "", despues: t, enLinea: false };
  return { antes: t.slice(0, i), despues: t.slice(i + MARCA_DE_CIFRA.length), enLinea: true };
}

export function Hallazgo({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const frase = partesDeLaFrase(textoDelAspecto(bloque.aspecto, "texto"));
  const celda = r ? celdaPorCodigo(r, codigoDelAspecto(bloque), contexto.minimo) : undefined;
  const vista = r ? vistaDeCelda(celda, r, decimalesDeLaCifra(bloque, r), contexto, codigoDelAspecto(bloque) === null) : null;
  const comparar = !!r && comparaConTotal(!!bloque.consulta?.comparar_total, r.corte) && vista?.tipo === "cifra" && celda?.diferencia !== null && celda?.diferencia !== undefined;
  const escala = r?.medida === "conteo" ? "conteo" : r?.medida === "promedio" || r?.medida === "media" ? "media" : "proporcion";
  const pie =
    vista && vista.tipo !== "sin"
      ? [vista.base, comparar && celda ? `${formatoDiferencia(celda.diferencia, escala, leerFormato(bloque.aspecto).decimales)} frente al total del estudio${baseDelTotal(r!)}` : ""]
          .filter(Boolean)
          .join(". ")
      : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} aviso={r && vista?.tipo === "conteo" ? avisoDeConteos(r) : null} pie={pie} avisos={r?.avisos}>
      {segunCarga(
        carga,
        () => {
          if (!r || !vista) return <EstadoPorCompletar titulo="Sin cifra enlazada" instruccion="Elige en el panel la pregunta de la que sale la cifra." modo={contexto.modo} />;
          if (vista.tipo === "sin") return <EstadoSinCifra titulo={vista.titulo} causa={vista.causa} />;
          const numero =
            vista.tipo === "cifra" ? (
              <CifraQueCuenta valor={vista.valor} formato={vista.formatear} sinValor={vista.texto} reducido={contexto.movimientoReducido} />
            ) : (
              `${vista.n} ${vista.de}`
            );
          const cifra = <strong className={`tb-hallazgo-cifra${vista.tipo === "conteo" ? " is-conteo" : ""}`}>{numero}</strong>;
          const opcion = opcionDelHallazgo(celda, r, codigoDelAspecto(bloque) !== null);
          const deLaOpcion = opcion ? <span className="tb-hallazgo-opcion">{opcion}</span> : null;
          return frase.enLinea ? (
            <>
              <p className="tb-hallazgo is-en-linea">
                {frase.antes}
                {cifra}
                {frase.despues}
              </p>
              {deLaOpcion}
            </>
          ) : (
            <div className="tb-hallazgo">
              {cifra}
              {deLaOpcion}
              {frase.despues ? <p title={frase.despues}>{frase.despues}</p> : null}
            </div>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

/**
 * La opción de la que es la cifra, para escribirla junto a ella: un porcentaje nunca va sin decir de qué respuesta es.
 * Sin opción elegida, el bloque muestra la respuesta con más casos y lo dice ("Respuesta más frecuente: De acuerdo").
 * Un conteo y un promedio no son de una opción: `null`.
 */
export function opcionDelHallazgo(celda: Celda | undefined, r: Resultado, elegida: boolean): string | null {
  if (!celda || r.medida === "conteo" || r.medida === "media" || r.medida === "promedio") return null;
  const etiqueta = celda.etiqueta?.trim();
  if (!etiqueta) return null;
  return elegida ? etiqueta : `Respuesta más frecuente: ${etiqueta}`;
}

/** ¿El bloque tiene una frase escrita? */
export function tieneFrase(b: Bloque): boolean {
  return textoDelAspecto(b.aspecto, "texto") !== null;
}
