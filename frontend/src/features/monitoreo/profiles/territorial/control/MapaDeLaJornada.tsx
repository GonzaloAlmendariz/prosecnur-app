import { useCallback, useMemo, useRef, type ReactNode } from "react";
import type { EncuadreLienzo, UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { franjasDistrito } from "../../../../hojasRuta/mapa/territorio/dibujoVistaDistrito";
import { rotuloDeSexo } from "../avance/fichaUmpModel";
import { LienzoMonitoreo, type PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import { cajaQueAbarca, conMargen, proyectarPunto } from "../lienzo/geometria";
import { dibujarTramos, type AnimacionDeLlegadas, type MarcadorDeCaso } from "../recorrido/dibujoRecorrido";
import { formaDeCaso } from "../recorrido/modeloRecorrido";
import {
  cajaEnPantalla,
  cajasDeMarcadores,
  dibujarManzanasTrabajadas,
  dibujarMarcadoresDeLaJornada,
  dibujarRotulosDeManzana,
  leerColoresDeDistancia,
  ponerCifraSobreLaLinea,
  rotulosEnPantalla,
  trazarLineaAlBorde,
  ubicarMarcadoresDeLaJornada,
  type LineaEnPantalla,
} from "./dibujoJornada";
import {
  bordeMasCercano,
  cajaDeLaJornada,
  gruposPorManzana,
  rotuloCortoDeManzana,
  textoDeDistancia,
  tramosSeguidos,
  vecinosDelCamino,
  zonaDeFlechas,
  zonaLibre,
} from "./gpsJornadaModel";
import { aCajaDelLienzo, cajasDeSegmento, colocarRotulos, type CajaOcupada } from "./rotulosDeManzana";
import { ROTULO_DE_TRAMO, type FormularioDelRecorrido, type MarcaDeGps, type TramoDeDistancia } from "./recorridoModel";
import { claveDeManzana, type CartografiaDeManzanas } from "./useCartografiaDeManzanas";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";

const TRAMOS: readonly TramoDeDistancia[] = ["cerca", "revision", "lejos", "impreciso", "sin-medir", "sin-gps"];
const LEYENDA_DE_TRAMO: Record<TramoDeDistancia, string> = {
  cerca: `${ROTULO_DE_TRAMO.cerca} de su manzana`,
  revision: ROTULO_DE_TRAMO.revision,
  lejos: ROTULO_DE_TRAMO.lejos,
  impreciso: "GPS impreciso (precisión mayor que la distancia)",
  "sin-medir": "Con GPS, sin medir",
  "sin-gps": ROTULO_DE_TRAMO["sin-gps"],
};
/** N49: por cuotas no hay manzana: la leyenda dice sólo si el formulario trae GPS. */
const TRAMOS_POR_CUOTAS: readonly TramoDeDistancia[] = ["sin-medir", "sin-gps"];
const LEYENDA_POR_CUOTAS: Partial<Record<TramoDeDistancia, string>> = { "sin-medir": "Con GPS", "sin-gps": ROTULO_DE_TRAMO["sin-gps"] };

/**
 * El mapa de Control › GPS de la jornada sobre el lienzo de Monitoreo: las
 * manzanas que trabajó ese día con su rótulo, el camino entre formularios
 * seguidos de la misma UMP, un marcador por formulario (forma por sexo, color
 * por distancia a la manzana de su UMP) y, para el elegido, la línea al borde
 * de su manzana con la distancia.
 */
export function MapaDeLaJornada({
  ariaLabel,
  formularios,
  llegados,
  marcas,
  cartografia,
  elegido,
  animacion,
  claveDeJornada,
  vuelta,
  irA,
  onElegir,
  onIr,
  alPintar,
}: {
  ariaLabel: string;
  /** Los formularios del día, en orden de hora. */
  formularios: readonly FormularioDelRecorrido[];
  /** En la reproducción, los que ya llegaron; `null` con la jornada completa. */
  llegados: ReadonlySet<string> | null;
  marcas: ReadonlyMap<string, MarcaDeGps>;
  cartografia: CartografiaDeManzanas;
  elegido: string | null;
  animacion: AnimacionDeLlegadas;
  /** Encuestador y día: al cambiar, la cámara vuelve a encuadrar la jornada. */
  claveDeJornada: string;
  /** Sube al terminar la reproducción: la cámara vuelve a la jornada. */
  vuelta: number;
  irA: { caja: Caja; clave: string } | null;
  onElegir: (id: string) => void;
  onIr: (formulario: FormularioDelRecorrido) => void;
  alPintar?: (util: UtilLienzo) => void;
}) {
  const porCuotas = useEnvioPorCuotas();
  const { manzanas, piezas } = cartografia;
  const puntos = useMemo(
    () => new Map(formularios.flatMap((formulario) => {
      const punto = proyectarPunto(formulario.lon, formulario.lat);
      return punto ? [[formulario.id, punto] as const] : [];
    })),
    [formularios],
  );
  const trabajadas = useMemo(() => gruposPorManzana(formularios).flatMap((grupo) => {
    const pieza = grupo.idManzana ? manzanas.get(claveDeManzana(grupo.idManzana)) : undefined;
    return pieza ? [{ grupo, pieza }] : [];
  }), [formularios, manzanas]);

  const cajaDeJornada = useMemo(
    () => cajaDeLaJornada(trabajadas.map((item) => item.pieza.caja), formularios.map((formulario) => ({ punto: puntos.get(formulario.id) ?? null, distanciaM: formulario.distanciaM }))),
    [formularios, puntos, trabajadas],
  );
  const encuadre = useMemo((): EncuadreLienzo | null => {
    const franjas = franjasDistrito();
    const cuantas = trabajadas.length;
    if (irA) return { caja: irA.caja, clave: irA.clave, pad: 0.2, franjas };
    return cajaDeJornada ? { caja: cajaDeJornada, clave: `jornada:${claveDeJornada}:${cuantas}:${vuelta}`, pad: 0.14, franjas } : null;
  }, [cajaDeJornada, claveDeJornada, irA, trabajadas.length, vuelta]);
  // La cámara no se aleja más allá del distrito y de todo lo del día, con 400 m de aire.
  const limite = useMemo((): { caja: Caja; pad: number } | null => {
    const caja = cajaQueAbarca([...piezas.map((distrito) => distrito.caja), ...(cajaDeJornada ? [cajaDeJornada] : [])], [...puntos.values()]);
    return caja ? { caja: conMargen(caja, 400), pad: 0.05 } : null;
  }, [cajaDeJornada, piezas, puntos]);

  const coloresDeDistancia = useRef<Record<TramoDeDistancia, string> | null>(null);
  const colorDe = useCallback((tramo: TramoDeDistancia) => (coloresDeDistancia.current ??= leerColoresDeDistancia())[tramo], []);

  const mundo = useCallback((ctx: CanvasRenderingContext2D, util: UtilLienzo, colores: ColoresDelRecorrido) => {
    dibujarManzanasTrabajadas(ctx, util, colores, trabajadas.map((item) => item.pieza));
  }, [trabajadas]);

  const encima = useCallback((ctx: CanvasRenderingContext2D, pincel: PincelDelLienzo) => {
    const { colores, util } = pincel;
    const visibles = llegados ? formularios.filter((formulario) => llegados.has(formulario.id)) : formularios;
    const seguidos = tramosSeguidos(visibles, marcas);
    // La flecha de un formulario fuera de la vista va sobre el tramo que se dibuja con su vecino, no desde el centro.
    const vecinos = vecinosDelCamino(seguidos);
    const tramos = seguidos.map((tramo) => ({
      color: colores.ump.completa,
      puntos: tramo.flatMap((formulario) => {
        const punto = puntos.get(formulario.id);
        return punto ? [{ id: formulario.id, x: punto[0], y: punto[1] }] : [];
      }),
    }));
    dibujarTramos(ctx, pincel, tramos, animacion);
    const ocupadas: CajaOcupada[] = tramos.flatMap((tramo) => tramo.puntos.slice(1).flatMap((punto, i) => {
      const [x0, y0] = util.aPantalla(tramo.puntos[i].x, tramo.puntos[i].y);
      const [x1, y1] = util.aPantalla(punto.x, punto.y);
      return cajasDeSegmento(x0, y0, x1, y1);
    }));

    // El elegido: línea punteada al borde más cercano de SU manzana, con la cifra del motor. Si el punto queda fuera
    // de la vista, su flecha va donde la línea sale del mapa (`anclas`).
    const zona = zonaLibre(util.tamano.w, util.tamano.h, util.libreAbajo);
    const anclas = new Map<string, readonly [number, number]>();
    const sel = visibles.find((formulario) => formulario.id === elegido);
    const puntoSel = sel ? puntos.get(sel.id) : undefined;
    const manzanaSel = sel?.idManzana ? manzanas.get(claveDeManzana(sel.idManzana)) : undefined;
    let lineaSel: { linea: LineaEnPantalla; texto: string } | null = null;
    if (sel && puntoSel && manzanaSel && sel.distanciaM != null && sel.distanciaM > 0 && sel.origenDeDistancia === "propia") {
      const borde = bordeMasCercano(manzanaSel.anillos, puntoSel[0], puntoSel[1]);
      if (borde && borde.d > 0) {
        const linea = trazarLineaAlBorde(ctx, pincel, { desde: puntoSel, hasta: [borde.x, borde.y], color: colorDe(sel.tramo) });
        if (linea) {
          anclas.set(sel.id, util.aPantalla(borde.x, borde.y));
          lineaSel = { linea, texto: textoDeDistancia(sel.distanciaM) };
        }
      }
    }

    const marcadores: MarcadorDeCaso[] = visibles.flatMap((formulario) => {
      const punto = puntos.get(formulario.id);
      if (!punto) return [];
      return [{
        id: formulario.id,
        numero: formulario.orden,
        x: punto[0],
        y: punto[1],
        color: colorDe(formulario.tramo),
        forma: formaDeCaso({ sexo: formulario.sexo }),
        rotulo: porCuotas
          ? `${formulario.orden}. ${formulario.hora || "Sin hora"}`
          : `${formulario.orden}. ${formulario.hora || "Sin hora"}, ${rotuloCortoDeManzana(formulario)}, ${formulario.distanciaM == null ? "sin medir la distancia" : `a ${textoDeDistancia(formulario.distanciaM)} de la manzana de su UMP`}`,
        elegir: () => onElegir(formulario.id),
        ir: () => onIr(formulario),
        vecinos: vecinos.get(formulario.id),
      }];
    });
    const ubicados = ubicarMarcadoresDeLaJornada(util, marcadores, anclas);
    const cajasDeLosMarcadores = cajasDeMarcadores(ubicados);

    // La cifra de la línea va sobre la línea, en el primer punto libre de marcadores, del camino y de las franjas; la
    // línea entra después en lo ocupado para que los rótulos de manzana no la crucen.
    let cifraSel: CajaOcupada | null = null;
    if (lineaSel) {
      cifraSel = ponerCifraSobreLaLinea(ctx, colores, lineaSel.linea, { texto: lineaSel.texto, zona: zonaDeFlechas(zona), ocupadas: [...ocupadas, ...cajasDeLosMarcadores] });
      ocupadas.push(...lineaSel.linea.cajas, ...(cifraSel ? [cifraSel] : []));
    }

    // Los rótulos de manzana esquivan marcadores, tramos y la línea al borde; van debajo de los marcadores.
    const rotulos = colocarRotulos(
      rotulosEnPantalla(ctx, pincel, trabajadas.map(({ grupo, pieza }) => ({ caja: pieza.caja, texto: grupo.rotulo }))),
      [...ocupadas, ...cajasDeLosMarcadores],
      zona,
    );
    dibujarRotulosDeManzana(ctx, colores, rotulos);
    // Los nombres de las calles esquivan los rótulos de manzana y las líneas (los marcadores ya van con `registrar`).
    for (const caja of [...ocupadas, ...rotulos.map((rotulo) => rotulo.caja)]) pincel.ocupar(aCajaDelLienzo(caja));
    // La tarjeta emergente no tapa la manzana de su formulario, su rótulo, la cifra ni los marcadores.
    const manzanasEnPantalla = trabajadas.map(({ grupo, pieza }, indice) => ({
      caja: cajaEnPantalla(util, pieza.caja),
      rotulo: rotulos[indice]?.caja ?? null,
      ids: new Set(grupo.formularios.map((formulario) => formulario.id)),
    }));
    dibujarMarcadoresDeLaJornada(ctx, pincel, ubicados, elegido, animacion, {
      zona,
      manzanas: manzanasEnPantalla,
      cifra: cifraSel,
      linea: lineaSel && sel ? { id: sel.id, cajas: lineaSel.linea.cajas } : null,
    });
  }, [animacion, colorDe, elegido, formularios, llegados, manzanas, marcas, onElegir, onIr, porCuotas, puntos, trabajadas]);

  const conSexo = formularios.some((formulario) => rotuloDeSexo(formulario.sexo) !== "Sin dato");
  const leyenda: ReactNode = (
    <>
      {porCuotas
        ? TRAMOS_POR_CUOTAS.map((tramo) => <span key={tramo}><i className={`mon-gpsj-muestra is-${tramo}`} />{LEYENDA_POR_CUOTAS[tramo]}</span>)
        : TRAMOS.filter((tramo) => (tramo !== "sin-medir" && tramo !== "impreciso") || formularios.some((f) => f.tramo === tramo)).map((tramo) => <span key={tramo}><i className={`mon-gpsj-muestra is-${tramo}`} />{LEYENDA_DE_TRAMO[tramo]}</span>)}
      {conSexo ? (
        <>
          <span><i className="mon-rgps-muestra is-forma-cuadro" />Hombre</span>
          <span><i className="mon-rgps-muestra is-forma-circulo" />Mujer</span>
        </>
      ) : null}
    </>
  );

  return (
    <LienzoMonitoreo
      ariaLabel={ariaLabel}
      piezas={piezas}
      encuadre={encuadre}
      limite={limite}
      dibujarMundo={mundo}
      dibujarEncima={encima}
      leyenda={leyenda}
      alPintar={alPintar}
    />
  );
}
