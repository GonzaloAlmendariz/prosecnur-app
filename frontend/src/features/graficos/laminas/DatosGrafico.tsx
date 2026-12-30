// Datos de un gráfico en su tarjeta del inspector: filas planas (rótulo y control), solo con lo que la salida nativa lee
// (argsDatosGrafico.ts). Lo que no cabe se edita en un panel ancho. ADR 0135 §8: tres secciones para todos los graficadores
// (gruposTarjeta.ts) y la ayuda en el "?" de cada control. Bajo un control solo queda su estado (avisos).

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, type ReactNode, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowUpRight, Filter, Rows3 } from "../../../vendor/lucide-react";
import { AyudaGlobo } from "./AyudaGlobo";
import { EnZona, useMesa } from "./editorGrafico/mesaEdicion";
import { ContextoGrafico, useEdicionUi } from "./editorGrafico/graficoEnEdicion";
import { PublicosPorMedicion } from "./comparacion/PublicosPorMedicion";
import { IrAMediciones } from "../informe/mediciones/IrAMediciones";
import { DatosDePregunta } from "./editorGrafico/DatosDePregunta";
import type { GraficadorRef } from "../../../api/graficos";
import { Switch } from "../../../components/Switch";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { aValorSelect, deValorSelect, opcionesDelSelect } from "./contenidoEspecial/AjusteRegistro";
import { usePlanStore } from "../store";
import { useGraficosRegistry } from "../useGraficosRegistry";
import VariablePicker from "../VariablePicker";
import {
  ayudaDeLaOpcion,
  camposDeDatos,
  textoAyuda,
  codigosATexto,
  codigosEmitidos,
  textoACodigos,
  CORTE_EN_CADENA,
  AYUDA_CODIGOS,
  interruptorEncendido,
  propiosDeAspecto,
  variableQueExcluye,
  type CampoDato,
} from "./argsDatosGrafico";
import { useLaminasUi } from "./laminasStore";
import { publicosDistintos, sinGruposHuerfanos } from "./argsDatosGrafico";
import { useGraficosReportScope } from "../reportScope";
import { aplicaOrden, leerAvisosOrden, varCalificada } from "./ordenCategorias";
import { useSession } from "../../../lib/SessionContext";
import { OrdenCategoriasGrafico } from "./OrdenCategoriasGrafico";
import { useCategoriasGrafico } from "./useCategoriasGrafico";
import { TwoBoxGrafico } from "./tarjetaGrafico/TwoBoxGrafico";
import { CasosGrafico } from "./CasosGrafico";
import { TopTwoBoxCruce } from "./heatmapCruce/TopTwoBoxCruce";
import { ordenAutomatico } from "./editorGrafico/ordenAutomatico";
import { ListaPreguntas } from "./ListaPreguntas";
import { indicadoresDeRanura } from "../indicadoresEnLamina";
import { PublicosGrafico } from "./publicosGrafico/PublicosGrafico";
import { usaPublicos } from "./publicosGrafico/modeloPublicos";
import { DestacarRespuestas, destacadasDe, useDestacar, GRAFICOS_CON_DESTACADAS } from "./DestacarRespuestas";
import { criteriosDelRadar, formaEfectivaRadar, rotuloTablaAuto } from "./formaRadar";
import { NotaFormaRadar } from "./NotaFormaRadar";
import { DonaCentro } from "./DonaCentro";
import { PublicoGrafico } from "./PublicoGrafico";
import { EtiquetaCortaPregunta, EtiquetasCortasPreguntas } from "./EtiquetasCortas";
import { LetraYEjeAgrupadas } from "./tarjetaGrafico/LetraYEjeAgrupadas";
import { valorDeMando } from "./mandosPorOverrides";
import { parcheDeReferencia, referenciaQueRige, sinPistaDuplicada } from "./referenciaBarraHeredada";
import { EnElWord } from "./tarjetaGrafico/EnElWord";
import { ColoresGrafico } from "./colores/ColoresGrafico";
import { PaletaDelGrafico } from "./colores/PaletaDelGrafico";
import { AvisoColorPorOpcion } from "./colores/AvisoColorPorOpcion";
import { NombresPorBase } from "./datosBase/NombresPorBase";
import { ControlComparacion, eligeQueSeCompara, esControlComparacion, QueSeCompara, seEligeEnLaComparacion } from "./comparacion";
import { RedondeoDelGrafico } from "./RedondeoDelGrafico";
import { EditorMultiapiladas } from "../multiapiladas/EditorMultiapiladas";
import { bloquesDe, tipoDeBloque } from "../multiapiladas/modeloBloques";
import { IndicePlegables } from "./tarjetaGrafico/IndicePlegables";
import { irASeccion } from "./tarjetaGrafico/irASeccion";
import { detalleALaVista, grupoDeCampo, ROTULO_INDICE, SECCIONES_TARJETA, TITULO_AGREGADOS, TITULO_GRUPO, TITULO_HEREDADO, type SeccionTarjeta } from "./gruposTarjeta";
import { Plegable } from "./tarjetaGrafico/Plegable";
import "../subpestanas/radioSegmentado.css";
import { resumenPlegado } from "./tarjetaGrafico/resumenPlegado";
import { esPropio, ranurasDelTipo, SIN_ALCANCE, valorDelTipo } from "./modeloAlcance";
import { SelloAlcance } from "./SelloAlcance";
import { SelectorCategorias } from "./SelectorCategorias";
import { FichasEscritas } from "./FichasEscritas";
import { GRUPO, NIVEL, type Sustantivo } from "./modeloSelectorCategorias";
import { CifraGrafico } from "./CifraGrafico";
import { CitasAprobadas } from "./citas/CitasAprobadas";
import { CortesNumericos } from "./CortesNumericos";
import { PartesLineas } from "./PartesLineas";
import { GruposDePregunta, GruposRespuestas } from "./GruposRespuestas";
import { avisoDetalle, preguntaDeFrecuencia } from "./modeloGruposRespuestas";
import { PublicosDeCasos } from "./PublicosDeCasos";
import { nombreBase } from "./modeloMaqueta";
import { AgruparLista } from "./AgruparLista";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { opcionesNumeroEnBotones } from "./numerosEnBotones";
import { claveConVacio, opcionesEnSegmentado, segmentacionConVacio, segmentacionFija, valorConVacio } from "./opcionesEnSegmentado";
import { campoDeslizable } from "./modeloNumeroDeslizable";
import { NumeroDeslizable } from "./NumeroDeslizable";
import { FilaSegmentada } from "./tarjetaGrafico/FilaSegmentada";
import { claveTriestado, OPCIONES_TRIESTADO, valorTriestado } from "./tarjetaGrafico/triestado";
import { rotuloConAyuda } from "./tarjetaGrafico/rotuloConAyuda";
import { graficadorToPresetType } from "../graficadorPresetMap";
import { graficadorDisplayName } from "../graficadorDisplay";
import { toast } from "../../../components/toasterStore";
import { BrechaEntreGrupos } from "./brecha/BrechaEntreGrupos";
import { MatrizCuadrantes } from "./matriz/MatrizCuadrantes";
import { EjesIndicadores } from "./cuadrantesIndicadores/EjesIndicadores";
import { NotaBaseCompartido } from "./datosBase/NotaBaseCompartido";
import { faltaBaseEnCompartido } from "./datosBase/baseEnCompartido";
import { EditorTemasEquivalentes } from "../temasEquivalentes/EditorTemasEquivalentes";
import { argsATemas, codigosComunes, patchModoRadar } from "../temasEquivalentes/temasEquivalentesModel";
import { useVariables } from "../useVariables";
import { NumeroAcotado, tieneRango } from "./NumeroAcotado";
import { DiferenciasInspector } from "./diferencias/DiferenciasInspector";
import { TarjetasDiferencias } from "./diferencias/TarjetasDiferencias";
import { admiteEntrePublicos, admiteTarjetas } from "./diferencias/modeloTarjetas";
import { argDeCruce, valorDeCruce } from "./diferencias/modeloDiferencias";
import { interruptorAplica, interruptorGuardado, parcheInterruptor } from "./diferencias/interruptorDelGrafico";
import { revelarYEnfocar } from "../revelarFila";
import { ReglaPreguntas } from "./reglaPreguntas/ReglaPreguntas";
import { conComodinDeLaRegla } from "./brecha/modeloBrechaGrupos";
import { PadronPublicos } from "./gruposPadron/PadronPublicos";
import { basesDeCobertura, llevaPadronPublicos } from "./gruposPadron/modeloPadron";
import { UniversoCategorias } from "./coberturaCategorias/UniversoCategorias";
import { esCoberturaCategorias, toleranciaAGuardar } from "./coberturaCategorias/modeloUniversoCategorias";
import type { ReglaPreguntas as Regla } from "../../../api/graficosRegla";
import { ExcluirRespuestas } from "./excluirConCifra/ExcluirRespuestas";
import { LadosEscala } from "./divergentes/LadosEscala";
import { ajusteALaVista, temaDeCampo, TITULO_TEMA, tituloDelDibujo, type TemaDeAjuste } from "./temasDeAjustes";
import { OpcionesConDibujo, seDibujan } from "./opcionesDibujadas/OpcionesConDibujo";
import { MaximoCategorias } from "./recorte/MaximoCategorias";
import { ARGS_RECORTE } from "./recorte/modeloRecorte";
import { DibujoDeBarras } from "./tarjetaGrafico/DibujoDeBarras";
import { llevaFormaDeDibujo } from "./tarjetaGrafico/formaDeDibujo";
import { GruposDelCruce } from "./cruce/GruposDelCruce";
import { ARGS_CRUCE } from "./cruce/modeloGrupos";
import { baseDeLaPregunta, cruceEnOtraBase, patchFijarBaseCruce, textoCruceEnOtraBase, type VariableDeBase } from "./cruce/baseDelCruce";
import { ARGS_LADOS, llevaLados } from "./divergentes/modeloLados";
import { conDetalle } from "./cifrasInspector/modeloCifras";
import "./datosGrafico.css";
import "./panelGrafico.css";
import { formatoConteo } from "../../../lib/formatoNumero";
import { PulsoButton } from "../../../components/PulsoButton";
import { servicioDeLaLamina } from "../encuestaConTablas";
import { filtrosDeLaLamina } from "./filtrosDeLaLamina";

