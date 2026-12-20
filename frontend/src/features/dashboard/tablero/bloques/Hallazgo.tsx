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
 *
 * La opción es fija (revisión metodológica del 2026-11-24, M8, `opcionDeLaCifra.ts`): la frase escrita no cambia con
 * el filtro y la cifra tampoco salta a otra respuesta. Sin opción guardada, la más frecuente del total sin el filtro,
 * nombrada; en el editor el bloque dice que le falta fijarla.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { leerFormato } from "../modelo/formatoBloque";
import type { Bloque } from "../modelo/tipos";
import { BloqueMarco, codigoDelAspecto, segunCarga, textoDelAspecto } from "./BloqueMarco";
import { avisoDeConteos } from "./causas";
import { CifraContada } from "./animacion/CifraQueCuenta";
import { useCifraConSuBase } from "./animacion/useCifraQueCuenta";
import { AVISO_FALTA_FIJAR, decimalesDeLaCifra, rotuloDeLaOpcion, vistaDeCelda } from "./Cifra";
import { celdaDeLaOpcion, opcionDeLaCifra } from "./opcionDeLaCifra";
import { baseDelTotal } from "./CifraSuelta";
import { EstadoPorCompletar, EstadoSinCifra, EstadoVacio } from "./estados";
import { comparaConTotal } from "./marcas/MarcaTotal";
import { formatoDiferencia } from "../modelo/formato";
import { esMedidaNumerica } from "../modelo/medidaNumerica";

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
  const opcion = r ? opcionDeLaCifra(bloque, r, contexto) : null;
  const celda = r && opcion ? celdaDeLaOpcion(r, opcion) : undefined;
  const vista = r ? vistaDeCelda(celda, r, decimalesDeLaCifra(bloque, r), contexto, false, opcion?.tipo === "sin_opcion" ? opcion.causa : null) : null;
  const faltaFijar = contexto.modo === "editor" && codigoDelAspecto(bloque) === null && (r?.medida === "frecuencia" || r?.medida === "multiple");
  const comparar = !!r && comparaConTotal(!!bloque.consulta?.comparar_total, r.corte) && vista?.tipo === "cifra" && celda?.diferencia !== null && celda?.diferencia !== undefined;
  const escala = r?.medida === "conteo" ? "conteo" : r?.medida === "promedio" || esMedidaNumerica(r?.medida) ? "media" : "proporcion";
  const pie =
    vista && vista.tipo !== "sin"
      ? [vista.base, comparar && celda ? `${formatoDiferencia(celda.diferencia, escala, leerFormato(bloque.aspecto).decimales)} frente al total del estudio${baseDelTotal(r!)}` : ""]
          .filter(Boolean)
          .join(". ")
      : null;
  // La cifra cuenta hacia su valor nuevo y la base del pie cambia en el cuadro en que llega (Q13).
  const cuenta = useCifraConSuBase(vista?.tipo === "cifra" ? vista.valor : null, pie, contexto.movimientoReducido, vista?.tipo === "cifra" ? vista.formatear : undefined);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} aviso={r && vista?.tipo === "conteo" ? avisoDeConteos(r) : faltaFijar ? AVISO_FALTA_FIJAR : null} pie={cuenta.junto} avisos={r?.avisos}>
      {segunCarga(
        carga,
        () => {
          if (!r || !vista) return <EstadoPorCompletar titulo="Sin cifra enlazada" instruccion="La pregunta de la que sale la cifra se elige en el panel." modo={contexto.modo} />;
          if (vista.tipo === "sin") return <EstadoSinCifra titulo={vista.titulo} causa={vista.causa} />;
          const numero =
            vista.tipo === "cifra" ? (
              <CifraContada valor={vista.valor} mostrado={cuenta.mostrado} formato={vista.formatear} sinValor={vista.texto} />
            ) : (
              `${vista.n} ${vista.de}`
            );
          const cifra = <strong className={`tb-hallazgo-cifra${vista.tipo === "conteo" ? " is-conteo" : ""}`}>{numero}</strong>;
          // Un porcentaje nunca va sin decir de qué respuesta es; la opción fijada se nombra aunque repita el título.
          const nombre = opcion && opcion.tipo !== "medida" ? rotuloDeLaOpcion(opcion, bloque, r, "", contexto) : null;
          const deLaOpcion = nombre ? <span className="tb-hallazgo-opcion">{nombre}</span> : null;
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

/** ¿El bloque tiene una frase escrita? */
export function tieneFrase(b: Bloque): boolean {
  return textoDelAspecto(b.aspecto, "texto") !== null;
}
