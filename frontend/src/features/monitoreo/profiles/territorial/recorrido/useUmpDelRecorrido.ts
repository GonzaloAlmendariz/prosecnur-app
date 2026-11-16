import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import { fmt } from "../rotulos";
import { aplicadoresEnOrden, casosDeLaVista, esReemplazo, vistasDisponibles, type VistaDeManzana } from "../avance/exploracionModel";
import { construirFichaDeUmp, rotuloDeSexo } from "../avance/fichaUmpModel";
import { construirHistoriaDeUmp } from "../avance/historiaUmpModel";
import type { FilaDeUmpAvance } from "../avance/umpsModel";
import { RegistroDeLlegadas } from "../lienzo/animacion";
import {
  cajaConLugarParaTarjeta,
  cajaDeJornada,
  cajaParaSeguir,
  claveDeJornada,
  debeSeguir,
  hayLugarParaTarjeta,
  VUELTA_AL_ENCUADRE_MS,
} from "../lienzo/camaraQueAcompana";
import { RESERVA_DE_BORDES, reservaMedida } from "../lienzo/separar";
import { franjasMedidas, PAD_DE_SEGUIR } from "./encuadreDelNivel";
import { planearTarjeta } from "./lugarDeLaTarjeta";
import { MemoriaDelLienzo } from "../lienzo/memoriaDelLienzo";
import { encuadre } from "../../../../hojasRuta/mapa/lienzo/camara";
import { leerColoresDelRecorrido } from "../lienzo/colores";
import { cajaQueAbarca, proyectarPunto } from "../lienzo/geometria";
import { SALIDA_DE_TARJETA_MS, type DatosDeTarjeta } from "../lienzo/tarjetaEmergente";
import type { AnimacionDeLlegadas } from "./dibujoRecorrido";
import { construirHistoriaDelRecorrido, subsanacionesCedidas } from "./historia/modeloHistoria";
import type { UmpEnElMapa } from "./MapaDelRecorrido";
import {
  ROTULO_DE_ESTADO_EN_CAPA,
  casosHasta,
  cuandoDeCaso,
  cuentaParaLaCuota,
  estadoEnCapa,
  formaDeCaso,
  grupoDeEdad,
  gruposDeEdad,
  horaDeCaso,
  textoDeMetros,
} from "./modeloRecorrido";
import { cuotaReconstruida } from "./reproduccion/cuotaReconstruida";
import { indiceDe, useReproduccion } from "./reproduccion/useReproduccion";
import { useRecorrido } from "./store";
import { useCasosDelRecorrido } from "./useCasosDelRecorrido";

/** La vista con la que abre una UMP: la de su manzana en uso, o las dos si hay formularios en ambas. */
function vistaInicial(vistas: readonly VistaDeManzana[], enUsoReemplazo: boolean): VistaDeManzana {
  if (vistas.length > 1) return enUsoReemplazo ? "reemplazo" : "ambas";
  return vistas[0] ?? "titular";
}

/**
 * El nivel UMP de Recorrido por GPS: ficha, casos con GPS, vista de manzana,
 * Historia, reproducción y la cámara que la acompaña. Todo lo que el mapa, el
 * lateral y la Historia leen sale de aquí, con una sola cifra por dato: la
 * distancia y la hora vienen del motor (`distancia_propia_m`, `hora_24`).
 */