type Props = {
  slideId: string; slot: string; valor: GraficadorRef;
  /** Cabeza del panel: la forma elegida con "Cambiar forma" (la pone el panel, que abre el catálogo). */
  forma?: ReactNode;
  /** Primera línea de "Formato del informe": cómo dibuja el formato vigente este gráfico (RasgosDelFormato). */
  rasgos?: ReactNode;
  /** "Cambiar en Informe" y "Cambiar en Formato": llevan a la pestaña donde se declara lo heredado. */
  onIrInforme?: () => void;
  onIrFormato?: () => void;
};

export function DatosGrafico({ slideId, slot, valor, forma, rasgos, onIrInforme, onIrFormato }: Props) {
  const updateSlotArgs = usePlanStore((s) => s.updateSlotArgs);
  const abrirEditorAmplio = useLaminasUi((s) => s.setEditorAmplio);
  const { graficadoresById } = useGraficosRegistry();
  const meta = graficadoresById[valor.graficador];
  const args = (valor.args ?? {}) as Record<string, unknown>;
  // Donde aplica el orden por gráfico (D8), su fila reemplaza al «Orden» anterior del registro.
  const conOrden = aplicaOrden(valor.graficador);
  // P21: el radar entre públicos y la serie temporal se arman con temas por público; su editor es dueño de las
  // preguntas, del orden de las mediciones y —cuando hay respuestas comunes que marcar— del indicador.
  const radarPublicos = valor.graficador === "p_radar" && args.modo === "publicos";
  const serie = valor.graficador === "p_serie_temporal";
  const { variables } = useVariables();
  const conCasillas = (radarPublicos || serie) && codigosComunes(argsATemas(args), variables).length > 0;
  const esMulti = valor.graficador === "p_barras_multiapiladas";
  // La cifra destacada tiene su propio editor (qué cifra, respuesta y texto); de la lista genérica sólo queda la pregunta.
  const cifra = valor.graficador === "p_cifra";
  const coberturaCategorias = esCoberturaCategorias(valor.graficador, args);
  // O3b-b: las citas aprobadas tienen su tarjeta de aprobación (candidatas, recorte, corrección y [sic]).
  const citas = valor.graficador === "p_citas";
  // ADR 0135 §6: el padrón de cada grupo o público (y en la cobertura, los públicos, la meta y las filas extra) se edita
  // en su control (GruposPadron, PadronPublicos), no como texto suelto.
  const padronPropio = (valor.graficador === "p_dumbbell" && args.estilo === "resumen") || llevaPadronPublicos(valor.graficador, args);
  // Los grupos se incluyen o excluyen en su lista, junto a la variable que divide (InterruptoresDeGrupos): no van dos veces.
  const conInterruptoresDeGrupos = (esMulti && bloquesDe(args).some((b) => tipoDeBloque(b) === "grupo")) || conDetalle(valor.graficador) && [...ARGS_CRUCE].some((a) => typeof args[a] === "string" && !!args[a] && (meta?.args ?? []).some((m) => m.name === a));
  // Los públicos de "Resultado por medición" van con interruptores (PublicosPorMedicion), no como texto.
  const porMedicion = valor.graficador === "p_sintesis_anios";
  const delEditor = (name: string) => (porMedicion && name === "publicos") || seEligeEnLaComparacion(valor.graficador, name) || (name === "excluir_grupos" && conInterruptoresDeGrupos) || (esMulti && DEL_EDITOR_MULTI.has(name)) || (cifra && name !== "var") || (citas && name === "citas_aprobadas") ||
    (padronPropio && (name === "universos" || name === "bases" || name === "metas" || name === "extras")) ||
    (radarPublicos || serie) && (name === "vars" || name === "orden_periodos" || (name === "corte" && conCasillas));
  const formaRadar = radarPublicos ? formaEfectivaRadar({ forma: args.forma, fallback_pocos: args.fallback_pocos, tabla: args.tabla, nCriterios: criteriosDelRadar(args) }).forma : "radar";
  // Ronda 21: «Referencia de las barras» reemplaza a «Pista gris hasta el 100%»; lo guardado en la vieja se lee en la nueva.
  const campos = sinPistaDuplicada(camposDeDatos(meta?.args ?? [], args, valor.graficador))
    // «Automática: junto al radar» miente cuando la forma efectiva es otra: sólo cambia el rótulo, no el valor.
    .map((c) => c.arg.name === "tabla" ? { ...c, opciones: c.opciones.map((o) => o.value === "auto" ? { ...o, label: rotuloTablaAuto(formaRadar, o.label) } : o) } : c)
    .filter((c) => !(conOrden && ORDEN_ANTERIOR.has(c.arg.name)) && !delEditor(c.arg.name));
  const scope = useGraficosReportScope(useLocation().search);
  const baseActiva = useSession().state?.active_base;
  // R8-1: en la brecha del resumen con regla, `vars` lleva el `base$*` del cruce (si no, el router la dibuja vacía).
  const set = (patch: Record<string, unknown>) => updateSlotArgs(slideId, slot, conComodinDeLaRegla(variables, valor.graficador, args, patch));
  const presets = usePlanStore((s) => s.presets) as Record<string, Record<string, unknown>>;
  const slidesPlan = usePlanStore((s) => s.plan.slides);
  const aplicarAlTipo = usePlanStore((s) => s.aplicarAjusteAlTipo);
  const undo = usePlanStore((s) => s.undo);
  const variable = typeof args.var === "string" ? args.var : "";
  // En el informe compartido una pregunta sin base no se califica con la activa: se pide elegirla (H9).
  const sinBaseCompartido = faltaBaseEnCompartido(variable, scope);
  // R7-1: «Dividir por» ofrece sólo las preguntas de la base de la pregunta del gráfico.
  const basePregunta = baseDeLaPregunta(variable ? { var: varCalificada(variable, baseActiva, scope) } : args, variables);
  const nVars = args.vars && typeof args.vars === "object" ? Object.keys(args.vars).length : 0;
  const filtros = Array.isArray(args.filtros) ? args.filtros.length : 0;
  // ADR 0157: una lámina de un grupo que se repite está acotada a un servicio; se nombra el servicio, no el filtro técnico.
  const servicio = servicioDeLaLamina(args, variables ?? []);
  // `filtros` no viaja en `args` (graficos_metadata.R lo reserva a su panel): manda la marca del registro.
  const admiteFiltros = meta?.admite_filtros === true || (meta?.args ?? []).some((a) => a.name === "filtros");

  // O7b: en Categorías y orden y en Cifras, cada ajuste sabe si es propio de este gráfico o viene de su tipo.
  const tipo = graficadorToPresetType(valor.graficador);
  const nTipo = tipo ? ranurasDelTipo(slidesPlan, tipo).length : 0;
  const nombreTipo = graficadorDisplayName(valor.graficador, meta).toLowerCase();
  const alcance = (c: CampoDato) => {
    const name = c.arg.name;
    // U6/U10: un mando que el motor lee de `overrides` muestra lo de `overrides` si está (lo que la lámina dibuja).
    const guardado = name === "referencia_barra" ? referenciaQueRige(args, valor.graficador) : valorDeMando(args, name, valor.graficador);
    if (!tipo || grupoDeCampo(name) === "datos" || SIN_ALCANCE.has(name)) return { valor: guardado, sello: undefined, propio: false };
    const delTipo = valorDelTipo(presets, tipo, name, c.arg.default);
    const enPreset = presets[tipo]?.[name];
    const sello = esPropio(args, name, delTipo) ? (
      <SelloAlcance nombreTipo={nombreTipo} nTipo={nTipo} ajuste={c.rotulo}
        onAplicarTipo={() => {
          aplicarAlTipo(tipo, { [name]: args[name] });
          toast.exito(`${c.rotulo}: aplicado a ${nTipo > 1 ? `los ${nTipo} gráficos` : "los gráficos"} de ${nombreTipo}`, {
            accion: { label: "Deshacer", onSelect: () => undo() },
          });
        }}
        onVolver={() => set({ [name]: enPreset === undefined || enPreset === null ? undefined : enPreset })} />
    ) : undefined;
    return { valor: guardado ?? (enPreset === null ? undefined : enPreset), sello, propio: !!sello };
  };
  // El pie de la tarjeta lleva todos los cambios propios de una vez (los mismos que muestran la marca).
  const propios = tipo ? campos.filter((c) => alcance(c).propio) : [];
  // Ítem 12: la cabecera plegada dice lo propio de adentro; el redondeo propio va por su marca en `overrides` (R4).
  // R6-4: en Aspecto también el orden, la letra, el espacio, el eje libre y lo destacado, que no son campos del registro.
  const aspectoPropio = propiosDeAspecto({
    graficador: valor.graficador, args, conOrden,
    destacadas: GRAFICOS_CON_DESTACADAS.has(valor.graficador) ? destacadasDe(valor.graficador, args) : null,
  });
  // Lo propio de este gráfico que queda plegado en "Más ajustes" se dice en su cabecera (ítem 12).
  const resumenMas = resumenPlegado([
    ...propios.filter((c) => grupoDeCampo(c.arg.name) !== "datos" && !ajusteALaVista(c.arg.name)).map((c) => c.rotulo),
    ...aspectoPropio.filter((r) => !ROTULOS_A_LA_VISTA.has(r)),
  ]);
  const aplicarTodos = () => {
    if (!tipo || !propios.length) return;
    aplicarAlTipo(tipo, Object.fromEntries(propios.map((c) => [c.arg.name, args[c.arg.name]])));
    toast.exito(`${propios.length === 1 ? "Un cambio aplicado" : `${formatoConteo(propios.length)} cambios aplicados`} a los gráficos de ${nombreTipo}`, {
      accion: { label: "Deshacer", onSelect: () => undo() },
    });
  };
  // Excluir respuestas y Corte usan las categorías de la pregunta; Excluir grupos, las de la variable de grupo.
  const grupoVar = variableQueExcluye(valor.graficador, args);
  const categoriasDe = (name: string): CategoriasFila | undefined => {
    // "Opciones y su detalle": lo que se agrupa y se suma son las respuestas de la pregunta que abre cada opción.
    if (valor.graficador === "p_opcion_frecuencia" && (name === "grupos" || name === "suma")) {
      const frecuencia = preguntaDeFrecuencia(args, variables, baseActiva ?? null);
      return { variable: frecuencia ? varCalificada(frecuencia, baseActiva, scope) : "", scope, modo: "elegir", nota: "Las marcadas se suman en una columna a la derecha." };
    }
    if (name === "excluir_opciones" || name === "opciones_otra_lamina" || name === "corte" || name === "series" || name === "segmentos_total" || name === "opcion_aparte" || name === "grupos" && valor.graficador !== "p_lineas_nivel") {
      // Varias preguntas de la misma escala (radar, divergentes): las categorías de la primera, que todas comparten.
      // Con temas por público (objeto, no lista) o con `base$*` (panorama, ADR 0134) no hay una sola lista: queda el texto.
      const primera = !variable && Array.isArray(args.vars) && typeof args.vars[0] === "string" && !args.vars[0].endsWith("$*") ? args.vars[0] : "";
      if (!variable && !primera) return nVars > 0 ? undefined : { variable: "", scope, modo: MARCA_LO_QUE_CUENTA.has(name) ? "elegir" : "excluir" };
      return { variable: varCalificada(variable || primera, baseActiva, scope), scope, modo: MARCA_LO_QUE_CUENTA.has(name) ? "elegir" : "excluir", nota: name === "opcion_aparte" ? "Las marcadas van al final, bajo una línea." : undefined, filtros: filtrosDeLaLamina(args.filtros), variasPreguntas: !variable && Array.isArray(args.vars) && args.vars.length > 1 };
    }
    // R6-15: sin `grupo` (histograma), los grupos son los del cruce (`cruces`) de las barras.
    // R7-16: por rótulo (los códigos de la lista original no son los del recodificado que agrupa el render).
    if (name === "excluir_grupos") return { variable: grupoVar ? varCalificada(grupoVar, baseActiva, scope) : "", scope, modo: "excluir", sustantivo: GRUPO, porEtiqueta: true };
    // Línea por nivel: los niveles del eje son las categorías de su `cruce` (U5).
    if (name === "grupos" && valor.graficador === "p_lineas_nivel") {
      const niveles = typeof args.cruce === "string" ? args.cruce : "";
      return {
        variable: niveles ? varCalificada(niveles, baseActiva, scope) : "", scope, modo: "elegir", vacioEsTodos: true, sustantivo: NIVEL,
        nota: "Quitar un nivel lo saca del gráfico.",
      };
    }
    return undefined;
  };
  const ordenLamina = ordenAutomatico(meta?.args ?? [], args);
  const filaDe = (c: CampoDato) => (
    <Fragment key={`${slideId}:${slot}:${c.arg.name}`}>
      {/* H2: la ayuda de «Pista gris» describe la opción elegida, no siempre «Automática». */}
      <Fila campo={{ ...c, ayuda: ayudaDeLaOpcion(c, alcance(c).valor) }} graficador={valor.graficador} valor={alcance(c).valor} sello={alcance(c).sello} categorias={categoriasDe(c.arg.name)}
            args={args} scope={scope} ordenLamina={ordenLamina} basePregunta={basePregunta} variables={variables} slideId={slideId}
            onCambio={(v) => set(valor.graficador === "p_radar" && c.arg.name === "modo" && typeof v === "string" ? patchModoRadar(args.modo, v)
              : c.arg.name === "tolerancia_pts" ? { tolerancia_pts: toleranciaAGuardar(v) }
              : c.arg.name === "referencia_barra" ? parcheDeReferencia(args, v, valor.graficador)
              : valor.graficador === "p_barras_multiapiladas" ? sinGruposHuerfanos(args, { [c.arg.name]: v }) : { [c.arg.name]: v })} />
      {/* H2: «Un color por opción» encendido sobre una lista sin colores dice por qué no se ve. */}
      {c.arg.name === "colorear_por_opcion" && interruptorEncendido(c.arg, alcance(c).valor) && <AvisoColorPorOpcion valor={valor} />}
      {/* Oleada I2, ítem 7: elegido el cruce, sus grupos con su n; un clic manda uno de pocos casos a Excluir grupos. */}
      {ARGS_CRUCE.has(c.arg.name) && cruce && conDetalle(valor.graficador) && <GruposDelCruce graficador={valor.graficador} scope={scope} args={args} onExcluir={(meta?.args ?? []).some((a) => a.name === "excluir_grupos") ? (excluidos) => set({ excluir_grupos: excluidos.length ? excluidos : null }) : undefined} />}
      {radarPublicos && c.arg.name === "forma" && <NotaFormaRadar args={args} />}
      {radarPublicos && c.arg.name === "modo" && <EditorTemasEquivalentes tipo="radar" args={args} onCambio={set} />}
    </Fragment>
  );
  // Oleada I2, ítem 4: en la divergente, los tres args de los lados van en un solo control (LadosEscala).
  const deLados = (c: CampoDato) => llevaLados(valor.graficador) && ARGS_LADOS.has(c.arg.name);
  // Con qué se hace el gráfico va entero en Variables: las preguntas y la variable de grupo en una tarjeta, cada lista de
  // respuestas o de partes en la suya, y lo demás (nivel, unidad, alcance) en otra.
  const deDatos = campos.filter((c) => grupoDeCampo(c.arg.name) === "datos" && !deLados(c));
  const camposVariables = deDatos.filter(esDeVariables);
  const camposLista = deDatos.filter((c) => !esDeVariables(c) && esDeLista(c));
  const camposAlcance = deDatos.filter((c) => !esDeVariables(c) && !esDeLista(c));
  // Los ajustes van por tema, una tarjeta por cada uno (temasDeAjustes.ts); lo poco usado, plegado en "Más ajustes".
  const deAjustes = campos.filter((c) => grupoDeCampo(c.arg.name) !== "datos" && !deLados(c));
  const delTema = (t: TemaDeAjuste) => deAjustes.filter((c) => temaDeCampo(c.arg.name) === t && ajusteALaVista(c.arg.name)).map(filaDe);
  const plegados = deAjustes.filter((c) => !ajusteALaVista(c.arg.name)).map(filaDe);
  const masAbierto = useLaminasUi((s) => s.masAjustesAbierto);
  const alternarMas = useLaminasUi((s) => s.alternarMasAjustes);
  const abrirMas = useLaminasUi((s) => s.abrirMasAjustes);
  const [formatoAbierto, setFormatoAbierto] = useState(false);
  const abrirFormato = useCallback(() => setFormatoAbierto(true), []);
  const onAlternarMas = useCallback(() => alternarMas(), [alternarMas]);
  const onAbrirMas = useCallback(() => abrirMas(), [abrirMas]);

  // ADR 0128: «Diferencias entre grupos» reemplaza al nivel de significancia de Cifras. El interruptor es el
  // `mostrar_significancia` del gráfico (guardado, del tipo o el default del registro); el nivel es de la regla del estudio.
  const destacar = useDestacar(slideId, slot, valor, scope);
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const mesa = useMesa();
  const grafico = useMemo(() => ({ slideId, slot }), [slideId, slot]);
  /** Un control del gráfico, esté en el panel o en la zona de variables. */
  const buscarControl = (selector: string): HTMLElement | null =>
    mesa?.variables?.querySelector<HTMLElement>(selector) ?? tarjetaRef.current?.querySelector<HTMLElement>(selector) ?? null;
  const idAgregados = useId();
  const argSig = (meta?.args ?? []).find((a) => a.name === "mostrar_significancia");
  const argCruce = argDeCruce((meta?.args ?? []).map((a) => a.name));
  const cruce = argCruce ? valorDeCruce(args[argCruce]) : "";
  const nombreCruce = cruce.includes("$") ? cruce.slice(cruce.lastIndexOf("$") + 1) : cruce;
  const etiquetaCruce = cruce ? variables.find((v) => v.name === nombreCruce || `${v.source}$${v.name}` === cruce)?.label ?? null : null;
  // U11: un `overrides.mostrar_significancia` viejo manda, como en el motor; en multiapiladas sólo el modo «cruce» marca.
  const sigGuardada = interruptorGuardado(args) ?? (tipo ? presets[tipo]?.mostrar_significancia : undefined);
  const sigAplica = !!argSig && interruptorAplica(argSig, meta?.args ?? [], args);
  // F3.4: en los gráficos de indicadores las letras salen de indicadores_resumen(); su interruptor es una fila de Datos.
  const letrasDelIndicador = indicadoresDeRanura(valor.graficador, "vars").soloIndicadores;
  // ADR 0129: una lámina de total (un gráfico, sin cruce) puede llevar tarjetas de diferencias en vez de marcas; en la
  // de dos gráficos, cada uno las suyas (U2 del checklist del mazo).
  const tipoLamina = slidesPlan.find((x) => x.id === slideId)?.tipo ?? "";
  const conTarjetas = admiteTarjetas(tipoLamina, valor.graficador, cruce, slot);
  // ADR 0138: el contraste de dos bases, el radar por públicos y el panorama admiten tarjetas entre públicos.
  const conPublicos = admiteEntrePublicos(tipoLamina, valor.graficador, args);
  const abrirSeccion = useLaminasUi((s) => s.abrirSeccionTarjeta);
  const agregarCruce = () => {
    // H4: "Variable de grupo" vive en Datos; se marca como la reciente antes de llevar el foco.
    abrirSeccion("datos");
    useEdicionUi.setState({ vista: "variables" });
    requestAnimationFrame(() => {
      const campo = argCruce ? buscarControl(`[data-campo="${argCruce}"]`) : null;
      if (!campo?.querySelector("button, input, [tabindex]")) {
        toast.info('La pregunta que divide el gráfico se elige en "Variable de grupo", en Datos.');
        return;
      }
      revelarYEnfocar(campo);
    });
  };
  // ADR 0138: lleva a donde se declaran los temas por público (Datos), como "Elegir variable".
  const irAlEmparejado = () => {
    abrirSeccion("datos");
    useEdicionUi.setState({ vista: "variables" });
    requestAnimationFrame(() => {
      const campo = buscarControl('[data-campo="emparejado"], .pulso-teq');
      if (campo) revelarYEnfocar(campo);
    });
  };

  // GI4 (19-12): grupos fijos, a la vista y siempre en el mismo orden: Datos, Forma (con sus Agregados), Detalle de la
  // forma y, al pie, plegado, Formato del informe. Cada grupo se oculta si ese tipo no tiene nada en él (`.pulso-f6-grupo:not(:has(...))`).
  const conPregunta = variable && !sinBaseCompartido ? varCalificada(variable, baseActiva, scope) : "";
  // Donde la lista del orden está a la vista, las respuestas se destacan en ella; con una escala, que no se reordena, en fichas.
  const categorias = useCategoriasGrafico(conOrden ? conPregunta : "", scope, valor.graficador);
  const listaConEstrellas = conOrden && !!conPregunta && !!destacar && (categorias.fase === "cargando" || (categorias.fase === "lista" && !leerAvisosOrden(categorias.datos).escala));
  const filtro = admiteFiltros && (
    <div className="pulso-f6-dato pulso-f6-dato-con-accion pulso-mesa-suelto">
      <span className="pulso-f6-dato-rotulo">
        Filtro de casos
        {filtros ? <span className="pulso-f6-dato-estado">{filtros} {filtros === 1 ? "condición" : "condiciones"}</span> : null}
      </span>
      <PulsoButton variant="secondary" size="sm" onClick={() => abrirEditorAmplio({ slideId, slot })}>
        <Filter size={14} aria-hidden="true" />
        {filtros ? "Editar" : "Agregar"}
      </PulsoButton>
    </div>
  );
  return (
    <ContextoGrafico.Provider value={grafico}>
    <div className="pulso-f6-datos pulso-f6-panel-grafico" ref={tarjetaRef} data-qa-geometry-group="graficos/f6-datos" data-qa-geometry-contract="intrinsic">
      {forma}
      {!mesa && <IndicePlegables tarjeta={tarjetaRef} entradas={ENTRADAS_INDICE} etiqueta="Secciones del gráfico" onAbrir={() => undefined} seguir />}
      <GrupoFijo seccion="datos">
        <EnZona zona="variables">
          {esMulti && <EditorMultiapiladas key={`${slideId}:${slot}`} memoriaKey={`${slideId}:${slot}`} args={args} onArgs={set}>{filtro}</EditorMultiapiladas>}
          {valor.graficador === "p_dumbbell" && <BrechaEntreGrupos ordenLamina={ordenLamina} args={args} onCambio={set} />}
          {eligeQueSeCompara(valor.graficador) && <QueSeCompara graficador={valor.graficador} ordenLamina={ordenLamina} args={args} onCambio={set} />}
          {valor.graficador === "p_matriz_cuadrantes" && <MatrizCuadrantes args={args} onCambio={set} />}
          {valor.graficador === "p_cuadrantes_indicadores" && <EjesIndicadores args={args} onCambio={set} />}
          {serie && <EditorTemasEquivalentes tipo="serie" args={args} onCambio={set} />}
          {/* ADR 0140: en la cobertura por categorías las bases van antes de la variable y su universo, sin padrón ni meta. */}
          {coberturaCategorias && <PadronPublicos graficador={valor.graficador} args={args} scope={scope} onCambio={set} soloBases />}
          {camposVariables.length > 0 && <div className="pulso-mesa-campos">{camposVariables.map(filaDe)}</div>}
          {valor.graficador !== "p_dumbbell" && !coberturaCategorias && llevaPadronPublicos(valor.graficador, args) && (
            <PadronPublicos graficador={valor.graficador} args={args} scope={scope} onCambio={set} />
          )}
          {sinBaseCompartido && <NotaBaseCompartido />}
          {servicio && (
            <div className="pulso-f6-dato" data-campo="servicio">
              <span className="pulso-f6-dato-rotulo">Servicio</span>
              <span className="pulso-f6-dato-control">{servicio.etiqueta}</span>
            </div>
          )}
          {camposAlcance.length > 0 && <div className="pulso-mesa-campos">{camposAlcance.map(filaDe)}</div>}
          {camposLista.map((c) => <div key={c.arg.name} className="pulso-mesa-campos">{filaDe(c)}</div>)}
          {cifra && <CifraGrafico args={args} variable={conPregunta} scope={scope} onCambio={set} />}
          {citas && <CitasAprobadas args={args} variable={conPregunta} onCambio={set} />}
          {porMedicion && <PublicosPorMedicion args={args} onCambio={set} />}
          {porMedicion && <IrAMediciones />}
          {!esMulti && filtro}
        </EnZona>
      </GrupoFijo>
      {/* Forma: lo que cuenta y lo que se le suma (Agregados). La forma elegida encabeza el panel. */}
      <GrupoFijo seccion="forma">
        <Tarjeta titulo={tituloDelDibujo(valor.graficador)} tema="dibujo">
        {llevaFormaDeDibujo(valor.graficador) && <DibujoDeBarras slideId={slideId} slot={slot} valor={valor} />}
        {delTema("dibujo")}
        {campos.some(deLados) && <LadosEscala id={`${slideId}-${slot}-lados`} graficador={valor.graficador} scope={scope} args={args} onCambio={set} respaldo={campos.filter(deLados).map(filaDe)} />}
        </Tarjeta>
        <div className="pulso-f6-agregados" role="group" aria-labelledby={`${idAgregados}-titulo`} data-qa="agregados">
          <h5 className="pulso-f6-agregados-titulo" id={`${idAgregados}-titulo`}>{TITULO_AGREGADOS}</h5>
          <div className="pulso-f6-agregados-cuerpo">
            <TwoBoxGrafico slideId={slideId} slot={slot} valor={valor} onAbrirBloques={() => {
              const bloques = mesa ? buscarControl(".pulso-mapi") : null;
              if (bloques) { useEdicionUi.setState({ vista: "variables" }); requestAnimationFrame(() => revelarYEnfocar(bloques)); } else irASeccion(tarjetaRef.current, "datos", { enfocar: false });
            }} />
            {/* ADR 0137: la columna Top Two Box del mapa de calor por cruce, que el motor lee de `overrides`. */}
            {valor.graficador === "p_heatmap_cruce" && (
              <TopTwoBoxCruce id={`${slideId}-${slot}-top2box`} args={args} scope={scope} variable={conPregunta} onCambio={set} />
            )}
            {(conTarjetas || conPublicos) && (
              <TarjetasDiferencias slideId={slideId} slot={slot} modos={{ grupos: conTarjetas, publicos: conPublicos }} onIrAlEmparejado={irAlEmparejado} />
            )}
            {argSig && sigAplica && argCruce && !conTarjetas && !conPublicos && !letrasDelIndicador && (
              <DiferenciasInspector
                slideId={slideId} slot={slot}
                encendido={interruptorEncendido(argSig, sigGuardada)}
                cruce={cruce}
                etiquetaCruce={etiquetaCruce}
                onAlternar={(v) => set(parcheInterruptor(args, v))}
                onAgregarCruce={agregarCruce}
                onQuitarCruce={() => set({ [argCruce]: null })}
              />
            )}
          </div>
        </div>
        <Tarjeta titulo="Colores" tema="colores">
          <ColoresGrafico slideId={slideId} slot={slot} valor={valor} argsDelRegistro={meta?.args ?? []} />
          <PaletaDelGrafico valor={valor} />
        </Tarjeta>
      </GrupoFijo>
      {/* Detalle de la forma: orden, cuántas categorías y rótulos cortos a la vista; lo poco usado, plegado. */}
      <GrupoFijo seccion="detalle">
        {(["publicos", "diferencia"] as const).map((t) => <Tarjeta key={t} titulo={t === "publicos" && args.cruce ? "Grupos" : TITULO_TEMA[t]} tema={t}>{delTema(t)}</Tarjeta>)}
        <Tarjeta titulo={conOrden && conPregunta ? "Respuestas" : TITULO_TEMA.orden} tema="orden">
        {conOrden && conPregunta && (
          <OrdenCategoriasGrafico variable={conPregunta} graficador={valor.graficador} args={args} scope={scope} onCambio={(o) => set({ orden_categorias: o })} destacar={destacar} />
        )}
        {listaConEstrellas && <DestacarRespuestas slideId={slideId} slot={slot} valor={valor} scope={scope} enLista />}
        {delTema("orden")}
        {!listaConEstrellas && <DestacarRespuestas slideId={slideId} slot={slot} valor={valor} scope={scope} />}
        </Tarjeta>
        {(["cifras", "ejes", "textos"] as const).map((t) => <Fragment key={t}><Tarjeta titulo={TITULO_TEMA[t]} tema={t}>
        {delTema(t)}
        {/* R4: método y decimales propios, como excepción a la regla del informe. */}
        {t === "cifras" && <RedondeoDelGrafico graficador={valor.graficador} args={args} scope={scope} onCambio={(ov) => set({ overrides: ov })} />}
        {t === "textos" && <>
        {variable && !cifra && <EtiquetaCortaPregunta args={args} variable={variable} onCambio={(ov) => set({ overrides: ov })} />}
        {/* U9: en la multiapilada de una barra por pregunta, una etiqueta corta por pregunta. */}
        {esMulti && !variable && <EtiquetasCortasPreguntas slideId={slideId} args={args} onCambio={(ov) => set({ overrides: ov })} />}
        </>}
        </Tarjeta></Fragment>)}
        <div className="pulso-f6-mas-ajustes">
          <Plegable clave="mas-ajustes" titulo="Más ajustes" abierta={masAbierto} onAlternar={onAlternarMas} onAbrir={onAbrirMas} resumen={resumenMas}>
            {plegados}
            {/* U12: letra de categorías y cifras y eje libre, que la lámina nativa lee de `overrides`. */}
            <LetraYEjeAgrupadas key={`${slideId}:${slot}`} graficador={valor.graficador} args={args} onCambio={(ov) => set({ overrides: ov })} />
            <CasosGrafico slideId={slideId} slot={slot} valor={valor} />
            <DonaCentro slideId={slideId} slot={slot} valor={valor} />
            <PublicoGrafico slideId={slideId} slot={slot} valor={valor} />
            <EnElWord slideId={slideId} slot={slot} valor={valor} argsDelRegistro={meta?.args ?? []} />
          </Plegable>
        </div>
      </GrupoFijo>
      {/* Lo que viene del informe y del formato: se consulta poco, así que va plegado. */}
      <div className="pulso-f6-mas-ajustes pulso-f6-heredado">
        <Plegable clave="heredado" titulo={TITULO_HEREDADO} abierta={formatoAbierto} onAlternar={() => setFormatoAbierto((v) => !v)} onAbrir={abrirFormato}>
          {rasgos}
          {(onIrInforme || onIrFormato) && (
            <div className="pulso-f6-heredado-acciones" data-qa="heredado-acciones">
              {onIrInforme && <PulsoButton variant="secondary" size="sm" onClick={onIrInforme}>Cambiar en Informe <ArrowUpRight size={14} aria-hidden="true" /></PulsoButton>}
              {onIrFormato && <PulsoButton variant="secondary" size="sm" onClick={onIrFormato}>Cambiar en Formato <ArrowUpRight size={14} aria-hidden="true" /></PulsoButton>}
            </div>
          )}
        </Plegable>
      </div>
      {propios.length > 0 && (
        <div className="pulso-f6-dato pulso-f6-alcance-pie" data-qa="ajustes-del-tipo">
          <span className="pulso-f6-dato-rotulo">
            {propios.length === 1 ? "Un ajuste es sólo de este gráfico" : `${formatoConteo(propios.length)} ajustes son sólo de este gráfico`}
          </span>
          <PulsoButton variant="secondary" size="sm" className="pulso-f6-dato-accion" onClick={aplicarTodos}>
            Aplicar a {nTipo > 1 ? `los ${nTipo} gráficos` : "todos los gráficos"} de {nombreTipo}
          </PulsoButton>
        </div>
      )}
    </div>
    </ContextoGrafico.Provider>
  );
}

