// Pestaña «Reglas» (antes «Estilo del informe») de Procesamiento › Gráficos (A10 W-E; decisiones 28–29). Dirección:
// `/graficos?pestana=reglas` (`estilo-informe` se lee como alias). Trae a Láminas lo que sólo vivía en el «Estilo global» del editor anterior: texto
// de la base (C48), cálculos (C50), paletas (C51), línea visual (C52) y la parte del Word que se decide (C49 reducida).
// Los íconos (C53) son otra rebanada.
//
// Escribe en `usePlanStore` (un paso deshacible por cambio) y lo guarda el autosave de siempre: en la base activa o, con
// `scope=consolidado`, en el borrador del informe compartido. Habilitada en los dos alcances (`disponibilidadInforme`).
//
// Un solo dueño de desplazamiento (C4, No Scroll Jail): el cuerpo.

import { useOptionalSession } from "../../../lib/SessionContext";
import { useCallback, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useGraficosReportScope } from "../reportScope";
import { usePlanStore } from "../store";
import { usePresetsMetadata } from "../usePresetsMetadata";
import { usePresetsDefaults } from "../usePresetsDefaults";
import { disponibilidadInforme } from "./disponibilidadInforme";
import {
  ARG_FORMATO,
  ARG_NOTA,
  ARG_SUFIJO,
  PRESET_BASE,
  conArg,
  conDecimales,
  conDecimalesEnTodas,
  conMetodo,
  conMetodoEnTodas,
  defaultDeArg,
  filasCalculos,
  notaRedondeo,
  sinCalculos,
  textoBase,
  volverAlFormato,
  type MapaPresets,
} from "./modeloEstiloInforme";
import { useFormatoAplicado } from "./useFormatoAplicado";
import { SeccionCalculos, type AccionesCalculos } from "./SeccionCalculos";
import { SeccionTextoBase } from "./SeccionTextoBase";
import { SeccionOtros } from "./SeccionOtros";
import { LecturaRedondeo, LecturaRegla } from "./LecturaRegla";
import { ejemploRedondeo, lecturaBase, lecturaCasos, lecturaOtros } from "./modeloLecturaRegla";
import { reglaGeneral } from "./reglaRedondeo";
import { ayudaOtros } from "../vistaGeneral/interruptorOtrosModel";
import { modoMultibaseDelPlan } from "../modoMultibase";
import { SeccionCasos } from "./SeccionCasos";
import { useEffect } from "react";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { NivelesReglas } from "./NivelesReglas";
import { excepcionesDelPlan, nombresPropiosDeBase } from "./excepcionesPlan";
import { describirRedondeo } from "../laminas/modeloRedondeoGrafico";
import { graficadorToPresetType } from "../graficadorPresetMap";
import { parseBaseLabels } from "../laminas/datosBase/nombresPorBaseModel";
import { GRAFICOS_CON_CASOS, opcionCasos } from "../laminas/CasosGrafico";
import { tituloQueSale } from "../laminas/tituloQueSale";
import { ARG_NOTA_MODO, ARG_NOTA_TEXTO, conModoNota, conTextoNota, leerNota } from "./notaRedondeo";
import { conCasosJunto, leerCasosJunto } from "./casosJunto";
import { ARG_SUFIJO_POR_BASE, conSufijoDeBase, leerSufijosPorBase } from "./sufijoPorBase";
import { useVariables } from "../useVariables";
import { TabHeading } from "../../../components/TabHeading";
import { PESTANAS_GRAFICOS } from "../pestanaGraficos";
// Los sellos «Del recetario»/«Propio» y «Modificado» son los de «Estilo del cliente»: se reusa su hoja, no se copian.
import "../estilo/estilo.css";
import "./estiloInforme.css";
import { nBasesPrincipalesDeEstado } from "../../../lib/tablasDependientes";

// R1 del rediseño (2026-10-15): una sola página con las reglas apiladas (antes subpestañas Base y notas · Cálculos ·
// Casos). El `foco` de un enlace viejo (`calculos`, `casos`, `base`) lleva a su regla. La línea visual vive en Identidad (D3).
const REGLA_DE_FOCO: Readonly<Record<string, string>> = { calculos: "redondeo", redondeo: "redondeo", casos: "casos", base: "base", otros: "otros" };

// G6 (2026-11-14): la cabecera es la del kit (TabHeading compacta, como Carga y Analítica) con el nombre y el ícono de
// la pestaña en el rail; el ámbito es la única línea que dice a qué salidas aplican las reglas.
const PESTANA_REGLAS = PESTANAS_GRAFICOS.find((p) => p.key === "reglas") ?? PESTANAS_GRAFICOS[0];

