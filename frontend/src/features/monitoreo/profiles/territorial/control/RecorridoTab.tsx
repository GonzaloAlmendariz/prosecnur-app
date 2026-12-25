import { AvanceDeMapas } from "../../../../hojasRuta/mapa/AvanceDeMapas";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Route as RouteIcon } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../../components/EstadoChip";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { fmt } from "../rotulos";
import { rotuloDeSexo } from "../avance/fichaUmpModel";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { RegistroDeLlegadas } from "../lienzo/animacion";
import { claveDeJornada as claveDeGrupo, debeSeguir, VUELTA_AL_ENCUADRE_MS } from "../lienzo/camaraQueAcompana";
import { leerColoresDelRecorrido } from "../lienzo/colores";
import { MemoriaDelLienzo } from "../lienzo/memoriaDelLienzo";
import { cajaQueAbarca, proyectarPunto } from "../lienzo/geometria";
import { armarPista } from "../lienzo/carrilesDeHorario";
import { PistaDeHorario, type EstadoDeMarca } from "../lienzo/PistaDeHorario";
import type { DatosDeTarjeta } from "../lienzo/tarjetaEmergente";
import type { AnimacionDeLlegadas } from "../recorrido/dibujoRecorrido";
import { formaDeCaso } from "../recorrido/modeloRecorrido";
import { BarraDeLaJornada } from "./BarraDeLaJornada";
import { leerColoresDeDistancia } from "./dibujoJornada";
import {
  RADIO_DEL_ENCUADRE_M,
  SEGUIR_HASTA_M,
  TOKEN_DE_TRAMO,
  aplicadorPedido,
  avisoDelFocoDeJornada,
  avisosDeUmpReportada,
  diaPorDefecto,
  focoDeJornada,
  formularioInicial,
  grupoDelCamino,
  gruposPorManzana,
  leerFocoDeJornada,
  indiceDeManzanas,
  resumenDeLaJornada,
  textoDeDistancia,
  textoDeDuracion,
} from "./gpsJornadaModel";
import { LadoDeLaJornada } from "./LadoDeLaJornada";
import { MapaDeLaJornada } from "./MapaDeLaJornada";
import { construirRecorrido, type FormularioDelRecorrido } from "./recorridoModel";
import { useGpsDeJornada } from "./storeGpsJornada";
import { useCartografiaDeManzanas, claveDeManzana } from "./useCartografiaDeManzanas";
import { useGpsDeLaJornada } from "./useGpsDeLaJornada";
import { useReproduccionDeJornada } from "./useReproduccionDeJornada";
import { useAltosDelPanel } from "../recorrido/useAltosDelPanel";
import "../recorrido/recorrido.css";
import "./gpsDeLaJornada.css";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";

/**
 * Control › GPS de la jornada: una persona en un día. Mismo lienzo y marcador
 * que Avance › Recorrido por GPS; el color dice la distancia de cada
 * formulario a la manzana de SU UMP (`own_block_distance_m`) y el camino une
 * solo formularios seguidos de la misma UMP (ADR 0149 §8). Desde cada manzana
 * se salta a Recorrido por GPS con la UMP abierta.
 */