/** Los campos que eligen preguntas de la base. */
const esDeVariables = (c: CampoDato): boolean => c.control === "variable" || c.control === "variable_opcional" || c.control === "variables" || c.control === "regla_preguntas" || c.arg.name === "modo";

/** Los campos que se eligen en una lista: cada uno en su tarjeta. */
const esDeLista = (c: CampoDato): boolean => c.control === "codigos" || c.control === "partes" || c.control === "grupos_lista" || c.control === "universo_categorias" || c.control === "nombres_base";

/** Un tema de los ajustes, en su tarjeta. Sin nada para ese tipo de gráfico no se ve (mesaEdicion.css). */
function Tarjeta({ titulo, tema, children }: { titulo: string; tema: TemaDeAjuste | "colores"; children: ReactNode }) {
  const id = useId();
  return (
    <div className="pulso-mesa-tarjeta" role="group" aria-labelledby={id} data-tema={tema}>
      <h5 className="pulso-mesa-tarjeta-titulo" id={id}>{titulo}</h5>
      <div className="pulso-mesa-tarjeta-cuerpo">{children}</div>
    </div>
  );
}

/** Los campos de respuestas donde se marca lo que cuenta, no lo que se quita. */
const MARCA_LO_QUE_CUENTA: ReadonlySet<string> = new Set(["corte", "opcion_aparte"]);