export function useUmpDelRecorrido({
  avance,
  validacion,
  fila,
  formularioPedido = null,
  manzanasEnUso,
}: {
  avance: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
  fila: FilaDeUmpAvance | null;
  /** El formulario que pide la dirección (`foco=<UMP>:<id>`): queda elegido y la cámara va a él. */
  formularioPedido?: string | null;
  /** La caja de la manzana en uso de la UMP, para volver a ella desde una flecha. */
  manzanasEnUso: ReadonlyArray<readonly [number, number, number, number]>;
}) {
  const umpActual = fila?.ump ?? null;
  const vistaPedida = useRecorrido((estado) => estado.vista);
  const setVista = useRecorrido((estado) => estado.setVista);
  const solo = useRecorrido((estado) => estado.soloLosQueCuentan);
  const casoPedido = useRecorrido((estado) => estado.caso);
  const setCaso = useRecorrido((estado) => estado.setCaso);
  const entrarAUmp = useRecorrido((estado) => estado.entrarAUmp);
  // Al entrar a otra UMP se limpia lo elegido, salvo el formulario que pide la dirección.
  const pedidoRef = useRef(formularioPedido);
  pedidoRef.current = formularioPedido;
  useEffect(() => {
    if (umpActual) entrarAUmp(pedidoRef.current);
  }, [entrarAUmp, umpActual]);

  const [irA, setIrA] = useState<UmpEnElMapa["irA"]>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => setIrA(null), [umpActual]);

  const ficha = useMemo(() => (umpActual ? construirFichaDeUmp(avance, validacion, umpActual) : null), [avance, umpActual, validacion]);
  const historia = useMemo(() => (umpActual ? construirHistoriaDeUmp(avance, validacion, umpActual) : null), [avance, umpActual, validacion]);
  // Una petición por UMP y corte, aunque el efecto corra varias veces (`casosDeUmpEnCache`).
  const estadoDeCasos = useCasosDelRecorrido(umpActual, avance?.generated_at ?? "");
  // La hora de Lima en 24 h del motor; la conversión propia queda de respaldo para un motor anterior.
  const casos = useMemo(
    (): CasoDeUmpConGps[] => (estadoDeCasos.tipo === "listo"
      ? estadoDeCasos.datos.casos.map((caso) => ({ ...caso, hora: caso.hora24 || horaDeCaso(caso.hora) || caso.hora }))
      : []),
    [estadoDeCasos],
  );
  const casosPorId = useMemo(() => new Map(casos.map((caso) => [caso.id, caso])), [casos]);
  const vistas = useMemo(() => vistasDisponibles(casos), [casos]);
  const enUsoReemplazo = ficha?.tipo === "Reemplazo";
  const vista = vistaPedida && vistas.includes(vistaPedida) ? vistaPedida : vistaInicial(vistas, enUsoReemplazo);
  const deLaVista = useMemo(() => casosDeLaVista(casos, vista), [casos, vista]);
  const aplicadores = useMemo(() => aplicadoresEnOrden(casos), [casos]);
  const grupos = useMemo(() => gruposDeEdad((ficha?.variables ?? []).find((variable) => variable.nombre === "Edad")?.celdas ?? []), [ficha]);
  // Una sola cifra: la del motor, medida contra la manzana de la UMP del formulario.
  const distancias = useMemo(() => new Map(casos.map((caso) => [caso.id, caso.distanciaPropiaM ?? null])), [casos]);

  // ---------- Reproducción ----------
  const registro = useRef(new RegistroDeLlegadas()).current;
  const memoria = useRef(new MemoriaDelLienzo()).current;
  const ultimoUtil = useRef<UtilLienzo | null>(null);
  const jornadaSeguida = useRef<string | null>(null);
  const vueltaPendiente = useRef<ReturnType<typeof setTimeout> | 0>(0);
  useEffect(() => () => { if (vueltaPendiente.current) clearTimeout(vueltaPendiente.current); }, []);

  const alLlegar = useCallback((indices: number[], animar: boolean) => {
    const ahora = performance.now();
    const llegados = indices.map((indice) => deLaVista[indice]).filter((caso): caso is CasoDeUmpConGps => caso != null);
    const ultimo = llegados.at(-1);
    if (!ultimo) return;
    if (animar) for (const caso of llegados) registro.marcar(caso.id, ahora);
    setCaso(ultimo.id);
    if (!animar) return;
    // La cámara acompaña: otra jornada, o el formulario quedó cerca del borde o fuera de la vista. El que llega
    // entra siempre en el cuadro con su tarjeta, también el lejano (904 m), junto con la manzana de la UMP.
    const punto = proyectarPunto(ultimo.lon, ultimo.lat);
    if (!punto) return;
    const jornada = claveDeJornada(ultimo.fechaIso, ultimo.aplicador);
    const util = ultimoUtil.current;
    const enPantalla = util ? util.aPantalla(punto[0], punto[1]) : null;
    // La franja de abajo es la medida (leyenda, escala y zoom): un formulario bajo la leyenda también se sigue.
    const reserva = util ? reservaMedida(util.tamano.h, util.libreAbajo) : null;
    const margen = { arriba: 70, abajo: Math.max(90, (reserva?.abajo ?? 0) + 24), lados: 60 };
    // La franja donde va la tarjeta, la misma con que la ubica el dibujo: si junto al punto no cabe entera, también
    // se sigue, para que la cámara le haga lugar en vez de dejarla tapando a los demás.
    const zona = util ? { arriba: 56, abajo: reservaMedida(util.tamano.h, util.libreAbajo, { ...RESERVA_DE_BORDES, arriba: 56 }).abajo } : null;
    const franjas = util ? franjasMedidas(util.tamano.h, util.libreAbajo) : null;
    const sinLugar = Boolean(util && enPantalla && zona && !hayLugarParaTarjeta(enPantalla, util.tamano, zona));
    const seguir = sinLugar || debeSeguir({ jornadaPrevia: jornadaSeguida.current, jornada, enPantalla, tamano: util?.tamano ?? null, margen });
    const hasta = deLaVista.indexOf(ultimo);
    let caja: readonly [number, number, number, number] | null = null;
    if (seguir) {
      jornadaSeguida.current = jornada;
      const cercanos = deLaVista.slice(0, hasta)
        .filter((caso) => claveDeJornada(caso.fechaIso, caso.aplicador) === jornada && (caso.distanciaPropiaM ?? 0) <= 400)
        .map((caso) => proyectarPunto(caso.lon, caso.lat))
        .filter((p): p is [number, number] => p != null);
      const abarca = cajaParaSeguir({ manzanas: manzanasEnUso, llegado: punto, jornada: cercanos });
      caja = util && zona && franjas
        ? cajaConLugarParaTarjeta({ caja: abarca, llegado: punto, tamano: util.tamano, pad: PAD_DE_SEGUIR, franjas, zona })
        : abarca;
    }
    // La tarjeta se decide una vez, con la cámara donde va a quedar; si ni la entera ni la compacta caben libres,
    // la cámara se mueve lo justo (también lejos del borde) y, si tampoco, va compacta donde menos tapa.
    if (util && zona && franjas) {
      const otros = deLaVista.slice(0, hasta)
        .filter((caso) => !solo || cuentaParaLaCuota(caso))
        .map((caso) => proyectarPunto(caso.lon, caso.lat))
        .filter((p): p is [number, number] => p != null);
      const plan = planearTarjeta({
        camara: caja ? encuadre(caja, util.tamano, PAD_DE_SEGUIR, 0, franjas) : util.camara,
        tamano: util.tamano,
        pad: PAD_DE_SEGUIR,
        franjas,
        zona,
        llegado: punto,
        otros,
        rotulos: memoria.rotulosRecordados(),
        manzanas: manzanasEnUso,
      });
      if (plan.alcanzable) memoria.fijarTarjeta(ultimo.id, plan.punto[0], plan.punto[1], plan.tarjeta);
      if (plan.caja) caja = plan.caja;
    }
    if (caja) setIrA({ caja, clave: `seguir:${ultimo.id}` });
  }, [deLaVista, manzanasEnUso, memoria, registro, setCaso, solo]);

  const alReiniciar = useCallback(() => {
    registro.limpiar();
    memoria.olvidarTarjeta();
    jornadaSeguida.current = null;
    if (vueltaPendiente.current) clearTimeout(vueltaPendiente.current);
  }, [memoria, registro]);

  // Al terminar, la tarjeta del último se va primero y la cámara vuelve después: si el último quedó lejos, su
  // tarjeta no se queda tapando a los de la manzana mientras la cámara regresa.
  const alTerminar = useCallback(() => {
    jornadaSeguida.current = null;
    vueltaPendiente.current = setTimeout(() => {
      registro.cerrarTarjeta(performance.now());
      vueltaPendiente.current = setTimeout(() => {
        setIrA(null);
        setVuelta((n) => n + 1);
      }, SALIDA_DE_TARJETA_MS);
    }, VUELTA_AL_ENCUADRE_MS);
  }, [registro]);

  const reproduccion = useReproduccion({ total: deLaVista.length, alLlegar, alReiniciar, alTerminar });
  const { t } = reproduccion;
  const llegadosLista = useMemo(() => casosHasta(deLaVista, t), [deLaVista, t]);
  const llegados = useMemo(() => (t >= 1 ? null : new Set(llegadosLista.map((caso) => caso.id))), [llegadosLista, t]);
  const visibles = useMemo(() => llegadosLista.filter((caso) => !solo || cuentaParaLaCuota(caso)), [llegadosLista, solo]);
  const ultimoLlegado = t < 1 ? llegadosLista.at(-1) ?? null : null;
  const momento = ultimoLlegado ? cuandoDeCaso(ultimoLlegado) : "";
  // El reloj de la barra dice siempre el último llegado, también con el corte entero ("11 de 11, 27/06, 17:58").
  const ultimoDeLaVista = llegadosLista.at(-1) ?? null;
  const momentoDelReloj = ultimoDeLaVista ? cuandoDeCaso(ultimoDeLaVista) : "";
  const elegido = casos.find((caso) => caso.id === casoPedido) ?? deLaVista[0] ?? null;

  const variables = useMemo(
    () => (ficha && t < 1 ? cuotaReconstruida(ficha.variables ?? [], llegadosLista, grupos, enUsoReemplazo) : ficha?.variables ?? []),
    [enUsoReemplazo, ficha, grupos, llegadosLista, t],
  );

  const modeloHistoria = useMemo(() => {
    if (!historia || !fila) return null;
    const manzanas = new Set([fila.base.bloque.id_manzana, ...fila.base.otras.map((otra) => otra.id_manzana)]);
    return construirHistoriaDelRecorrido({ historia, cedidas: subsanacionesCedidas(avance, fila.ump, manzanas), casos: casosPorId, llegados, momento });
  }, [avance, casosPorId, fila, historia, llegados, momento]);

  const elegirCaso = useCallback((id: string) => {
    const caso = casosPorId.get(id);
    if (caso && vista !== "ambas" && esReemplazo(caso) !== (vista === "reemplazo")) setVista(esReemplazo(caso) ? "reemplazo" : "titular");
    setCaso(id);
  }, [casosPorId, setCaso, setVista, vista]);

  const irACaso = useCallback((caso: CasoDeUmpConGps) => {
    elegirCaso(caso.id);
    const punto = proyectarPunto(caso.lon, caso.lat);
    const caja = punto ? cajaQueAbarca(manzanasEnUso, [punto]) : null;
    if (caja) setIrA({ caja, clave: `ir:${caso.id}:${Date.now()}` });
  }, [elegirCaso, manzanasEnUso]);

  // Con los casos ya llegados, el formulario pedido se elige (en la vista de su manzana) y la cámara va a él, una vez.
  const pedidoAplicado = useRef<string | null>(null);
  useEffect(() => {
    if (!formularioPedido || !umpActual) return;
    const clave = `${umpActual}:${formularioPedido}`;
    if (pedidoAplicado.current === clave) return;
    const caso = casosPorId.get(formularioPedido);
    if (!caso) return;
    pedidoAplicado.current = clave;
    irACaso(caso);
  }, [casosPorId, formularioPedido, irACaso, umpActual]);

  /** Encuadra los formularios de un capítulo de la Historia y elige el primero. */
  const irAFormularios = useCallback((ids: readonly string[]) => {
    const propios = ids.map((id) => casosPorId.get(id)).filter((caso): caso is CasoDeUmpConGps => caso != null);
    if (propios[0]) elegirCaso(propios[0].id);
    const puntos = propios.filter((caso) => (caso.distanciaPropiaM ?? 0) <= 400).map((caso) => proyectarPunto(caso.lon, caso.lat)).filter((p): p is [number, number] => p != null);
    const caja = cajaDeJornada(puntos);
    if (caja) setIrA({ caja, clave: `capitulo:${ids.join(",")}:${Date.now()}` });
  }, [casosPorId, elegirCaso]);

  // La tarjeta emergente lee los colores del tema una vez y se dibuja en cada cuadro.
  const coloresRef = useRef<ReturnType<typeof leerColoresDelRecorrido> | null>(null);
  const tarjeta = useCallback((id: string): DatosDeTarjeta | null => {
    const caso = casosPorId.get(id);
    if (!caso) return null;
    const colores = (coloresRef.current ??= leerColoresDelRecorrido());
    const estado = estadoEnCapa(caso);
    const grupo = grupoDeEdad(caso.edad, grupos);
    const sexo = rotuloDeSexo(caso.sexo);
    return {
      numero: caso.orden,
      forma: formaDeCaso(caso),
      color: estado === "cuenta" ? colores.caso.cuenta : estado === "observacion" ? colores.caso.observacion : estado === "anulado" ? colores.caso.anulado : colores.caso.noCuenta,
      titulo: `Formulario ${fmt(caso.orden)}`,
      hora: caso.hora,
      chips: [{ texto: sexo, ...(sexo === "Sin dato" ? {} : { forma: formaDeCaso(caso) }) }, ...(caso.edad != null ? [{ texto: `${fmt(caso.edad)} años`, punto: grupo >= 0 ? colores.edades[grupo % colores.edades.length] : colores.sinDato }] : [])],
      resultado: {
        texto: `${ROTULO_DE_ESTADO_EN_CAPA[estado]}, ${caso.lat == null ? "sin GPS" : `${textoDeMetros(caso.distanciaPropiaM ?? null)} de su manzana`}`,
        punto: estado === "cuenta" ? colores.caso.cuenta : estado === "observacion" ? colores.caso.observacion : estado === "anulado" ? colores.caso.anulado : colores.caso.noCuenta,
      },
    };
  }, [casosPorId, grupos]);

  const animacion = useMemo((): AnimacionDeLlegadas => ({ registro, tarjeta, memoria }), [memoria, registro, tarjeta]);
  const alPintar = useCallback((util: UtilLienzo) => { ultimoUtil.current = util; }, []);

  const umpEnElMapa = useMemo((): UmpEnElMapa | null => (fila && ficha ? {
    ump: fila.ump,
    enUsoReemplazo,
    manzana: ficha.manzana,
    visibles,
    deLaVista,
    distancias,
    aplicadores,
    grupos,
    elegido: elegido?.id ?? null,
    claveDeVista: vista,
    vistas,
    listo: estadoDeCasos.tipo === "listo",
    vuelta,
    animacion,
    irA,
    onElegir: elegirCaso,
    onIr: irACaso,
  } : null), [animacion, aplicadores, deLaVista, distancias, elegido, elegirCaso, enUsoReemplazo, estadoDeCasos.tipo, ficha, fila, grupos, irA, irACaso, visibles, vista, vistas, vuelta]);

  return {
    ficha,
    estadoDeCasos,
    casos,
    casosPorId,
    vistas,
    vista,
    setVista,
    deLaVista,
    elegido,
    elegirCaso,
    irAFormularios,
    distancias,
    variables,
    momento,
    momentoDelReloj,
    llegados,
    registro,
    modeloHistoria,
    reproduccion: { ...reproduccion, indice: indiceDe(t, deLaVista.length), total: deLaVista.length },
    umpEnElMapa,
    alPintar,
  };
}