export default function PestanaEstiloInforme() {
  const { foco } = useSeccion("procesamiento");
  const location = useLocation();
  const scope = useGraficosReportScope(location.search);
  const sesion = useOptionalSession();
  const disponibilidad = disponibilidadInforme(scope, sesion?.state?.estudio_processing_mode === "independent_siblings");

  const { presets: catalogo, presetsByName, loading: cargandoCatalogo, error: errorCatalogo } = usePresetsMetadata();
  const { presets: defaults, loading: cargandoDefaults } = usePresetsDefaults();
  const presets = usePlanStore((s) => s.presets);
  const setPresets = usePlanStore((s) => s.setPresets);
  const { sources: fuentes, multi, variables: variablesPlan } = useVariables();
  const bases = multi ? fuentes.map((f) => f.name) : [];

  const metaBase = presetsByName[PRESET_BASE];
  // El sello "Propio" sale sólo si el proyecto cambió algo después de aplicar el formato: se compara contra sus presets.
  const formato = useFormatoAplicado();
  const texto = textoBase(presets, defaults, metaBase, formato);
  const nota = notaRedondeo(presets, defaults, metaBase, formato);
  const filas = useMemo(() => filasCalculos(catalogo, presets, defaults, formato), [catalogo, presets, defaults, formato]);

  // Se lee el estado vivo al escribir: dos cambios seguidos no se pisan con un cierre viejo.
  const cambiarPresets = useCallback((f: (p: MapaPresets) => MapaPresets) => {
    const actual = usePlanStore.getState().presets;
    const siguiente = f(actual);
    if (siguiente !== actual) setPresets(siguiente);
  }, [setPresets]);

  const defaultBase = useCallback(
    (arg: string) => defaultDeArg(defaults, metaBase, PRESET_BASE, arg),
    [defaults, metaBase],
  );

  const acciones: AccionesCalculos = {
    onMetodo: (fila, metodo) => cambiarPresets((p) => conMetodo(p, fila, metodo)),
    onDecimales: (fila, dec) => cambiarPresets((p) => conDecimales(p, fila, dec)),
    onVolverFila: (fila) => cambiarPresets((p) => sinCalculos(p, fila, formato)),
    onMetodoEnTodas: (metodo) => cambiarPresets((p) => conMetodoEnTodas(p, filas, metodo)),
    onDecimalesEnTodas: (dec) => cambiarPresets((p) => conDecimalesEnTodas(p, filas, dec)),
    onNota: (activa) => cambiarPresets((p) => conArg(p, PRESET_BASE, ARG_NOTA, activa, nota.porDefecto)),
    onModoNota: (modo) => cambiarPresets((p) => conModoNota(p, modo)),
    onTextoNota: (texto) => cambiarPresets((p) => conTextoNota(p, texto)),
    onVolverTodo: () => cambiarPresets((p) => filas.reduce((acc, fila) => sinCalculos(acc, fila, formato),
      volverAlFormato(p, PRESET_BASE, [ARG_NOTA, ARG_NOTA_MODO, ARG_NOTA_TEXTO], formato))),
  };

  const slidesPlan = usePlanStore((s) => s.plan.slides);
  // R5: los gráficos con casos propios («Siempre» / «Nunca» en su tarjeta) se listan bajo la regla.
  const excepcionesCasos = useMemo(() => excepcionesDelPlan(slidesPlan,
    (graficador, args) => (GRAFICOS_CON_CASOS.has(graficador) ? ({ siempre: "Siempre", nunca: "Nunca", informe: null } as const)[opcionCasos(args)] : null),
    (s) => tituloQueSale(s, variablesPlan, "Lámina")), [slidesPlan, variablesPlan]);
  // R4: los gráficos con su propio método o decimales.
  const excepcionesRedondeo = useMemo(() => excepcionesDelPlan(slidesPlan, (g, args) => {
    const fila = filas.find((f) => f.preset === graficadorToPresetType(g));
    return fila ? describirRedondeo(args, fila) : null;
  }, (s) => tituloQueSale(s, variablesPlan, "Lámina")), [slidesPlan, variablesPlan, filas]);
  // R6: los gráficos que nombran a sus públicos con otra palabra («Nombre de cada público» en su tarjeta).
  const excepcionesBase = useMemo(() => excepcionesDelPlan(slidesPlan, (_g, args) => nombresPropiosDeBase(args, parseBaseLabels),
    (s) => tituloQueSale(s, variablesPlan, "Lámina")), [slidesPlan, variablesPlan]);
  // R7 (D4): «Otros» es regla del informe; el Informe sólo enlaza aquí.
  const autoOtros = usePlanStore((s) => s.autoOtrosSlides);
  const setAutoOtros = usePlanStore((s) => s.setAutoOtrosSlides);
  const ayudaOtrosRegla = ayudaOtros(modoMultibaseDelPlan(sesion?.state?.estudio_processing_mode, nBasesPrincipalesDeEstado(sesion?.state), sesion?.state?.active_base, scope));
  // R8: lo que cada regla produce en una lámina.
  const notaLeida = { ...nota, ...leerNota(presets, nota.activa) };
  const regla = reglaGeneral(filas);
  const ejemplo = ejemploRedondeo(regla.metodo, regla.decimales, notaLeida.modo, notaLeida.texto);
  const casos = leerCasosJunto(presets);
  const cargando = cargandoCatalogo || cargandoDefaults;
  // Un enlace con `foco` lleva a su regla una vez montada (sin robar el foco del teclado). Desplaza sólo el cuerpo, que
  // es el dueño del scroll: `scrollIntoView` movía también el marco de la página y escondía la barra del informe (G6).
  const cuerpoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = foco ? REGLA_DE_FOCO[foco] : undefined;
    const cuerpo = cuerpoRef.current;
    const regla = id ? document.getElementById(`regla-${id}`) : null;
    if (!cuerpo || !regla || cargando) return;
    cuerpo.scrollTop += regla.getBoundingClientRect().top - cuerpo.getBoundingClientRect().top - parseFloat(getComputedStyle(regla).scrollMarginTop || "0");
  }, [foco, cargando]);
  const estadoCatalogo = cargandoCatalogo
    ? "Cargando el estilo por defecto"
    : errorCatalogo
      ? `No se pudo leer el estilo por defecto: ${errorCatalogo}`
      : undefined;
  const estadoCalculos = estadoCatalogo ?? (filas.length === 0 ? "Ningún tipo de gráfico del catálogo rotula porcentajes." : undefined);

  return (
    <div
      className="pulso-f6-informe"
      data-audit-ready={cargando ? "false" : "graficos-estilo-informe"}
      data-qa-surface="graficos/f6-estilo-informe"
      data-scope={scope}
    >
      <div className="pulso-f6-reglas-cabecera">
        <TabHeading
          variante="compacta"
          eyebrow="Gráficos"
          titulo={PESTANA_REGLAS.label}
          icono={PESTANA_REGLAS.icon}
          control={<p className="pulso-f6-reglas-ambito" role="note">{disponibilidad.ambito}</p>}
        />
      </div>
      <div ref={cuerpoRef} className="pulso-f6-informe-cuerpo" data-qa-scroll-owner="estilo-informe">
        <div
          className="pulso-f6-informe-secciones pulso-f6-reglas-secciones"
          data-qa-geometry-group="graficos/f6-estilo-informe-secciones"
          data-qa-geometry-contract="intrinsic"
        >
          <NivelesReglas />
          <div id="regla-redondeo" className="pulso-f6-regla" data-qa-geometry-member>
            <SeccionCalculos filas={filas} nota={notaLeida} acciones={acciones} estado={estadoCalculos} excepciones={excepcionesRedondeo} />
            {filas.length > 0 && <LecturaRedondeo ejemplo={ejemplo} decimales={regla.decimales} />}
          </div>
          <div id="regla-casos" className="pulso-f6-regla" data-qa-geometry-member>
            <SeccionCasos casos={casos} onCambiar={(c) => cambiarPresets((p) => conCasosJunto(p, c))} excepciones={excepcionesCasos} />
            <LecturaRegla regla="casos junto al porcentaje" lectura={lecturaCasos(casos, excepcionesCasos.length)} />
          </div>
          <div id="regla-base" className="pulso-f6-regla" data-qa-geometry-member>
          <SeccionTextoBase
            texto={texto}
            onCambiar={(arg, valor) => cambiarPresets((p) => conArg(p, PRESET_BASE, arg, valor, defaultBase(arg)))}
            onVolver={(arg) => cambiarPresets((p) => volverAlFormato(p, PRESET_BASE, [arg], formato))}
            onVolverTodo={() => cambiarPresets((p) => volverAlFormato(p, PRESET_BASE, [ARG_FORMATO, ARG_SUFIJO, ARG_SUFIJO_POR_BASE], formato))}
            bases={bases}
            sufijosPorBase={leerSufijosPorBase(presets)}
            onSufijoDeBase={(base, palabra) => cambiarPresets((p) => conSufijoDeBase(p, base, palabra))}
            excepciones={excepcionesBase}
          />
            <LecturaRegla regla="texto de la base" lectura={lecturaBase(texto.formato.valor, texto.sufijo.valor, bases, leerSufijosPorBase(presets))} />
          </div>
          <div id="regla-otros" className="pulso-f6-regla" data-qa-geometry-member>
            <SeccionOtros encendido={autoOtros} ayuda={ayudaOtrosRegla} onCambiar={setAutoOtros} />
            <LecturaRegla regla="respuestas Otros" lectura={lecturaOtros(autoOtros)} />
          </div>
        </div>
      </div>
    </div>
  );
}
