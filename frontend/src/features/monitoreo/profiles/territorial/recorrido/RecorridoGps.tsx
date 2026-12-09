import { useRetirarPanelSinElemento } from "../../../core/panelSinElemento";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MapPin, Table2, Target } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { ErrorBlock } from "../../../../../components/States";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { usePanelDireccionable, type PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { useCiudad } from "../../../../../lib/navegacion/useCiudad";
import { CIUDADES, LIMA, regionesDe } from "../../../../hojasRuta/mapa/territorio/ciudades";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { fmt } from "../rotulos";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { DialogoDeManzanaEnUso, PANEL_MANZANA } from "../avance/DialogoDeManzanaEnUso";
import type { VistaDeManzana } from "../avance/exploracionModel";
import { focoDeAccion, leerFocoDeAccion, type ClaveDeAccion } from "../avance/manzanaEnUsoModelo";
import { construirUmps } from "../avance/umpsModel";
import { atrasoPorDistrito } from "../avance/atrasoDeAvance";
import { HistoriaDeLaUmp } from "./historia/HistoriaDeLaUmp";
import { BarraDeReproduccion } from "./reproduccion/BarraDeReproduccion";
import { FichaDelRecorrido, TarjetaDelCaso } from "./LadoUmp";
import { LadoCampo } from "./LadoCampo";
import { LadoDistrito } from "./LadoDistrito";
import { MapaDelRecorrido } from "./MapaDelRecorrido";
import { PANEL_TABLA_DE_UMP, TablaDeUmp } from "./TablaDeUmp";
import { CIUDAD_SIN_INDICE, ciudadesDelCampo, ciudadVigente } from "./ciudadesDelRecorrido";
import { nombresDeProvincia } from "../avance/distritosDeAvanceModelo";
import { distritosDelCampo, focoDeNivel, nivelDesdeFoco, ubigeoDeFila, type NivelDelRecorrido } from "./modeloRecorrido";
import { useAltosDelPanel } from "./useAltosDelPanel";
import { indiceDeManzanas, type IndiceDeManzanas } from "../control/gpsJornadaModel";
import { useCartografiaDelRecorrido } from "./useCartografiaDelRecorrido";
import { useUmpDelRecorrido } from "./useUmpDelRecorrido";
import { useRecorrido, type CapaDeUmp, type CapaDeZona } from "./store";
import "../avance/umps.css";
import "./recorrido.css";

/** Los enlaces de Avance › UMP abrían la UMP con `panel=ump`: se leen y la dirección se limpia. */
const PANEL_UMP_HEREDADO: PanelDeclarado = { id: "ump", label: "Ficha de UMP", clase: "inspector" };

const ROTULO_DE_VISTA: Record<VistaDeManzana, string> = { titular: "Titular", reemplazo: "Reemplazo", ambas: "Ambas" };
const ROTULO_DE_CAPA_DE_UMP: Record<CapaDeUmp, string> = { recorrido: "Recorrido", estado: "Estado", cuota: "Cuota" };
const ROTULO_DE_CAPA_DE_ZONA: Record<CapaDeZona, string> = { avance: "Avance UMP", ocurrencias: "Ocurrencias" };

/**
 * Avance › Recorrido por GPS (une Avance › Mapa y Avance › UMP). Tres niveles
 * sobre el lienzo de Hojas de ruta: todo el campo, un distrito con sus UMP
 * numeradas y una UMP con sus formularios en el GPS reportado en campo. El
 * nivel es dirección (`foco=distrito:<ubigeo>` o `foco=<UMP>`) y la tabla de
 * UMP es un panel (`panel=tabla`).
 */
export function RecorridoGps({
  avance,
  validacion,
  onRecargar,
}: {
  avance: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
  onRecargar?: () => Promise<void> | void;
}) {
  const umps = useMemo(() => construirUmps(avance, validacion), [avance, validacion]);
  const distritos = useMemo(() => distritosDelCampo(umps.filas), [umps.filas]);
  const atraso = useMemo(() => atrasoPorDistrito(avance), [avance]);
  const manzanas = useMemo<IndiceDeManzanas>(
    () => new Map([...indiceDeManzanas(avance), ...indiceDeManzanas(validacion)]),
    [avance, validacion],
  );
  const [foco, escribirFoco] = useFocoMonitoreo();
  const panelTabla = usePanelDireccionable(PANEL_TABLA_DE_UMP);
  const panelManzana = usePanelDireccionable(PANEL_MANZANA);
  const panelHeredado = usePanelDireccionable(PANEL_UMP_HEREDADO);
  const cerrarHeredado = panelHeredado.cerrar;
  useEffect(() => {
    if (panelHeredado.abierto) cerrarHeredado();
  }, [cerrarHeredado, panelHeredado.abierto]);

  // ---------- Nivel ----------
  const accion = panelManzana.abierto ? leerFocoDeAccion(foco) : null;
  const filaDeAccion = accion ? umps.filas.find((fila) => fila.manzanaEnUso?.umpId === accion.umpId) ?? null : null;
  useRetirarPanelSinElemento(panelManzana, { listo: umps.filas.length > 0, hayElemento: filaDeAccion != null });
  const numeros = useMemo(() => new Set(umps.filas.map((fila) => fila.ump)), [umps.filas]);
  const ubigeos = useMemo(() => distritos.map((distrito) => distrito.ubigeo), [distritos]);
  const nivel: NivelDelRecorrido = filaDeAccion ? { tipo: "ump", ump: filaDeAccion.ump } : nivelDesdeFoco(foco, numeros, ubigeos);
  const fila = nivel.tipo === "ump" ? umps.filas.find((item) => item.ump === nivel.ump) ?? null : null;
  const ubigeo = nivel.tipo === "distrito" ? nivel.ubigeo : fila ? ubigeoDeFila(fila) : null;
  const distritoActual = ubigeo ? distritos.find((distrito) => normalizeRouteBlockCode(distrito.ubigeo) === normalizeRouteBlockCode(ubigeo)) ?? null : null;
  const filasDelDistrito = useMemo(
    () => (distritoActual ? umps.filas.filter((item) => normalizeRouteBlockCode(ubigeoDeFila(item)) === normalizeRouteBlockCode(distritoActual.ubigeo)) : []),
    [distritoActual, umps.filas],
  );
  // ---------- Ciudad (estudios de varias ciudades) ----------
  // F4: el selector y la lista nombran cada ciudad como Avance por ciudad ("Chimbote (Santa)"); el mapa, corto.
  const rotulosDeProvincia = useMemo(() => new Map([...nombresDeProvincia(validacion), ...nombresDeProvincia(avance)]), [avance, validacion]);
  const ciudades = useMemo(() => ciudadesDelCampo(distritos, CIUDADES, rotulosDeProvincia), [distritos, rotulosDeProvincia]);
  const [ciudadPedida, escribirCiudad] = useCiudad();
  // Volver al campo desde un distrito de otra ciudad: el foco y la ciudad van en dos escrituras seguidas (cada
  // escritor parte de la dirección de su render); mientras llega la segunda, el campo ya muestra la ciudad de vuelta.
  const [ciudadAlVolver, setCiudadAlVolver] = useState<string | null>(null);
  const ciudad = ciudadVigente(ciudades, nivel.tipo === "campo" ? ciudadAlVolver ?? ciudadPedida : ciudadPedida, nivel.tipo === "campo" ? null : ubigeo);
  useEffect(() => {
    if (!ciudadAlVolver || nivel.tipo !== "campo") return;
    if (ciudadPedida === ciudadAlVolver) setCiudadAlVolver(null);
    else escribirCiudad(ciudadAlVolver);
  }, [ciudadAlVolver, ciudadPedida, escribirCiudad, nivel.tipo]);
  const distritosVistos = ciudad ? ciudad.distritos : distritos;
  // Lima y Callao vienen con la app; las demás ciudades piden la huella urbana de su región.
  const regiones = useMemo(() => regionesDe(ciudades.map((item) => item.codigo).filter((codigo) => codigo !== LIMA && codigo !== CIUDAD_SIN_INDICE)), [ciudades]);
  const cartografia = useCartografiaDelRecorrido(ubigeo, umps.filas, regiones);
  // Los distritos que ninguna cartografía de distritos trae: se listan sin geometría inventada. Mientras llegan
  // los contornos de las regiones, ninguno se marca.
  const sinContorno = useMemo(() => {
    if (cartografia.contornosCargando) return new Set<string>();
    const conContorno = new Set(cartografia.contornos.map((contorno) => normalizeRouteBlockCode(contorno.ubigeo)));
    return new Set(distritos.filter((distrito) => !conContorno.has(normalizeRouteBlockCode(distrito.ubigeo))).map((distrito) => distrito.ubigeo));
  }, [cartografia.contornos, cartografia.contornosCargando, distritos]);
  // Fuera de Lima y Callao el contorno del distrito es la huella urbana de sus manzanas: el pie lo dice.
  const conHuellaUrbana = distritosVistos.some((distrito) => cartografia.deHuellaUrbana.has(normalizeRouteBlockCode(distrito.ubigeo)));
  const ciudadSinMapa = Boolean(ciudad && !cartografia.contornosCargando && ciudad.distritos.every((distrito) => sinContorno.has(distrito.ubigeo)));

  const irANivel = useCallback((destino: NivelDelRecorrido) => {
    if (destino.tipo === "campo" && ciudad && ciudad.codigo !== ciudadPedida) setCiudadAlVolver(ciudad.codigo);
    escribirFoco(focoDeNivel(destino), { panel: null });
  }, [ciudad, ciudadPedida, escribirFoco]);
  const irACiudad = useCallback((codigo: string) => {
    if (nivel.tipo === "campo") escribirCiudad(codigo);
    else {
      setCiudadAlVolver(codigo);
      escribirFoco(null, { panel: null });
    }
  }, [escribirCiudad, escribirFoco, nivel.tipo]);
  const irAUmp = useCallback((ump: string) => irANivel({ tipo: "ump", ump }), [irANivel]);
  const irADistrito = useCallback((destino: string) => irANivel({ tipo: "distrito", ubigeo: destino }), [irANivel]);
  const abrirAccion = useCallback((clave: ClaveDeAccion, umpId: string) => {
    escribirFoco(focoDeAccion(clave, umpId), { panel: PANEL_MANZANA.id });
  }, [escribirFoco]);

  // ---------- Estado de interfaz ----------
  const capaDeZona = useRecorrido((estado) => estado.capaDeZona);
  const capaDeZonaVigente: CapaDeZona = umps.conOcurrencias ? capaDeZona : "avance";
  const setCapaDeZona = useRecorrido((estado) => estado.setCapaDeZona);
  const capaDeUmp = useRecorrido((estado) => estado.capaDeUmp);
  const setCapaDeUmp = useRecorrido((estado) => estado.setCapaDeUmp);
  const solo = useRecorrido((estado) => estado.soloLosQueCuentan);
  const setSolo = useRecorrido((estado) => estado.setSoloLosQueCuentan);

  // ---------- La UMP ----------
  const manzanasEnUso = useMemo(
    () => [...cartografia.manzanas.values()].filter((manzana) => manzana.ump === fila?.ump && manzana.enUso).map((manzana) => manzana.caja),
    [cartografia.manzanas, fila],
  );
  const u = useUmpDelRecorrido({ avance, validacion, fila, formularioPedido: nivel.tipo === "ump" ? nivel.formulario ?? null : null, manzanasEnUso });
  const { ficha, estadoDeCasos, vistas, vista, setVista, elegido, reproduccion } = u;

  // El alto real de las barras del panel: en ventanas bajas el mapa se calcula con él (recorrido.css).
  const refDelPanel = useAltosDelPanel();

  // ---------- Readiness ----------
  const readiness = !umps.filas.length
    ? "vacio:sin-cuota"
    : nivel.tipo === "campo"
      ? cartografia.contornosCargando ? "false" : "monitoreo-territorial-avance-recorrido"
      : cartografia.cargando || (nivel.tipo === "ump" && (estadoDeCasos.tipo === "cargando" || estadoDeCasos.tipo === "sin-ump"))
        ? "false"
        : nivel.tipo === "ump" && estadoDeCasos.tipo === "error"
          ? "vacio:sin-casos-de-ump"
          : nivel.tipo === "distrito" && !cartografia.manzanas.size
            ? "vacio:sin-cartografia"
            : `monitoreo-territorial-avance-recorrido-${nivel.tipo}`;

  if (!umps.filas.length) {
    return (
      <section className="mon-rgps mon-rgps--vacio" data-audit-ready={readiness} aria-label="Recorrido por GPS">
        <div className="mon-rgps-mapa-panel">
          <header className="mon-rgps-barra"><RotuloDePestana /></header>
          <EstadoVacio
            tamano="normal"
            icono={<Target size={18} />}
            titulo="Sin UMP en la cuota del corte"
            descripcion="Las UMP salen de la muestra de Hojas de ruta declarada en Modelo › Cuotas."
            accion={
              <button type="button" data-estilo-propio className="mon-rgps-boton" onClick={() => escribirFoco(null, { seccion: "modelo", pestana: "cuotas", panel: null })}>
                Abrir Modelo › Cuotas
              </button>
            }
          />
        </div>
      </section>
    );
  }

  const enUmp = nivel.tipo === "ump" && fila != null && ficha != null;
  const conGps = estadoDeCasos.tipo === "listo" ? estadoDeCasos.datos.resumen : null;

  return (
    <section
      className="mon-rgps"
      aria-label="Recorrido por GPS"
      data-audit-ready={readiness}
      data-qa-geometry-group="territorial-recorrido"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-rgps-principal" data-qa-geometry-member="principal">
        <section ref={refDelPanel} className="mon-rgps-mapa-panel" aria-label="Mapa del recorrido">
          <header className={`mon-rgps-barra${enUmp ? " is-ump" : ""}`}>
            <RotuloDePestana />
            <span className="mon-rgps-esp" />
            {enUmp && vistas.length > 1 ? (
              <span className="mon-rgps-segmentado" role="group" aria-label="Manzana de la UMP">
                {vistas.map((clave: VistaDeManzana) => (
                  <button data-estilo-propio key={clave} type="button" aria-pressed={vista === clave} className={vista === clave ? "is-active" : ""} onClick={() => setVista(clave)}>
                    {ROTULO_DE_VISTA[clave]}
                  </button>
                ))}
              </span>
            ) : null}
            {enUmp ? (
              <span className="mon-rgps-segmentado" role="group" aria-label="Color de los formularios">
                {(["recorrido", "estado", "cuota"] as const).map((clave) => (
                  <button data-estilo-propio key={clave} type="button" aria-pressed={capaDeUmp === clave} className={capaDeUmp === clave ? "is-active" : ""} onClick={() => setCapaDeUmp(clave)}>
                    {ROTULO_DE_CAPA_DE_UMP[clave]}
                  </button>
                ))}
              </span>
            ) : (
              <span className="mon-rgps-segmentado" role="group" aria-label="Color de las UMP">
                {(["avance", "ocurrencias"] as const).map((clave) => {
                  // Sin parte de ocurrencias declarado, la capa queda a la vista pero apagada, con la causa.
                  const apagada = clave === "ocurrencias" && !umps.conOcurrencias;
                  const activa = capaDeZonaVigente === clave;
                  return (
                    <button
                      data-estilo-propio
                      key={clave}
                      type="button"
                      aria-pressed={activa}
                      className={activa ? "is-active" : ""}
                      disabled={apagada}
                      title={apagada ? "El proyecto no declara el parte de ocurrencias de campo" : undefined}
                      onClick={() => setCapaDeZona(clave)}
                    >
                      {ROTULO_DE_CAPA_DE_ZONA[clave]}
                    </button>
                  );
                })}
              </span>
            )}
            {enUmp ? <PulsoSwitch size="sm" checked={solo} onCheckedChange={setSolo} label="Solo los que cuentan" /> : null}
            <button
              type="button" data-estilo-propio
              className={`mon-rgps-boton mon-rgps-boton-tabla${panelTabla.abierto ? " is-activo" : ""}`}
              aria-pressed={panelTabla.abierto}
              title="Tabla de UMP"
              onClick={panelTabla.alternar}
            >
              <Table2 size={14} aria-hidden="true" />
              <span className="mon-rgps-boton-rotulo">Tabla de UMP</span>
            </button>
          </header>
          <div className="mon-rgps-marco" data-qa-geometry-capacity="owned">
            {nivel.tipo === "ump" && estadoDeCasos.tipo === "error" ? (
              <ErrorBlock label="No se pudieron traer los formularios de la UMP" detail={estadoDeCasos.mensaje} />
            ) : nivel.tipo === "campo" && ciudad && ciudadSinMapa ? (
              <EstadoVacio
                tamano="normal"
                icono={<MapPin size={18} />}
                titulo={cartografia.contornosFallidos ? `No se pudieron cargar los distritos de ${ciudad.nombre}` : `Los distritos de ${ciudad.nombre} no tienen contorno en la cartografía`}
                descripcion="Sus UMP siguen en la lista de la derecha y en la Tabla de UMP."
              />
            ) : nivel.tipo === "distrito" && !cartografia.cargando && !cartografia.manzanas.size ? (
              <EstadoVacio
                tamano="normal"
                icono={<MapPin size={18} />}
                titulo={cartografia.incompleta ? "No se pudo cargar la cartografía de este distrito." : "Las manzanas de la ruta no tienen cartografía en Hojas de ruta."}
              />
            ) : (
              <MapaDelRecorrido
                nivel={nivel}
                distritos={distritosVistos}
                ciudades={ciudades}
                ciudad={ciudad}
                onCiudad={irACiudad}
                distritoActual={distritoActual}
                filas={nivel.tipo === "ump" && fila ? [fila] : filasDelDistrito}
                cartografia={cartografia}
                ump={u.umpEnElMapa}
                totalDeUmp={umps.conteos.todas}
                conOcurrencias={umps.conOcurrencias}
                atraso={atraso}
                onNivel={irANivel}
                alPintar={u.alPintar}
              />
            )}
            {panelTabla.abierto ? (
              <TablaDeUmp
                modelo={umps}
                version={avance?.generated_at ?? ""}
                panel={panelTabla.props}
                onUmp={irAUmp}
                onCerrar={panelTabla.cerrar}
                onAccion={abrirAccion}
              />
            ) : null}
          </div>
          {enUmp ? (
            <BarraDeReproduccion
              reproduciendo={reproduccion.reproduciendo}
              indice={reproduccion.indice}
              total={reproduccion.total}
              momento={u.momentoDelReloj}
              onAlternar={reproduccion.alternar}
              onMover={reproduccion.mover}
            />
          ) : null}
          <footer className="mon-rgps-pie">
            <span>{conHuellaUrbana ? "Fuentes: huella urbana de los distritos, manzanas INEI 2017" : "Fuentes: distritos PlanMet, manzanas INEI 2017"}{enUmp ? " y GPS reportado en campo" : ""}</span>
            {cartografia.cargando ? <EstadoChip label="Cargando cartografía" tone="info" /> : null}
            {cartografia.incompleta ? <EstadoChip label="Cartografía incompleta" tone="warn" /> : null}
            {conGps && conGps.total > conGps.conGps ? <EstadoChip label={`${fmt(conGps.total - conGps.conGps)} sin GPS`} tone="warn" /> : null}
          </footer>
        </section>

        {enUmp && u.modeloHistoria ? (
          <HistoriaDeLaUmp
            modelo={u.modeloHistoria}
            casos={u.casosPorId}
            reproduciendo={reproduccion.reproduciendo}
            llegados={u.llegados}
            registro={u.registro}
            elegido={elegido?.id ?? null}
            onElegirCaso={u.elegirCaso}
            onCapitulo={(capitulo) => u.irAFormularios(capitulo.formularios.map((formulario) => formulario.id))}
          />
        ) : null}
      </div>

      <aside className="mon-rgps-lado" aria-label="Detalle del nivel" data-qa-geometry-member="lateral" data-qa-geometry-group="territorial-recorrido-lado" data-qa-geometry-contract="intrinsic">
        {enUmp && fila && ficha ? (
          <>
            {elegido ? <TarjetaDelCaso caso={elegido} casos={u.casos} manzanas={manzanas} /> : null}
            <FichaDelRecorrido
              ficha={ficha}
              fila={fila}
              casos={estadoDeCasos.tipo === "listo" ? u.deLaVista : null}
              cargandoCasos={estadoDeCasos.tipo === "cargando"}
              elegido={elegido?.id ?? null}
              variables={u.variables}
              momento={u.momento}
              onElegirCaso={u.elegirCaso}
              onAccion={abrirAccion}
              onSugerencia={() => escribirFoco(fila.ump, { seccion: "control", pestana: "subsanaciones", panel: null })}
            />
          </>
        ) : nivel.tipo === "distrito" && distritoActual ? (
          <LadoDistrito
            distrito={distritoActual}
            filas={filasDelDistrito}
            conOcurrencias={umps.conOcurrencias}
            onUmp={irAUmp}
          />
        ) : (
          <LadoCampo umps={umps} distritos={distritosVistos} ciudades={ciudades} ciudad={ciudad} sinContorno={sinContorno} onCiudad={irACiudad} onDistrito={irADistrito} onUmp={irAUmp} />
        )}
      </aside>

      {panelManzana.abierto && accion ? (
        <DialogoDeManzanaEnUso
          clave={accion.clave}
          umpId={accion.umpId}
          rotulo={filaDeAccion ? `UMP ${filaDeAccion.ump}, ${filaDeAccion.distrito}, manzana ${filaDeAccion.tipo.toLowerCase()} ${filaDeAccion.manzana}` : `UMP de la titular ${accion.umpId}`}
          uso={filaDeAccion?.base.uso ?? null}
          opciones={filaDeAccion?.base.uso?.consulta?.opciones ?? []}
          fase={avance?.active_route_phase === "pilot" ? "pilot" : "field"}
          panel={panelManzana.props}
          onCerrar={() => escribirFoco(filaDeAccion?.ump ?? null, { panel: null })}
          onHecho={async () => { await onRecargar?.(); }}
        />
      ) : null}
    </section>
  );
}
