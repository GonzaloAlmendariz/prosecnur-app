// Pestaña «Identidad» (antes «Estilo del cliente») de Procesamiento › Gráficos (F6.4; A6 R3; ADR 0094; dirección F6 §4.6). Dirección:
// `/graficos?pestana=identidad` (`estilo` se lee como alias). Edita `config.estilo_cliente` en `usePlanStore` (un paso deshacible por cambio) y lo guarda
// el autosave de siempre. Procedencia derivada contra los defaults del GET: «Del recetario» o «Propio» por bloque.
//
// Un solo dueño de desplazamiento (C4, No Scroll Jail): el cuerpo. La vista previa del Word acompaña pegada arriba.

import { useCallback, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import {
  ESTILO_LUGARES_LOGO,
  apiGraficosEstiloDefaults,
  apiGraficosEstiloOpciones,
  apiGraficosSubirLogo,
  type EstiloAmbito,
  type EstiloCliente,
  type EstiloLugarLogo,
} from "../../../api/graficosEstilo";
import { useSession } from "../../../lib/SessionContext";
import { useGraficosReportScope } from "../reportScope";
import { usePlanStore } from "../store";
import { useEstiloUi } from "./estiloUiStore";
import {
  conAmbito,
  conLogo,
  conNombreLogo,
  conPaso,
  conRol,
  decisionesEstilo,
  letraModificada,
  logosModificados,
  pasoEfectivo,
  pasoEfectivoRol,
  procedenciaLogo,
  procedenciaPaso,
  procedenciaRol,
  referenciaEstilo,
  sinLetra,
  sinLogo,
  sinLogos,
  sinPaso,
  sinRol,
} from "./modeloEstilo";
import { SeccionLetra } from "./SeccionLetra";
import { SeccionLegibilidad } from "./SeccionLegibilidad";
import { SeccionAntetitulo } from "./SeccionAntetitulo";
import { SeccionFormatoInforme } from "./SeccionFormatoInforme";
import { SeccionBarraFondo } from "./SeccionBarraFondo";
import { formatoInformeModificado } from "./modeloFormatoInforme";
import { IconosEditor } from "../IconosEditor";
import { ColoresRespuestas } from "./ColoresRespuestas";
import { RotulosCortos } from "./RotulosCortos";
import { cuantosRotulos } from "./modeloRotulosCortos";
import { useSubpestana, type Subpestana } from "../subpestanas/Subpestanas";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { PREFIJO_PIEZA, PiezasIdentidad, type ClavePieza } from "./PiezasIdentidad";
import { piezasIdentidad } from "./modeloPiezasIdentidad";
import { lineaVisualAplicada } from "../estiloInforme/modeloEstiloInforme";
import { usePaletasRespuestas } from "./usePaletasRespuestas";
import { MuestraIdentidad, type DatosMuestra, type LogoMuestra } from "./MuestraIdentidad";
import { TarjetaDeFormato } from "../formato/TarjetaDeFormato";
import { ListaDeFormatos } from "../formato/ListaDeFormatos";
import { PiezasDelFormato } from "../formato/PiezasDelFormato";
import { useFormatoPulso, useFormatoVigente } from "../formato/useFormatos";
import { IMAGEN_POR_DEFECTO } from "./TarjetaLogo";
import { urlDelArchivo } from "../../../api/core";
import { useVariables } from "../useVariables";
import { ESTILO_AMBITOS } from "../../../api/graficosEstilo";
import { ETIQUETA_AMBITO } from "./modeloEstilo";
import { MarcaModificado } from "./SelloProcedencia";
import { TarjetaLogo } from "./TarjetaLogo";
import { SeccionTituloLamina } from "./SeccionTituloLamina";
import { colorTituloPropio } from "./modeloTituloLamina";
import { useFormatoAplicado } from "../estiloInforme/useFormatoAplicado";
import type { MapaPresets } from "../estiloInforme/modeloEstiloInforme";
import { PulsoButton } from "../../../components/PulsoButton";
import { RotateCcw } from "../../../vendor/lucide-react";
import { useColoresPendientes } from "./ColoresPendientesAviso";
import { laminasConColoresPendientes } from "./coloresPendientes";
import "./estilo.css";

function mensajeDe(error: unknown, porDefecto: string): string {
  return error instanceof Error && error.message ? error.message : porDefecto;
}

// ID2 del rediseño (2026-10-14): las piezas, en el orden del prototipo; la elegida vive en el `foco` de la dirección.
// Revamp del formato (fase 1): el formato se elige arriba, con su tarjeta y su lista; aquí quedan las piezas editables.
const SUB_IDENTIDAD: readonly Subpestana<ClavePieza>[] = [
  { key: "colores", label: "Colores de las respuestas" },
  { key: "rotulos", label: "Rótulos cortos" },
  { key: "logos", label: "Logos" },
  { key: "letra", label: "Letra" },
  { key: "partes", label: "Portada, títulos, sección y pie" },
  { key: "iconos", label: "Íconos propios" },
];
const ID_PANEL = "f6-id-detalle";

export default function PestanaEstilo() {
  const [sub, setSub] = useSubpestana(SUB_IDENTIDAD);
  const location = useLocation();
  const scope = useGraficosReportScope(location.search);
  const { state } = useSession();
  const prepOk = !!state?.analitica_prep_ok;

  const estilo = usePlanStore((s) => s.estiloCliente);
  const scopeRules = usePlanStore((s) => s.scopeRules);
  const iconos = usePlanStore((s) => s.iconos);
  const slidesPlan = usePlanStore((s) => s.plan.slides);
  const nRotulos = usePlanStore((s) => cuantosRotulos(s.plan.rotulos_cortos));
  const formato = useFormatoVigente();
  const presetsPlan = usePlanStore((s) => s.presets);
  const formatoAplicado = useFormatoAplicado();
  const pulso = useFormatoPulso();
  const { filas: filasPaletas } = usePaletasRespuestas();
  // G7 (hallazgo 12): las láminas con colores pendientes salen de la misma fuente que el filtro del Informe.
  const laminasSinColores = laminasConColoresPendientes(useColoresPendientes().pendientes);
  const { sources } = useVariables();
  const defaults = usePlanStore((s) => s.estiloClienteDefaults);
  const setEstiloCliente = usePlanStore((s) => s.setEstiloCliente);
  const setDefaults = usePlanStore((s) => s.setEstiloClienteDefaults);
  const opciones = useEstiloUi((s) => s.opciones);
  const opcionesError = useEstiloUi((s) => s.opcionesError);
  const setOpciones = useEstiloUi((s) => s.setOpciones);
  const subiendo = useEstiloUi((s) => s.subiendo);
  const errorLogo = useEstiloUi((s) => s.errorLogo);
  const setSubiendo = useEstiloUi((s) => s.setSubiendo);
  const setErrorLogo = useEstiloUi((s) => s.setErrorLogo);

  // El catálogo no cambia con la base: se pide una vez por sesión de la app.
  useEffect(() => {
    if (opciones) return;
    let vigente = true;
    apiGraficosEstiloOpciones()
      .then((o) => { if (vigente) setOpciones(o); })
      .catch((error: unknown) => { if (vigente) setOpciones(null, mensajeDe(error, "No se pudo leer el estilo por defecto.")); });
    return () => { vigente = false; };
  }, [opciones, setOpciones]);

  // Los defaults dependen del perfil y del ámbito por defecto de la base. El autosave ya los publica con cada GET de la
  // config (también al cambiar de base); sólo se piden aquí si todavía no llegaron por esa vía.
  useEffect(() => {
    if (defaults) return;
    let vigente = true;
    apiGraficosEstiloDefaults()
      .then((d) => { if (vigente) setDefaults(d); })
      .catch(() => { /* Sin defaults del backend se compara contra el recetario (`referenciaEstilo`). */ });
    return () => { vigente = false; };
  }, [defaults, setDefaults, state?.active_base, state?.session_id]);

  const ref = referenciaEstilo(defaults);
  const decisiones = useMemo(() => decisionesEstilo(estilo, defaults), [estilo, defaults]);
  const cambiar = useCallback((f: (e: EstiloCliente) => EstiloCliente) => {
    setEstiloCliente(f(usePlanStore.getState().estiloCliente));
  }, [setEstiloCliente]);

  const subirLogo = useCallback(async (lugar: EstiloLugarLogo, archivo: File) => {
    setErrorLogo(lugar, "");
    setSubiendo(lugar, true);
    try {
      const subido = await apiGraficosSubirLogo(archivo, lugar);
      cambiar((e) => conLogo(e, lugar, subido.nombre ? { file_id: subido.fileId, nombre: subido.nombre } : { file_id: subido.fileId }));
    } catch (error) {
      setErrorLogo(lugar, mensajeDe(error, "No se pudo subir el logo."));
    } finally {
      setSubiendo(lugar, false);
    }
  }, [cambiar, setErrorLogo, setSubiendo]);

  const ambito: EstiloAmbito = estilo.ambito ?? ref.ambito ?? "proyecto";
  const paso = pasoEfectivo(estilo, ref);
  const listo = !!opciones || !!opcionesError;
  const lineaId = lineaVisualAplicada(scopeRules);
  // Las mismas paletas que cuenta el filtro Sin colores de la lista (ID4): no sólo las que exigen los gráficos para exportar.
  const paletasSinColores = filasPaletas.filter((f) => f.faltan > 0).length;
  const conLogos = logosModificados(decisiones);
  const conLetra = letraModificada(decisiones);
  const tituloPropio = colorTituloPropio(presetsPlan as MapaPresets, formatoAplicado);
  const piezas = piezasIdentidad({ paletasSinColores, laminasSinColores, conLogos, conLetra, conPartes: formatoInformeModificado(estilo) || tituloPropio, nIconos: iconos.length, nRotulos });
  // ID8: datos de la muestra viva. La escala de muestra es la primera con todos sus colores (o la primera con alguno).
  const escala = filasPaletas.find((f) => f.faltan === 0 && f.opciones.length >= 3) ?? filasPaletas.find((f) => f.faltan < f.opciones.length) ?? null;
  const logoMuestra = (lugar: EstiloLugarLogo): LogoMuestra => {
    const propio = estilo.logos?.[lugar];
    const rec = opciones?.logos.find((l) => l.lugar === lugar);
    return propio ? { src: urlDelArchivo(propio.file_id), nombre: propio.nombre ?? "Logo propio" }
      : { src: rec?.logo ? IMAGEN_POR_DEFECTO[rec.logo] ?? null : null, nombre: rec?.nombre ?? "" };
  };
  const portada = slidesPlan.find((x) => x.tipo === "p_slide_portada");
  const tituloInforme = typeof (portada?.payload as Record<string, unknown> | undefined)?.titulo === "string" ? String((portada?.payload as Record<string, unknown>).titulo) : "Informe";
  const muestra: DatosMuestra = {
    titulo: tituloInforme,
    desplazamientoPt: opciones?.pasos.find((x) => x.id === paso)?.desplazamientoPt ?? 0,
    colores: escala ? escala.opciones.map((o) => escala.colores[o]).filter((c): c is string => !!c) : [],
    respuestas: escala?.opciones ?? [],
    logos: { izquierda: logoMuestra("portada_izquierda"), derecha: logoMuestra("portada_derecha") },
  };
  const nBases = sources.length;
  const subtitulo = ambito === "base"
    ? `Cada base con su formato. Ahora: ${state?.active_base ?? "base activa"}`
    : nBases > 1 ? `Un solo formato para las ${nBases} bases` : "Un solo formato para el estudio";

  return (
    <div className="pulso-f6-estilo" data-audit-ready={listo ? "graficos-estilo" : "false"} data-qa-surface="graficos/f6-estilo">
      {/* ID1 del rediseño (2026-10-14): el ámbito va en la cabecera y rige todas las piezas. En el compartido no aplica
          (su PPT es por base: el ámbito no aplica). */}
      {/* G7 (hallazgo 25): la cabecera del kit, compacta como la de Carga, Analítica, Reglas y Plantillas. */}
      {/* R1 (2026-12-09): el nombre de la pestaña va en la cabecera del módulo; aquí queda el ámbito del formato. */}
      {scope !== "consolidated" ? (
        <div className="pulso-f6-estilo-cabecera">
          <div className="pulso-f6-estilo-ambito">
            <RadioSegmentado etiqueta="Dónde se guarda el formato" valor={ambito}
              onCambiar={(nuevo) => { if (nuevo !== ambito) cambiar((e) => conAmbito(e, nuevo)); }}
              opciones={ESTILO_AMBITOS.map((id) => ({ clave: id, rotulo: id === "proyecto" ? "Todo el estudio" : ETIQUETA_AMBITO[id].titulo }))} />
            <span className="pulso-f6-estilo-sub" title={ETIQUETA_AMBITO[ambito].explicacion}>{subtitulo}</span>
          </div>
        </div>
      ) : null}
      <div className="pulso-f6-estilo-cuerpo" data-qa-scroll-owner="estilo">
        {/* Revamp del formato (fase 1, escena 2): la tarjeta del formato vigente y la lista de formatos; debajo, sus
            piezas dibujadas y las piezas editables. */}
        <div className="pulso-formato-cabeza" data-qa-geometry-group="graficos/formato-cabeza" data-qa-geometry-contract="intrinsic">
          <TarjetaDeFormato f={formato} className="pulso-formato-tarjeta-vigente" data-qa-geometry-member />
          <ListaDeFormatos vigenteId={lineaId ?? "pulso"} />
        </div>
        <PiezasDelFormato f={formato} pulso={pulso} />
        <h3 className="pulso-f6-id-ajustes-titulo">Ajustes del formato</h3>
        <div className="pulso-f6-id-grid">
          <PiezasIdentidad piezas={piezas} actual={sub} onElegir={setSub} idPanel={ID_PANEL} />
          <div className="pulso-f6-id-detalle">
          <div className="pulso-f6-estilo-secciones" id={ID_PANEL} role="region" aria-labelledby={`${PREFIJO_PIEZA}-${sub}`}
            data-qa-geometry-group="graficos/f6-estilo-secciones" data-qa-geometry-contract="intrinsic">
            {opcionesError ? <p className="pulso-f6-estilo-error" role="alert">{opcionesError}</p> : null}
            {sub === "logos" && (<>

            <section className="pulso-f6-estilo-seccion" aria-labelledby="f6-estilo-logos-titulo" data-qa-geometry-member>
              <header className="pulso-f6-estilo-seccion-cabecera">
                <h3 id="f6-estilo-logos-titulo">Logos</h3>
                <MarcaModificado visible={logosModificados(decisiones)} />
                {logosModificados(decisiones) ? (
                  <PulsoButton variant="secondary" size="sm" onClick={() => cambiar(sinLogos)} aria-label="Volver a los logos por defecto">
                    <RotateCcw size={14} aria-hidden="true" />
                    Restablecer
                  </PulsoButton>
                ) : null}
              </header>
              <p className="pulso-f6-estilo-ayuda">El logo de cada lugar de la portada y la contraportada, en el PPT y en el Word. Si no subes uno, va el de por defecto. Sólo PNG con fondo transparente, hasta 5 MB.</p>
              <div className="pulso-f6-estilo-logos" data-qa-geometry-group="graficos/f6-estilo-logos" data-qa-geometry-contract="equal">
                {ESTILO_LUGARES_LOGO.map((lugar) => (
                  <TarjetaLogo
                    key={lugar}
                    lugar={lugar}
                    logo={estilo.logos?.[lugar]}
                    recetario={opciones?.logos.find((l) => l.lugar === lugar)}
                    procedencia={procedenciaLogo(decisiones, lugar)}
                    subiendo={!!subiendo[lugar]}
                    error={errorLogo[lugar] ?? ""}
                    onArchivo={(archivo) => void subirLogo(lugar, archivo)}
                    onQuitar={() => cambiar((e) => sinLogo(e, lugar))}
                    onNombre={(nombre) => cambiar((e) => conNombreLogo(e, lugar, nombre))}
                  />
                ))}
              </div>
            </section>
            </>)}

            {sub === "letra" && <SeccionLetra
              paso={paso}
              procedenciaPaso={procedenciaPaso(decisiones)}
              pasoRol={(rol) => pasoEfectivoRol(estilo, ref, rol)}
              rolPropio={(rol) => estilo.letra?.roles?.[rol]}
              procedenciaRol={(rol) => procedenciaRol(decisiones, rol)}
              modificada={letraModificada(decisiones)}
              opciones={opciones}
              onPaso={(p) => cambiar((e) => conPaso(e, p))}
              onSinPaso={() => cambiar(sinPaso)}
              onRol={(rol, p) => cambiar((e) => conRol(e, rol, p))}
              onSinRol={(rol) => cambiar((e) => sinRol(e, rol))}
              onSinLetra={() => cambiar(sinLetra)}
            />}
            {/* O8: negrita por elemento y modo de leyenda, para todo el informe. */}
            {sub === "letra" && <SeccionLegibilidad estilo={estilo} onCambiar={cambiar} />}
            {sub === "letra" && <SeccionAntetitulo estilo={estilo} onCambiar={cambiar} />}
            {/* Fase 3 del formato: portada, separador y línea del pie (graficos_formato_informe.R). */}
            {sub === "partes" && <SeccionFormatoInforme estilo={estilo} onCambiar={cambiar} />}
            {sub === "partes" && <SeccionTituloLamina />}

            {/* Los íconos del cliente (lámina de objetivo y capítulos) se suben aquí; la población no lleva ícono. */}
            {sub === "iconos" && (
              <section className="pulso-f6-estilo-seccion" aria-labelledby="f6-estilo-iconos-titulo" data-qa-geometry-member>
                <h3 id="f6-estilo-iconos-titulo" className="pulso-sr-only">Íconos</h3>
                <IconosEditor />
              </section>
            )}
            {sub === "colores" && <SeccionBarraFondo estilo={estilo} onCambiar={cambiar} />}
            {sub === "colores" && <ColoresRespuestas />}
            {/* U3 (2026-11-05): `plan.rotulos_cortos`, que el job aplica a datos, instrumento, plan y paletas. */}
            {sub === "rotulos" && <RotulosCortos />}
          </div>
          {/* ID8: la muestra del Word sigue junto a sus piezas (logos y letra); la del PPT la reemplazan la tarjeta y las
              piezas del formato. No en el compartido: sin logos ni letra. */}
          {scope !== "consolidated" && <MuestraIdentidad datos={muestra} />}
          </div>
        </div>
      </div>
    </div>
  );
}