/** Los rótulos de `propiosDeAspecto` que el Detalle muestra a la vista: no se cuentan en la cabecera de "Más ajustes". */
const ROTULOS_A_LA_VISTA: ReadonlySet<string> = new Set(["Orden", "Destacar"]);

/** Lo que el editor de las multiapiladas escribe por su cuenta (modeloBloques.ts): no se repite como campo suelto. */
const DEL_EDITOR_MULTI: ReadonlySet<string> = new Set(["modo", "vars", "var", "cruces", "bloques", "titulos_grupo"]);

/** El índice del panel: sus tres grupos y lo heredado, con el rótulo corto. */
const ENTRADAS_INDICE = [
  ...SECCIONES_TARJETA.map((s) => ({ clave: s as string, rotulo: ROTULO_INDICE[s], titulo: TITULO_GRUPO[s] })),
  { clave: "heredado", rotulo: "Formato", titulo: TITULO_HEREDADO },
];

/** Un grupo fijo del panel del gráfico: título y cuerpo, sin plegar (GI4). Se oculta si queda vacío (CSS). */
function GrupoFijo({ seccion, children }: { seccion: SeccionTarjeta; children: ReactNode }) {
  const id = useId();
  return (
    <section className="pulso-f6-grupo is-abierta is-fija is-por-temas" data-seccion-tarjeta={seccion} aria-labelledby={`${id}-titulo`}>
      <h4 className="pulso-f6-grupo-titulo pulso-f6-grupo-titulo-fijo" id={`${id}-titulo`}>{TITULO_GRUPO[seccion]}</h4>
      <div className="pulso-f6-grupo-cuerpo" data-qa-geometry-group="graficos/f6-grupo-cuerpo" data-qa-geometry-contract="intrinsic">
        {children}
      </div>
    </section>
  );
}

