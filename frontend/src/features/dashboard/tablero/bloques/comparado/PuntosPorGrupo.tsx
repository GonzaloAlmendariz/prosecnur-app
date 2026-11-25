/**
 * Puntos y lista de un gráfico comparado (tanda 3 del diseño de comparar gráficos; prototipo `dibujo-barras.js`,
 * `D.puntos` y `D.lista`, captura `01-hoja-barras.png`):
 *
 * - **Puntos** (barras, múltiple y ranking con 4 o 5 grupos): una fila por respuesta con un eje de 0 al techo, un punto
 *   por grupo con su color y su forma, unidos por un hilo gris, y la raya del Total. A la derecha, una columna de
 *   cifras por grupo con su nombre, su forma y sus casos arriba, y la del Total en tenue.
 * - **Lista** (una cifra con 5 grupos o más): una fila por grupo con su nombre y sus casos, una barra (o un punto en la
 *   escala entera, en un promedio) en un solo tono, la cifra a la derecha y la línea del Total con su rótulo arriba.
 *
 * Siempre a la vista (sección 3.3): los casos de cada grupo, el Total, la base pequeña con trama y sus casos en aviso.
 * Las filas se reparten el alto de la caja hasta un tope, como en el prototipo. Los puntos y la lista se reparten el
 * ancho con su tabla (`reparto/`): Gráfico, Ambos o Tabla, con un divisor que se arrastra. No calcula ninguna cifra.
 */

import { useId } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { encabezadoDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, leyendaDeFilasSinCifra, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import type { Interaccion } from "../Cruce";
import { useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "../estados";
import { TablaEquivalente } from "../Tabla";
import { celdaDe, type DatosComparados } from "./comparado";
import { DefinicionDeTrama, NotasDelComparado, textoDeCifra } from "./piezas";
import { cifraDeFila, PuntosRepartidos } from "./reparto/PuntosRepartidos";
import type { Reparto } from "./reparto/reparto";
import "./comparado.css";
import "./puntos.css";

export { Lista, type ListaProps } from "./reparto/ListaRepartida";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

/** Lo que cada marca necesita para el detalle y el resaltado (como en `CruceComparado.tsx`). */
export function interaccionDelComparado(bloque: BloqueProps["bloque"], resaltado: BloqueProps["resaltado"], alResaltar: BloqueProps["alResaltar"], marca: Interaccion["marca"]): Interaccion {
  return { variable: bloque.consulta?.variables[0] ?? null, segmento: bloque.consulta?.cruce ?? null, resaltado, puedeResaltar: !!alResaltar, marca };
}

/** Las cifras de los puntos en una tabla para el lector de pantalla: el Total y cada grupo. */
function equivalenteDePuntos(r: Resultado, datos: DatosComparados, contexto: ContextoDeBloque) {
  const fmt = cifraDeFila(datos);
  const texto = (c: Celda | null | undefined) => (publicable(c) ? fmt(c.valor) : (textoDeCifra(c ?? undefined, r, 1, contexto).texto ?? "sin cifra"));
  const filas = datos.filas.map((f) => [f.etiqueta, ...(datos.total ? [texto(f.total)] : []), ...datos.grupos.map((s) => texto(celdaDe(r, f.codigo, s.codigo, f.etiqueta)))]);
  const total = datos.total ? [encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base })] : [];
  return { columnas: ["Opción", ...total, ...datos.grupos.map(encabezadoDeGrupo)], filas };
}

/**
 * `r`: las celdas que se comparan cuando no son las del resultado (una batería: las de su indicador por pregunta).
 * `reparto` y `alReparto`: el reparto entre gráfico y tabla, si lo lleva quien dibuja el bloque (las fichas, la esfera,
 * la dirección); sin ellos, el bloque lo guarda él mismo.
 */
export type PuntosPorGrupoProps = BloqueProps & { datos: DatosComparados; r?: Resultado; reparto?: Reparto | null; alReparto?: (r: Reparto) => void };

/** El bloque comparado en puntos: el marco del bloque, los puntos, sus notas y la tabla equivalente. */
export function PuntosPorGrupo({ bloque, carga, contexto, resaltado, alResaltar, datos, r: propio, reparto, alReparto }: PuntosPorGrupoProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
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
          const eq = equivalenteDePuntos(res, datos, contexto);
          return (
            <>
              <DefinicionDeTrama id={trama} />
              <PuntosRepartidos r={res} datos={datos} contexto={contexto} ia={ia} trama={trama} reparto={reparto} alReparto={alReparto} />
              <NotasDelComparado datos={datos} contexto={contexto} trama />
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