function RecorridoTabImpl({
  validacion,
  avance = null,
}: {
  validacion: MonitoreoTerritorialDashboard | null;
  /** Solo para nombrar la manzana más cercana por su UMP: el corte de Avance trae todas las manzanas de la muestra. */
  avance?: MonitoreoTerritorialDashboard | null;
}) {
  const modelo = useMemo(() => construirRecorrido(validacion), [validacion]);
  const porCuotas = useEnvioPorCuotas();
  const indice = useMemo(() => new Map([...indiceDeManzanas(validacion), ...indiceDeManzanas(avance)]), [avance, validacion]);
  // Mide las barras del panel para que el mapa deje a la vista la barra de reproducción (recorrido.css).
  const refDelPanel = useAltosDelPanel();
  const gps = useGpsDeLaJornada(validacion?.active_route_phase === "pilot" ? "pilot" : "field", validacion?.generated_at ?? "");
  const [foco, escribirFoco] = useFocoMonitoreo();
  // El código del encuestador y el día viajan en `foco` (`foco=P316:2026-06-23`); sin él, lo último elegido en la
  // sesión. Si el foco pide algo que el corte no tiene, la vista lo dice y abre lo de siempre.
  const codigos = useMemo(() => new Set(modelo.aplicadores.map((item) => item.codigo)), [modelo.aplicadores]);
  const enFoco = leerFocoDeJornada(foco, codigos);
  const avisoPedido = avisoDelFocoDeJornada(modelo.aplicadores, enFoco);
  const avisoGuardado = useGpsDeJornada((estado) => estado.avisoDelFoco);
  const setAvisoDelFoco = useGpsDeJornada((estado) => estado.setAvisoDelFoco);
  const avisoDelFoco = avisoPedido ?? (avisoGuardado && avisoGuardado.foco === foco ? avisoGuardado.texto : null);

  const aplicadorEnStore = useGpsDeJornada((estado) => estado.aplicador);
  const diaEnStore = useGpsDeJornada((estado) => estado.dia);
  const delFoco = enFoco ? aplicadorPedido(modelo.aplicadores, enFoco.aplicador) : null;
  const diaPedido = delFoco && enFoco ? enFoco.dia : diaEnStore;
  const casoPedido = useGpsDeJornada((estado) => estado.caso);
  const elegirAplicador = useGpsDeJornada((estado) => estado.elegirAplicador);
  const elegirDia = useGpsDeJornada((estado) => estado.elegirDia);
  const setCaso = useGpsDeJornada((estado) => estado.setCaso);

  const aplicador = delFoco ?? aplicadorPedido(modelo.aplicadores, aplicadorEnStore) ?? modelo.aplicadores[0] ?? null;
  // Sin día pedido, el que tiene más formularios a más de 150 m de su manzana (o el último).
  const diaInicial = aplicador ? diaPorDefecto(aplicador.jornadas) : null;
  const jornada = aplicador?.jornadas.find((item) => item.fechaIso === (diaPedido ?? diaInicial)) ?? aplicador?.jornadas.find((item) => item.fechaIso === diaInicial) ?? aplicador?.jornadas[0] ?? null;
  const formularios = useMemo(() => jornada?.formularios ?? [], [jornada]);
  const clave = `${aplicador?.aplicador ?? ""}|${jornada?.fechaIso ?? ""}`;
  // Un foco que el corte no tiene (`foco=P999:…`) no se deja en la dirección: se reescribe con lo que se abrió, y el
  // aviso queda junto al selector hasta elegir otro encuestador o día.
  const focoEfectivo = aplicador && jornada ? focoDeJornada(aplicador.codigo, jornada.fechaIso) : null;
  useEffect(() => {
    if (!avisoPedido || !focoEfectivo || focoEfectivo === foco) return;
    setAvisoDelFoco({ texto: avisoPedido, foco: focoEfectivo });
    escribirFoco(focoEfectivo);
  }, [avisoPedido, escribirFoco, foco, focoEfectivo, setAvisoDelFoco]);
  const resumen = useMemo(() => resumenDeLaJornada({ formularios }), [formularios]);
  const grupos = useMemo(() => gruposPorManzana(formularios), [formularios]);
  const porId = useMemo(() => new Map(formularios.map((formulario) => [formulario.id, formulario])), [formularios]);
  const elegido = porId.get(casoPedido ?? "") ?? porId.get(formularioInicial(formularios) ?? "") ?? null;

  const pedidas = useMemo(() => grupos.map((grupo) => ({ idManzana: grupo.idManzana, ubigeo: grupo.formularios[0]?.ubigeo ?? "" })), [grupos]);
  const cartografia = useCartografiaDeManzanas(pedidas);

  // ---------- Reproducción y cámara que acompaña ----------
  const registro = useRef(new RegistroDeLlegadas()).current;
  // La tarjeta emergente decide su lado al aparecer y lo conserva mientras se ve.
  const memoria = useRef(new MemoriaDelLienzo()).current;
  const ultimoUtil = useRef<UtilLienzo | null>(null);
  const grupoSeguido = useRef<string | null>(null);
  const vueltaPendiente = useRef<ReturnType<typeof setTimeout> | 0>(0);
  const [irA, setIrA] = useState<{ caja: Caja; clave: string } | null>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => () => { if (vueltaPendiente.current) clearTimeout(vueltaPendiente.current); }, []);
  // Otro encuestador u otro día: la cámara vuelve a la jornada y no queda ninguna llegada a medias.
  useEffect(() => {
    registro.limpiar();
    memoria.olvidarTarjeta();
    grupoSeguido.current = null;
    if (vueltaPendiente.current) clearTimeout(vueltaPendiente.current);
    setIrA(null);
  }, [clave, memoria, registro]);

  const cajaDeSuManzana = useCallback((formulario: FormularioDelRecorrido): Caja | null => {
    const pieza = formulario.idManzana ? cartografia.manzanas.get(claveDeManzana(formulario.idManzana)) : undefined;
    return pieza ? pieza.caja : null;
  }, [cartografia.manzanas]);

  const alLlegar = useCallback((indices: number[], animar: boolean) => {
    const ahora = performance.now();
    const llegados = indices.map((indice) => formularios[indice]).filter((formulario): formulario is FormularioDelRecorrido => formulario != null);
    const ultimo = llegados.at(-1);
    if (!ultimo) return;
    if (animar) {
      memoria.olvidarTarjeta();
      for (const formulario of llegados) registro.marcar(formulario.id, ahora);
    }
    setCaso(ultimo.id);
    if (!animar) return;
    // La cámara acompaña cada cambio de UMP, o al formulario que quedó cerca del borde.
    const punto = proyectarPunto(ultimo.lon, ultimo.lat);
    if (!punto || (ultimo.distanciaM ?? 0) > SEGUIR_HASTA_M) return;
    const grupo = claveDeGrupo(grupoDelCamino(ultimo, gps.marcas), "");
    const util = ultimoUtil.current;
    const enPantalla = util ? util.aPantalla(punto[0], punto[1]) : null;
    if (!debeSeguir({ jornadaPrevia: grupoSeguido.current, jornada: grupo, enPantalla, tamano: util?.tamano ?? null })) return;
    grupoSeguido.current = grupo;
    const hasta = formularios.indexOf(ultimo);
    const cercanos = formularios.slice(0, hasta + 1)
      .filter((formulario) => claveDeGrupo(grupoDelCamino(formulario, gps.marcas), "") === grupo && (formulario.distanciaM ?? 0) < RADIO_DEL_ENCUADRE_M)
      .map((formulario) => proyectarPunto(formulario.lon, formulario.lat))
      .filter((p): p is [number, number] => p != null);
    const manzana = cajaDeSuManzana(ultimo);
    const caja = cajaQueAbarca(manzana ? [manzana] : [], [...cercanos, punto]);
    if (caja) setIrA({ caja, clave: `seguir:${ultimo.id}` });
  }, [cajaDeSuManzana, formularios, gps.marcas, memoria, registro, setCaso]);

  const alReiniciar = useCallback(() => {
    registro.limpiar();
    memoria.olvidarTarjeta();
    grupoSeguido.current = null;
    if (vueltaPendiente.current) clearTimeout(vueltaPendiente.current);
  }, [memoria, registro]);

  const alTerminar = useCallback(() => {
    grupoSeguido.current = null;
    vueltaPendiente.current = setTimeout(() => {
      setIrA(null);
      setVuelta((n) => n + 1);
    }, VUELTA_AL_ENCUADRE_MS);
  }, []);

  const reproduccion = useReproduccionDeJornada({ total: formularios.length, clave, alLlegar, alReiniciar, alTerminar });
  const llegados = useMemo(
    () => (reproduccion.t >= 1 ? null : new Set(formularios.slice(0, reproduccion.indice).map((formulario) => formulario.id))),
    [formularios, reproduccion.indice, reproduccion.t],
  );
  const ultimoLlegado = llegados ? formularios[reproduccion.indice - 1] ?? null : null;
  const mover = useCallback((valor: number) => {
    reproduccion.mover(valor);
    const k = Math.round(Math.max(0, Math.min(1, valor)) * formularios.length);
    const caso = formularios[Math.max(0, k - 1)];
    if (caso) setCaso(caso.id);
  }, [formularios, reproduccion, setCaso]);

  // La tarjeta emergente lee los colores del tema una vez y se dibuja en cada cuadro.
  const coloresRef = useRef<{ base: ReturnType<typeof leerColoresDelRecorrido>; distancia: ReturnType<typeof leerColoresDeDistancia> } | null>(null);
  const tarjeta = useCallback((id: string): DatosDeTarjeta | null => {
    const formulario = porId.get(id);
    if (!formulario) return null;
    const colores = (coloresRef.current ??= { base: leerColoresDelRecorrido(), distancia: leerColoresDeDistancia() });
    const sexo = rotuloDeSexo(formulario.sexo);
    const puntoDeEstado = formulario.estado === "cuenta" ? colores.base.caso.cuenta : formulario.estado === "observacion" ? colores.base.caso.observacion : colores.base.caso.noCuenta;
    return {
      numero: formulario.orden,
      forma: formaDeCaso({ sexo: formulario.sexo }),
      color: colores.distancia[formulario.tramo],
      titulo: `Formulario ${fmt(formulario.orden)}`,
      hora: formulario.hora,
      chips: [{ texto: sexo }, ...(formulario.edad != null ? [{ texto: `${fmt(formulario.edad)} años` }] : [])],
      resultado: {
        texto: `${formulario.rotuloDeEstado}, ${formulario.lat == null ? "sin GPS" : porCuotas ? "con GPS" : formulario.distanciaM == null ? "sin medir" : `${textoDeDistancia(formulario.distanciaM)} de su manzana`}`,
        punto: puntoDeEstado,
      },
    };
  }, [porCuotas, porId]);
  const animacion = useMemo((): AnimacionDeLlegadas => ({ registro, tarjeta, memoria }), [memoria, registro, tarjeta]);
  const alPintar = useCallback((util: UtilLienzo) => { ultimoUtil.current = util; }, []);

  const onIr = useCallback((formulario: FormularioDelRecorrido) => {
    setCaso(formulario.id);
    const punto = proyectarPunto(formulario.lon, formulario.lat);
    const manzana = cajaDeSuManzana(formulario);
    const caja = punto ? cajaQueAbarca(manzana ? [manzana] : [], [punto]) : null;
    if (caja) setIrA({ caja, clave: `ir:${formulario.id}:${Date.now()}` });
  }, [cajaDeSuManzana, setCaso]);

  const pista = useMemo(
    () => armarPista(formularios.map((formulario) => ({ id: formulario.id, hora: formulario.hora, duracionSegundos: formulario.duracionSegundos }))),
    [formularios],
  );

  if (!modelo.disponible || !aplicador || !jornada) {
    return (
      <section className="mon-rgps mon-rgps--vacio" data-audit-ready="vacio:sin-respuestas" aria-label="GPS de la jornada">
        <div className="mon-rgps-mapa-panel">
          <header className="mon-rgps-barra"><RotuloDePestana /></header>
          <EstadoVacio
            tamano="normal"
            icono={<RouteIcon size={18} />}
            titulo="Sin formularios en el corte"
            descripcion="El GPS de la jornada aparece cuando la plataforma trae respuestas con fecha de la fase activa."
          />
        </div>
      </section>
    );
  }

  const esperando = cartografia.cargando || gps.cargando;
  // Transitorio: la cartografía y la capa GPS terminan al llegar o al fallar (un fallo deja el mapa sin calles).
  const readiness = esperando ? "false" : "monitoreo-territorial-control-recorrido";
  const avisosDeUmp = avisosDeUmpReportada(formularios, gps.marcas);
  // Los días de izquierda a derecha, del primero al último.
  const dias = [...aplicador.jornadas].reverse();
  const estadoDeMarca = (id: string): EstadoDeMarca => {
    if (!llegados) return "normal";
    if (!llegados.has(id)) return "espera";
    return registro.reciente(id, performance.now()) ? "nueva" : "normal";
  };

  return (
    <section
      className="mon-rgps mon-gpsj"
      aria-label="GPS de la jornada"
      data-audit-ready={readiness}
      data-qa-geometry-group="territorial-gps-jornada"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-rgps-principal" data-qa-geometry-member="principal">
        <section ref={refDelPanel} className="mon-rgps-mapa-panel" aria-label="Mapa de la jornada">
          <header className="mon-rgps-barra">
            <RotuloDePestana />
            <span className="mon-rgps-esp" />
            <select
              className="mon-gpsj-encuestador"
              aria-label="Encuestador"
              value={aplicador.codigo}
              onChange={(event) => {
                const elegido = aplicadorPedido(modelo.aplicadores, event.currentTarget.value);
                if (!elegido) return;
                elegirAplicador(elegido.codigo);
                const dia = diaPorDefecto(elegido.jornadas);
                escribirFoco(dia ? focoDeJornada(elegido.codigo, dia) : null);
              }}
            >
              {modelo.aplicadores.map((item) => (
                <option key={item.codigo} value={item.codigo}>
                  {item.aplicador}, {fmt(item.formularios)} {item.formularios === 1 ? "formulario" : "formularios"}
                </option>
              ))}
            </select>
            <span className="mon-rgps-segmentado mon-gpsj-dias" role="group" aria-label="Día">
              {dias.map((item) => (
                <button
                  key={item.fechaIso}
                  type="button"
                  data-estilo-propio
                  aria-pressed={item.fechaIso === jornada.fechaIso}
                  className={item.fechaIso === jornada.fechaIso ? "is-active" : ""}
                  onClick={() => {
                    elegirDia(item.fechaIso);
                    escribirFoco(focoDeJornada(aplicador.codigo, item.fechaIso));
                  }}
                >
                  {item.rotulo} <small>{fmt(item.formularios.length)}</small>
                </button>
              ))}
            </span>
            {avisoDelFoco ? <EstadoChip label={avisoDelFoco} tone="warn" /> : null}
          </header>
          <div className="mon-rgps-marco" data-qa-geometry-capacity="owned" aria-busy={esperando || undefined}>
            <MapaDeLaJornada
              ariaLabel={`GPS de la jornada de ${aplicador.aplicador} el ${jornada.rotulo}: ${fmt(resumen.formularios)} ${resumen.formularios === 1 ? "formulario" : "formularios"}, ${fmt(resumen.lejos)} a más de 150 m de la manzana de su UMP`}
              formularios={formularios}
              llegados={llegados}
              marcas={gps.marcas}
              cartografia={cartografia}
              elegido={elegido?.id ?? null}
              animacion={animacion}
              claveDeJornada={clave}
              vuelta={vuelta}
              irA={irA}
              onElegir={setCaso}
              onIr={onIr}
              alPintar={alPintar}
            />
          </div>
          <BarraDeLaJornada
            reproduciendo={reproduccion.reproduciendo}
            indice={reproduccion.indice}
            total={Number(formularios.length)}
            hora={ultimoLlegado?.hora ?? ""}
            onAlternar={reproduccion.alternar}
            onMover={mover}
          />
          <footer className="mon-rgps-pie">
            <span>{porCuotas ? "Fuente: GPS reportado en campo" : "Fuentes: manzanas INEI 2017 y GPS reportado en campo"}</span>
            {avisosDeUmp.map((aviso) => <EstadoChip key={aviso} label={aviso} tone="warn" />)}
            {resumen.formularios > resumen.conGps ? <EstadoChip label={`${fmt(resumen.formularios - resumen.conGps)} sin GPS`} tone="warn" /> : null}
            {esperando ? <EstadoChip label="Cargando cartografía" tone="info" /> : null}
            <AvanceDeMapas />
            {!esperando && cartografia.incompleta ? <EstadoChip label="Cartografía incompleta" tone="warn" /> : null}
          </footer>
        </section>

        <BloqueDeMonitoreo marco="kit" className="mon-gpsj-horario" titulo={`Horario del ${jornada.rotulo}`}>
          <PistaDeHorario
            pista={pista}
            etiqueta={`Horario del ${jornada.rotulo}`}
            colorDe={(id) => `var(${TOKEN_DE_TRAMO[porId.get(id)?.tramo ?? "sin-gps"]})`}
            numeroDe={(id) => porId.get(id)?.orden ?? ""}
            tituloDe={(id) => {
              const formulario = porId.get(id);
              if (!formulario) return "Formulario";
              // La duración con el formateador del panel ("1 h 2 min"), no en minutos sueltos.
              const minutos = formulario.duracionSegundos != null ? `, ${textoDeDuracion(formulario.duracionSegundos)}` : "";
              return `Formulario ${formulario.orden}, ${formulario.hora}${minutos}, ${formulario.lat == null ? "sin GPS" : porCuotas ? "con GPS" : formulario.distanciaM == null ? "sin medir" : `a ${textoDeDistancia(formulario.distanciaM)} de la manzana de su UMP`}`;
            }}
            estadoDe={estadoDeMarca}
            elegido={elegido?.id ?? null}
            onElegir={setCaso}
          />
        </BloqueDeMonitoreo>
      </div>

      <aside className="mon-rgps-lado" aria-label="Jornada del encuestador" data-qa-geometry-member="lateral" data-qa-geometry-group="territorial-jornada-lado" data-qa-geometry-contract="intrinsic">
        <LadoDeLaJornada
          aplicador={aplicador.aplicador}
          dia={jornada.rotulo}
          resumen={resumen}
          grupos={grupos}
          elegido={elegido}
          marcas={gps.marcas}
          indice={indice}
          onElegir={setCaso}
          onVerEnRecorrido={(ump, id) => escribirFoco(`${ump}:${id}`, { seccion: "avance", pestana: "recorrido", panel: null })}
        />
      </aside>
    </section>
  );
}

export const RecorridoTab = memo(RecorridoTabImpl);