// H5 (checklist de usabilidad, 2026-11-05): donde rige el orden por gráfico, `invertir_barras` es un segundo «Invertir»
// que el motor no lee para el orden pedido: `.goc_traducir` escribe el orden ya invertido según
// `orden_categorias.invertir`, y con un orden pedido en horizontal la agrupada fuerza `invertir_barras` a TRUE
// (graficador_barras_agrupadas.R, F1). Queda un solo mando, el «Invertir» de «Orden»; el valor guardado no se toca.
const ORDEN_ANTERIOR = new Set(["orden_barras", "ordenar_categorias", "invertir_barras"]);

function Ayuda({ id, rotulo, detalle }: { id?: string; rotulo: string; detalle: string }) {
  return <AyudaGlobo id={id} rotulo={rotulo} detalle={detalle} />;
}

export { rotuloConAyuda } from "./tarjetaGrafico/rotuloConAyuda";

type CategoriasFila = {
  variable: string; scope: "active" | "consolidated"; modo: "excluir" | "elegir";
  /** Lo que dice la marca, si no es «se excluye» ni «forma el corte». */
  nota?: string;
  /** «elegir» donde nada guardado es todos (H9). */
  vacioEsTodos?: boolean;
  sustantivo?: Sustantivo;
  /** Guarda rótulos, no códigos (Excluir grupos, R7-16). */
  porEtiqueta?: boolean;
  /** Los filtros de la lámina como texto: las cifras de las fichas salen sobre su base (ADR 0157). */
  filtros?: string;
  variasPreguntas?: boolean;
};

function Fila({ campo, graficador, valor, onCambio, sello, categorias, args, scope, sinCifra = false, ordenLamina = null, basePregunta = null, variables = [], slideId }: {
  campo: CampoDato; graficador: string; valor: unknown; onCambio: (v: unknown) => void; sello?: ReactNode;
  /** La lámina, para que la regla no prometa su conteo si la vista previa falló (R9-2). */
  slideId?: string;
  /** Cómo ordena la lámina las preguntas de una lista, si no es en el orden de la lista. */
  ordenLamina?: string | null;
  /** La base de la pregunta del gráfico: «Dividir por» sólo ofrece las suyas (R7-1). */
  basePregunta?: string | null;
  /** Las preguntas del estudio, para saber si el cruce existe en la base de la pregunta (R7-18). */
  variables?: ReturnType<typeof useVariables>["variables"];
  /** Oleada I2, ítem 5: el control de siempre, sin la línea de corte (el respaldo de MaximoCategorias). */
  sinCifra?: boolean;
  /** El alcance del informe (activo o compartido): el conteo de la regla se pide sobre las mismas fuentes que la vista previa. */
  scope: "active" | "consolidated";
  /** Los args del gráfico, para los controles que leen otros args (las preguntas del mapa en «Agrupar en la lista»). */
  args: Readonly<Record<string, unknown>>;
  /** Para los campos de códigos que son categorías de una pregunta: cuál y cómo se marcan. */
  categorias?: CategoriasFila;
}) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const { arg, rotulo, ayuda, detalle, control, placeholder } = campo;
  // ADR 0135 §8: la guarda (C40) y la descripción del registro van en el «?» del rótulo, en todas las formas de fila.
  // Los campos de categorías suman lo que significa marcar una ficha.
  const marcas = control === "codigos" && categorias
    ? categorias.nota ?? (categorias.modo === "excluir" ? "Sin la marca, no sale en el gráfico ni en su base." : "Las marcadas forman el corte.")
    : null;
  const texto = textoAyuda(ayuda, marcas, detalle);
  const describe = texto ? idAyuda : undefined;
  const globo = <Ayuda id={idAyuda} rotulo={rotulo} detalle={texto} />;
  const segmentos = control === "opciones" ? opcionesEnSegmentado(campo.opciones, valor) : null;
  // Vacío quiere decir "Todas": un deslizador lo mostraría en su mínimo, como si hubiera un tope guardado.
  const deslizable = control === "numero" && !(placeholder && (arg.default === null || arg.default === undefined)) ? campoDeslizable(arg) : null;
  const etiqueta = (
    <label className="pulso-f6-dato-rotulo" htmlFor={id}>
      {rotuloConAyuda(rotulo, texto ? globo : null)}
      {sello}
    </label>
  );
  if (control === "numero" && ARGS_RECORTE.has(arg.name) && conDetalle(graficador) && !sinCifra) return <MaximoCategorias id={id} rotulo={rotulo} marcas={<>{globo}{sello}</>} graficador={graficador} scope={scope} args={args} argName={arg.name} valor={valor} porDefecto={arg.default} min={typeof arg.min === "number" ? arg.min : 1} onCambio={onCambio} respaldo={<Fila campo={campo} graficador={graficador} valor={valor} onCambio={onCambio} sello={sello} categorias={categorias} args={args} scope={scope} basePregunta={basePregunta} variables={variables} sinCifra />} />;
  if (control === "variable" || control === "variable_opcional") {
    const esCruce = ARGS_CRUCE.has(arg.name);
    const otraBase = esCruce ? cruceEnOtraBase(args, variables) : null;
    return (
      <div className="pulso-f6-dato is-apilado" data-campo={arg.name}>
        {etiqueta}
        <div id={id} className="pulso-f6-dato-control">
          <VariablePicker
            value={typeof valor === "string" ? valor : null}
            onChange={(v) => onCambio(v ?? (control === "variable_opcional" ? null : ""))}
            allowEmpty={control === "variable_opcional"}
            placeholder={control === "variable_opcional" ? "Sin grupos" : "Falta la pregunta"}
            soloBase={esCruce ? basePregunta : null}
            // Ronda 18: la variable de la cobertura por categorías se elige entre las bases de la lámina y se guarda con
            // el prefijo de la base que cuenta (sin él, se resolvía contra la base activa).
            soloBases={graficador === "p_cobertura" ? basesDeCobertura(args) : null}
            fuenteInicial={graficador === "p_cobertura" ? basesDeCobertura(args)[0] : undefined}
            // Ronda 19 (F3): una ref guardada sin prefijo («p6») se lee en la primera base de la lámina, como la cuenta el motor.
            baseDeRefSuelta={graficador === "p_cobertura" ? basesDeCobertura(args)[0] ?? null : null}
            // ADR 0153 §5: qué ranuras citan indicadores y qué tipos admiten (indicadoresEnLamina.ts).
            {...indicadoresDeRanura(graficador, arg.name)}
          />
        </div>
        <DatosDePregunta valor={valor} />
        {otraBase && (
          <span className="pulso-f6-dato-ayuda is-aviso" role={otraBase.existeEnBasePregunta ? "note" : "alert"} data-qa="cruce-otra-base">
            {textoCruceEnOtraBase(otraBase)}
            {otraBase.existeEnBasePregunta && (
              <>{" "}<PulsoButton variant="secondary" size="sm" onClick={() => onCambio(patchFijarBaseCruce(args, otraBase)[otraBase.arg])}>Fijar base</PulsoButton></>
            )}
          </span>
        )}
      </div>
    );
  }
  // Q2-11: con `base$*` las preguntas se eligen por público (una ficha por base, ordenable); no un selector vacío por cada una.
  if (control === "variables" && usaPublicos(valor)) {
    return (
      <div className="pulso-f6-dato is-apilado" data-campo={arg.name}>
        <span className="pulso-f6-dato-rotulo" id={`${id}-publicos`}>
          Públicos
          <Ayuda rotulo="Públicos" detalle="Todas las preguntas de escala de cada público. El orden es el de las filas del gráfico." />
          {sello}
        </span>
        <PublicosGrafico id={id} graficador={graficador} valor={valor} describe={`${id}-publicos`} onCambio={onCambio} />
      </div>
    );
  }
  if (control === "variables") {
    const detalle = arg.name === "frecuencias" ? avisoDetalle(args, variables, basePregunta) : null;
    return (
      <div className="pulso-f6-dato is-apilado">
        {etiqueta}
        <div id={id} className="pulso-f6-dato-control">
          <ListaPreguntas ordenLamina={ordenLamina} valor={valor} onCambio={onCambio} describe={describe} {...indicadoresDeRanura(graficador, arg.name)} />
        </div>
        {detalle && <span className="pulso-f6-dato-ayuda">{detalle}</span>}
      </div>
    );
  }
  if (control === "nombres_base") return <NombresPorBase argName={arg.name} rotulo={rotulo} ayuda={ayuda} valor={valor} onCambio={(p) => onCambio(p[arg.name])} />;
  if (esControlComparacion(control)) return <ControlComparacion campo={campo} valor={valor} args={args} ayuda={texto} onCambio={onCambio} />;
  if (control === "interruptor") {
    // Sin valor guardado manda el default del registro: un interruptor apagado sobre un dibujo encendido mentiría.
    const encendido = interruptorEncendido(arg, valor);
    return (
      <div className="pulso-f6-dato">
        <span className="pulso-f6-dato-rotulo" id={id}>{rotuloConAyuda(rotulo, texto ? globo : null)}{sello}</span>
        <Switch checked={encendido} ariaLabel={rotulo} onToggle={() => onCambio(!encendido)} />
      </div>
    );
  }
  // Ronda 18: un bool sin default cuyo NULL decide el motor, en tres estados (tarjetaGrafico/triestado.ts).
  if (control === "triestado") return <FilaSegmentada id={id} rotulo={rotulo} marcas={<>{globo}{sello}</>} segmentos={segmentacionFija(OPCIONES_TRIESTADO)} valor={claveTriestado(valor)} onCambio={(k) => onCambio(valorTriestado(k))} qa={`triestado-${arg.name}`} />;
  // Lo que cambia la forma del gráfico se elige por su dibujo (opcionesDibujadas/), si todas las opciones lo tienen.
  if (control === "opciones" && !campo.aviso) {
    const dibujadas = campo.opcionVacia ? [{ value: "", label: campo.opcionVacia }, ...campo.opciones] : campo.opciones;
    if (seDibujan(graficador, arg.name, dibujadas)) return (
      <OpcionesConDibujo id={id} rotulo={rotulo} marcas={<>{globo}{sello}</>} graficador={graficador} arg={arg.name} opciones={dibujadas}
        valor={campo.opcionVacia ? claveConVacio(valor, campo.opciones) : typeof valor === "string" ? valor : String(arg.default ?? "")}
        onCambio={(k) => onCambio(campo.opcionVacia ? valorConVacio(k) : k)} />
    );
  }
  // B8 (ronda 20): con opción vacía («Como el gráfico») va siempre en segmentado; elegirla borra el valor.
  if (control === "opciones" && campo.opcionVacia) return <FilaSegmentada id={id} rotulo={rotulo} marcas={<>{globo}{sello}</>} segmentos={segmentacionConVacio(campo.opcionVacia, campo.opciones)} valor={claveConVacio(valor, campo.opciones)} onCambio={(k) => onCambio(valorConVacio(k))} qa={`opciones-${arg.name}`} />;
  // Ítem 9 (2026-11-08): hasta tres opciones cortas, a la vista en un segmentado (opcionesEnSegmentado.ts).
  if (control === "opciones" && segmentos) return <FilaSegmentada id={id} rotulo={rotulo} marcas={<>{globo}{sello}</>} segmentos={segmentos} valor={typeof valor === "string" ? valor : String(arg.default ?? "")} onCambio={onCambio} />;
  if (control === "opciones") {
    // Un valor guardado con una opción retirada (6a) se ve como actual y lleva su aviso; al cambiarlo ya no vuelve.
    const idAviso = `${id}-aviso`;
    const describeSelect = [describe, campo.aviso ? idAviso : undefined].filter(Boolean).join(" ") || undefined;
    const elegida = typeof valor === "string" ? valor : String(arg.default ?? "");
    const actualSelect = campo.opciones.some((o) => o.value === elegida) ? aValorSelect(elegida) : "";
    return (
      <div className="pulso-f6-dato">
        {etiqueta}
        {/* G4 (hallazgo 18): el select del kit (portal con el acento del módulo, búsqueda por tecleo); la descripción de cada
            opción va dentro del menú. */}
        <PulsoSelect id={id} size="sm" className="pulso-f6-dato-select" describedBy={describeSelect}
          value={actualSelect} options={opcionesDelSelect(campo.opciones)} onValueChange={(v) => onCambio(deValorSelect(v))} />
        {campo.aviso && <span id={idAviso} className="pulso-f6-dato-ayuda" role="note">{campo.aviso}</span>}
      </div>
    );
  }
  // Decimales y nivel de significancia: pocos valores posibles, como botones en vez de un número a escribir.
  const enBotones = control === "numero" ? opcionesNumeroEnBotones(arg, valor) : null;
  if (enBotones) {
    const actual = typeof valor === "number" ? valor : typeof arg.default === "number" ? arg.default : enBotones[0].valor;
    return (
      <div className="pulso-f6-dato">
        <span className="pulso-f6-dato-rotulo" id={id}>{rotuloConAyuda(rotulo, texto ? globo : null)}{sello}</span>
        <RadioSegmentado etiqueta={rotulo} ancho valor={String(actual)} opciones={enBotones.map((o) => ({ clave: String(o.valor), rotulo: o.rotulo }))}
          onCambiar={(k) => onCambio(Number(k))} />
      </div>
    );
  }
  // Ítem 11 (2026-11-08): los acotados de Aspecto con pocos pasos se arrastran (numeroDeslizable.ts).
  if (deslizable) return <NumeroDeslizable id={id} rotulo={rotulo} marcas={<>{globo}{sello}</>} rango={deslizable} valor={valor} porDefecto={arg.default} onCambio={onCambio} />;
  if (control === "numero" && tieneRango(arg)) {
    return (
      <div className="pulso-f6-dato">
        {etiqueta}
        <NumeroAcotado id={id} rotulo={rotulo} arg={arg} valor={valor} describe={describe}
          placeholder={placeholder ?? (arg.default !== undefined && arg.default !== null ? String(arg.default) : "")} onCambio={onCambio} />
      </div>
    );
  }
  if (control === "numero") {
    return (
      <div className="pulso-f6-dato">
        {etiqueta}
        <input id={id} type="number" className="pulso-f6-input pulso-f6-dato-numero" aria-describedby={describe}
          value={typeof valor === "number" ? valor : ""}
          placeholder={placeholder ?? (arg.default !== undefined && arg.default !== null ? String(arg.default) : "")}
          min={arg.min} max={arg.max} step={arg.step ?? "any"}
          onChange={(e) => onCambio(e.target.value === "" ? null : Number(e.target.value))} />
      </div>
    );
  }
  if (control === "regla_preguntas") {
    return <ReglaPreguntas rotulo={rotulo} ayuda={texto} graficador={graficador} args={args} valor={valor} scope={scope}
      slideId={slideId} onCambio={(r: Regla) => onCambio(r)} />;
  }
  if (control === "universo_categorias") return <UniversoCategorias rotulo={rotulo} ayuda={texto} args={args} valor={valor} scope={scope} onCambio={onCambio} />;
  if (control === "grupos_lista") {
    return <AgruparLista id={id} etiqueta={etiqueta} nota={null} valor={valor} args={args} onCambio={onCambio} />;
  }
  if (control === "partes" && arg.name === "grupos") {
    if (graficador === "p_casos_publico") return <GruposRespuestas id={id} etiqueta={etiqueta} rotulo={rotulo} valor={valor} onCambio={onCambio} nombreOpcion="Base"
      opciones={[...new Set(variables.map((v) => v.source ?? ""))].filter(Boolean).map((b) => ({ codigo: b, etiqueta: nombreBase(b) }))} />;
    return <GruposDePregunta id={id} etiqueta={etiqueta} rotulo={rotulo} valor={valor} onCambio={onCambio} variable={categorias?.variable ?? ""}
      scope={categorias?.scope ?? "active"} graficador={graficador}
      falta={graficador === "p_opcion_frecuencia" && args.var ? "Falta elegir la pregunta de cada opción." : "Falta elegir la pregunta."} />;
  }
  if (arg.name === "bases" && graficador === "p_casos_publico") return <PublicosDeCasos etiqueta={etiqueta} rotulo={rotulo} args={args} onCambio={onCambio} />;
  if (control === "partes") {
    return <PartesLineas id={id} arg={arg.name} etiqueta={etiqueta} nota={null} valor={valor} variable={categorias?.variable ?? ""}
      scope={categorias?.scope ?? "active"} graficador={graficador} onCambio={onCambio} />;
  }
  if (control === "codigos" && (arg.name === "cortes" || arg.name === "cortes_chip") && placeholder) {
    return <CortesNumericos id={id} etiqueta={etiqueta} nota={null} describe={describe} defectos={textoACodigos(placeholder)} valor={valor} onCambio={onCambio} />;
  }
  if (control === "codigos") {
    const comoTexto = (
      <div className="pulso-f6-dato is-apilado">
        {etiqueta}
        <FichasEscritas id={id} rotulo={rotulo} valores={textoACodigos(codigosATexto(valor))} describe={describe}
          placeholder={placeholder ? `p. ej. ${textoACodigos(placeholder)[0] ?? placeholder}` : arg.name === "cortes" ? "p. ej. 50" : undefined}
          onCambio={(codigos) => onCambio(codigosEmitidos(codigos.join(", "), graficador, arg.name))} />
      </div>
    );
    // Con la pregunta elegida, sus categorías como fichas; el texto queda de respaldo (sin lista).
    if (!categorias) return comoTexto;
    // Oleada I2, ítem 1: la ayuda de escribir códigos es del respaldo; las fichas no la llevan.
    const etiquetaFichas = ayuda === AYUDA_CODIGOS ? <label className="pulso-f6-dato-rotulo" htmlFor={id}>{rotuloConAyuda(rotulo, textoAyuda(marcas, detalle) ? <Ayuda id={idAyuda} rotulo={rotulo} detalle={textoAyuda(marcas, detalle)} /> : null)}{sello}</label> : etiqueta;
    if (arg.name === "excluir_opciones" && conDetalle(graficador)) return <ExcluirRespuestas id={id} etiqueta={etiquetaFichas} variable={categorias.variable} variasPreguntas={categorias.variasPreguntas} scope={categorias.scope} graficador={graficador} args={args} argName={arg.name} valor={valor} textoRespaldo={comoTexto} onCambio={onCambio} />;
    return (
      <SelectorCategorias id={id} etiqueta={etiquetaFichas} variable={categorias.variable} scope={categorias.scope} graficador={graficador}
        valor={valor} modo={categorias.modo} vacioEsTodos={categorias.vacioEsTodos} sustantivo={categorias.sustantivo} porEtiqueta={categorias.porEtiqueta} textoRespaldo={comoTexto}
        filtros={categorias.filtros} variasPreguntas={categorias.variasPreguntas}
        nota={null}
        onCambio={(cods) => onCambio(arg.name === "corte" && CORTE_EN_CADENA.has(graficador) ? cods.join(",") : cods)} />
    );
  }
  return <FilaTexto rotulo={rotulo} ayuda={texto} placeholder={placeholder} valor={typeof valor === "string" ? valor : ""} onCambio={(t) => onCambio(t)} sello={sello} />;
}

function FilaTexto({ rotulo, ayuda, placeholder = null, valor, onCambio, sello }: {
  rotulo: string; ayuda: string; placeholder?: string | null; valor: string; onCambio: (t: string) => void; sello?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="pulso-f6-dato is-apilado">
      <label className="pulso-f6-dato-rotulo" htmlFor={id}>{rotuloConAyuda(rotulo, ayuda ? <Ayuda id={`${id}-ayuda`} rotulo={rotulo} detalle={ayuda} /> : null)}{sello}</label>
      <input id={id} className="pulso-f6-input" value={valor} placeholder={placeholder ?? undefined}
        aria-describedby={ayuda ? `${id}-ayuda` : undefined} onChange={(e) => onCambio(e.target.value)} />
    </div>
  );
}
