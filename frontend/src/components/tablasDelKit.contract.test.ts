import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { esDeLaSuperficiePublicada, puedeEscribirTabla } from "../features/dashboard/tablero/superficiePublicada";

/**
 * **L28 — una tabla nueva usa components/PulsoTable.**
 *
 * PulsoTable declara el ancho de cada columna, deja una línea por celda con el
 * texto entero en `title`, alinea las cifras y pega la cabecera: lo que cada
 * `<table>` a mano resolvía a su manera y el censo encontró recortado.
 *
 * RATCHET: el conteo de `<table` escritas a mano por archivo sólo puede BAJAR.
 * Subir un conteo o abrir un archivo nuevo con `<table` falla; al migrar una a
 * PulsoTable se baja su conteo aquí (y si llega a cero, se borra la entrada).
 * Foto del 2026-10-28: 83 archivos, 106 tablas.
 *
 * La superficie publicada del tablero (`features/dashboard/tablero/superficiePublicada.ts`,
 * ADR 0151 §11) viaja al visor y no puede importar PulsoTable: dentro de ella solo
 * los archivos de `TABLAS_DE_LA_SUPERFICIE` quedan fuera; cualquier otro sigue contando.
 *
 * Monitoreo queda fuera mientras lo trabaja su sesión. Las tablas de Cálculo
 * con la gramática `cmv2-tabla` (contrato V9) están en la foto: si PulsoTable
 * las reemplaza o conviven es decisión pendiente del dueño.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Los impresos A4 de Material de campo (guion, fichas de operador, prueba del correo) son tablas de papel: sin
// scroll, cabecera fija ni recorte; PulsoTable es de pantalla.
const FUERA_DE_ALCANCE = ["features/monitoreo/", "features/recopiladores/impreso/"];
const PRIMITIVA = "components/PulsoTable.tsx";

const SNAPSHOT_TABLAS: Record<string, number> = {
  "features/analitica/MetadatosEditor.tsx": 1,
  "features/analitica/panes/PanelBasePane.tsx": 2,
  "features/calcMuestra/ComponenteTablas.tsx": 2,
  // La tabla de metas por actor era la de Actores (2026-11-12): Actores pasó a PulsoTable y la tabla a mano se mudó a Meta.
  "features/calcMuestra/general/MetaAcreditacion.tsx": 1,
  "features/calcMuestra/general/EstratosGeneral.tsx": 1,
  "features/calcMuestra/general/FichaCorrida.tsx": 1,
  "features/calcMuestra/general/RepartoEstratosGrafico.tsx": 1,
  "features/calcMuestra/general/ResultadosComponentes.tsx": 1,
  "features/calcMuestra/general/ResumenMarcoDeclarado.tsx": 2,
  "features/calcMuestra/general/TablaUnidades.tsx": 1,
  "features/calcMuestra/universidad/aulas/AulasObjetivoTab.tsx": 1,
  "features/calcMuestra/universidad/aulas/CertificacionFacultadCard.tsx": 1,
  "features/calcMuestra/universidad/aulas/ClassroomMethodPanels.tsx": 1,
  "features/calcMuestra/universidad/aulas/ClassroomReplacementPanels.tsx": 2,
  "features/calcMuestra/universidad/aulas/ClassroomSelectionPanels.tsx": 2,
  "features/calcMuestra/universidad/aulas/DescuentoRepetidosPanel.tsx": 1,
  "features/calcMuestra/universidad/aulas/EfectividadExplicadaCard.tsx": 2,
  "features/calcMuestra/universidad/aulas/MargenPorFacultadCard.tsx": 1,
  "features/calcMuestra/universidad/aulas/PresupuestoVisitasCard.tsx": 1,
  "features/calcMuestra/universidad/aulas/SexoPorFacultadCard.tsx": 1,
  "features/calcMuestra/universidad/aulas/SustentoDimensionamientoCard.tsx": 1,
  "features/calcMuestra/universidad/aulas/relato/escenas/EscenaEstratos.tsx": 1,
  "features/calcMuestra/universidad/aulas/relato/escenas/EscenaProbabilidades.tsx": 1,
  "features/calcMuestra/universidad/aulas/relato/escenas/EscenaSorteo.tsx": 1,
  "features/calcMuestra/universidad/aulas/relato/escenas/EscenaTitulares.tsx": 1,
  "features/calcMuestra/universidad/calculo/CalculoCursosHorarioFacultadTab.tsx": 1,
  "features/calcMuestra/universidad/calculo/CalculoDisenoTab.tsx": 1,
  "features/calcMuestra/universidad/calculo/CalculoDistribucionTab.tsx": 3,
  "features/calcMuestra/universidad/calculo/CalculoPropuestasTab.tsx": 1,
  "features/calcMuestra/universidad/calculo/CertezaCoberturaPanel.tsx": 1,
  "features/calcMuestra/universidad/criterios/CriteriosGeneralesCard.tsx": 1,
  "features/calcMuestra/universidad/criterios/FichaPorFacultadCard.tsx": 1,
  "features/calcMuestra/universidad/definicion/RankingDesempenoCard.tsx": 1,
  "features/calcMuestra/universidad/marco/AlumnosPorChMarcoTab.tsx": 1,
  "features/calcMuestra/universidad/marco/CriteriosEmbudoVivo.tsx": 1,
  "features/calcMuestra/universidad/marco/FacultadRadiografiaCard.tsx": 1,
  "features/calcMuestra/universidad/marco/MatrizCascadaCriterios.tsx": 1,
  "features/calcMuestra/universidad/marco/PanoramaCursosHorario.tsx": 1,
  "features/calcMuestra/universidad/marco/TipoSesionRadiografia.tsx": 1,
  "features/calcMuestra/universidad/salidas/HistorialCorridas.tsx": 1,
  "features/calcMuestra/universidad/salidas/SalidasEntregablesTab.tsx": 1,
  "features/calcMuestra/universidad/salidas/SalidasResultadosTab.tsx": 1,
  "features/calcMuestra/universidad/salidas/SeleccionComparadaCard.tsx": 1,
  "features/carga/ArmonizacionFilaEditor.tsx": 1,
  "features/carga/FuentesEmparejamientoTabla.tsx": 1,
  "features/carga/ImportarBloquesDialog.tsx": 2,
  "features/carga/MapaBasesPanel.tsx": 1,
  "features/carga/SavNormalizationReviewDialog.tsx": 1,
  "features/carga/fuentes/VariableComparadaTarjeta.tsx": 1,
  "features/carga/fuentes/VistaPreviaFormularioPublicado.tsx": 1,
  // R21: la tabla del mapa se movió a MapaDeCodigosSegmento, que la usan el origen y las adicionales.
  "features/carga/segmentos/MapaDeCodigosSegmento.tsx": 1,
  "features/carga/segmentos/SegmentosPanel.tsx": 1,
  "features/codificacion/AgruparCategoriasCodificador.tsx": 3,
  "features/graficos/estiloInforme/SeccionCalculos.tsx": 1,
  // La tabla de variables del gráfico es un editor: cada celda es un selector con su barra y el alto sale del enunciado.
  // PulsoTable es de una línea por celda, para leer.
  // Hoja editable (ADR 0171): cifra y casos por celda, pegado desde Excel y la medición actual fija a la derecha.
  "features/graficos/informe/mediciones/TablaMediciones.tsx": 1,
  "features/graficos/laminas/editorGrafico/TablaVariables.tsx": 1,
  "features/graficos/laminas/selectores/MedidasEstandar.tsx": 1,
  "features/procesamiento/ProcessingSheetViewer.tsx": 1,
  "features/recopiladores/AccessSection.tsx": 1,
  "features/recopiladores/OrigenDiferencias.tsx": 1,
  "features/recopiladores/PlanSection.tsx": 1,
  "features/recopiladores/correos/contactos/CruceDeVariables.tsx": 1,
  "features/recopiladores/correos/contactos/ListaDeContactos.tsx": 1,
  // 2026-11-16: matriz de cuota (filas por la primera dimensión, columnas agrupadas por las otras): PulsoTable no
  // tiene cabecera en dos niveles y en una línea las celdas de 3 dimensiones salían cortadas por la izquierda.
  "features/recopiladores/territorial/CuotaPorUnidad.tsx": 1,
  "features/xlsformEditor/choiceFilters/MatrizCascada.tsx": 1,
  "features/xlsformEditor/choiceFilters/MatrizPorOpcion.tsx": 1,
  "features/xlsformEditor/listas/OpcionesChips.tsx": 1,
  "features/xlsformEditor/pestanas/ProbarRestriccion.tsx": 1,
  "features/xlsformEditor/resumen/TablaSecciones.tsx": 1,
  "features/xlsformEditor/sheets/TablaHoja.tsx": 1,
  "features/xlsformEditor/shell/RuleWizard.tsx": 1,
  "features/xlsformEditor/shell/VistaCuestionario.tsx": 1,
};

/**
 * La misma regla para las tablas hechas con roles ARIA (`role="table"` sobre un `div`): también son tablas a
 * mano. Foto del 2026-12-01; mismo ratchet que `SNAPSHOT_TABLAS`. Un `<table role="table">` cuenta una sola
 * vez, en la foto de arriba.
 */
const SNAPSHOT_TABLAS_ARIA: Record<string, number> = {
  "features/analitica/comparativos/ResumenDelComparativo.tsx": 1,
  "features/analitica/comparativos/TablaDelComparativo.tsx": 1,
  "features/analitica/cruces/TablaCruzada.tsx": 1,
  "features/analitica/datos/PanelDeVariables.tsx": 1,
  // Sin commit al tomar la foto (otra sesión, indicadores de Analítica): si no se commitean, se quitan de aquí.
  "features/analitica/indicadores/analisis/GraficoDeCuadrantes.tsx": 1,
  // Sin commit al tomar la foto (otra sesión, indicadores de Analítica): si no se commitean, se quitan de aquí.
  "features/analitica/indicadores/analisis/ResultadoDeAnalisis.tsx": 3,
  "features/analitica/indicadores/CatalogoDeIndicadores.tsx": 1,
  // Sin commit al tomar la foto (otra sesión, indicadores de Analítica): si no se commitean, se quitan de aquí.
  "features/analitica/indicadores/VistaMatriz.tsx": 1,
  "features/analitica/libro/PanelDelLibro.tsx": 1,
  "features/analitica/ponderacion/TablaDeMetas.tsx": 1,
  "features/analitica/tablas/HojaDeFrecuencias.tsx": 1,
  "features/calcMuestra/universidad/criterios/TipoSesionPorFacultad.tsx": 1,
  "features/calcMuestra/universidad/definicion/HistoricoEstudioPanel.tsx": 1,
  "features/calcMuestra/universidad/definicion/RecorridoEstudioPanel.tsx": 1,
  "features/calcMuestra/universidad/marco/MarcoConsistenciaTab.tsx": 1,
  "features/carga/actualizar/QueCambia.tsx": 1,
  "features/carga/ChoiceMappingReviewDialog.tsx": 1,
  "features/carga/independiente/IndependentSiblingsWizard.tsx": 5,
  "features/carga/independiente/SmDecisionSuite.tsx": 2,
  "features/carga/pestanas/variables/TablaDeVariables.tsx": 1,
  "features/carga/SavBundleImportPanel.tsx": 1,
  "features/codificacion/aplicar/DetalleAplicar.tsx": 1,
  "features/codificacion/aplicar/RespuestasDeAplicar.tsx": 1,
  "features/codificacion/tabla/TablaCodificar.tsx": 1,
  "features/hojasRuta/mapa/cuotas/EditorDimension.tsx": 2,
  "features/hojasRuta/mapa/cuotas/EditorSedes.tsx": 2,
  "features/hojasRuta/mapa/poblacion/PoblacionPaneles.tsx": 1,
  "features/procesamiento/estado/PanelArchivos.tsx": 1,
  "features/procesamiento/estado/PanelBases.tsx": 1,
  // 2026-12-01: Traspaso a Monitoreo (ADR 0155 §3). PulsoTable deja una línea por celda y el prototipo aprobado pide
  // dos (el insumo y su dato, el módulo y su lugar) sin recortar el dato: grilla con subgrid y roles de tabla.
  "features/recopiladores/campanas/TraspasoAMonitoreo.tsx": 1,
  "features/validacion/cierre/DecisionesAplicadas.tsx": 1,
  "features/validacion/hallazgos/EstadosDeHallazgos.tsx": 1,
  "features/validacion/hallazgos/vistas/MatrizPorCaso.tsx": 1,
  "features/validacion/hallazgos/vistas/TablaDeCasos.tsx": 1,
  "features/validacion/tabs/explorar/TablaCalor.tsx": 1,
};

function sinComentarios(codigo: string): string {
  return codigo.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function archivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) return archivos(ruta);
    if (!/\.tsx$/.test(entrada.name) || /\.(test|spec)\.tsx$/.test(entrada.name)) return [];
    return [ruta];
  });
}

/** Los `role="table"` que no van sobre un `<table>`. */
function tablasAria(codigo: string): number {
  let n = 0;
  for (const m of codigo.matchAll(/role=(?:"table"|'table'|\{"table"\})/g)) {
    const abre = codigo.lastIndexOf("<", m.index ?? 0);
    const etiqueta = codigo.slice(abre + 1).match(/^[A-Za-z][\w.]*/)?.[0] ?? "";
    if (etiqueta !== "table") n += 1;
  }
  return n;
}

function conteoActual(contar: (codigo: string) => number = (codigo) => (codigo.match(/<table[\s>]/g) ?? []).length): Record<string, number> {
  const conteo: Record<string, number> = {};
  for (const ruta of archivos(SRC)) {
    const archivo = path.relative(SRC, ruta).split(path.sep).join("/");
    if (archivo === PRIMITIVA || FUERA_DE_ALCANCE.some((prefijo) => archivo.startsWith(prefijo))) continue;
    if (esDeLaSuperficiePublicada(archivo) && puedeEscribirTabla(archivo)) continue;
    const n = contar(sinComentarios(fs.readFileSync(ruta, "utf8")));
    if (n > 0) conteo[archivo] = n;
  }
  return conteo;
}

describe("tablas del kit · L28", () => {
  const actual = conteoActual();

  test("el barrido encuentra las tablas de la foto: si su filtro deja de casar, no puede quedar verde", () => {
    expect(Object.keys(actual).length).toBeGreaterThan(50);
  });

  test("la exención de la superficie publicada no alcanza al editor ni al resto del Dashboard", () => {
    expect(esDeLaSuperficiePublicada("features/dashboard/tablero/bloques/Tabla.tsx")).toBe(true);
    expect(esDeLaSuperficiePublicada("visor-tablero/VisorApp.tsx")).toBe(true);
    expect(esDeLaSuperficiePublicada("features/dashboard/tablero/editor/Lienzo.tsx")).toBe(false);
    expect(esDeLaSuperficiePublicada("features/dashboard/tabs/RelacionTab/index.tsx")).toBe(false);
    expect(puedeEscribirTabla("features/dashboard/tablero/bloques/Tabla.tsx")).toBe(true);
    expect(puedeEscribirTabla("features/dashboard/tablero/bloques/Cruce.tsx")).toBe(false);
  });

  test("ningún archivo suma tablas a mano ni aparece uno nuevo", () => {
    const regresiones = Object.entries(actual)
      .filter(([archivo, n]) => n > (SNAPSHOT_TABLAS[archivo] ?? 0))
      .map(([archivo, n]) => `${archivo}: ${SNAPSHOT_TABLAS[archivo] ?? 0} → ${n}`);
    expect(regresiones, "Usa components/PulsoTable.tsx para una tabla nueva.").toEqual([]);
  });

  test("el snapshot no guarda conteos que ya bajaron (se edita al migrar)", () => {
    const viejos = Object.entries(SNAPSHOT_TABLAS)
      .filter(([archivo, n]) => (actual[archivo] ?? 0) < n)
      .map(([archivo, n]) => `${archivo}: ${n} → ${actual[archivo] ?? 0}`);
    expect(viejos).toEqual([]);
  });
});

describe("tablas del kit · L28, también con roles ARIA", () => {
  const actual = conteoActual(tablasAria);

  test("el contador ve un role=\"table\" sobre un div y no cuenta dos veces un <table role=\"table\">", () => {
    expect(tablasAria('<div className="x" role="table" aria-label="T">')).toBe(1);
    expect(tablasAria('<table className="x" role="table">')).toBe(0);
    expect(tablasAria("<div role={\"table\"}>")).toBe(1);
    expect(Object.keys(actual).length).toBeGreaterThan(20);
  });

  test("ningún archivo suma tablas ARIA a mano ni aparece uno nuevo", () => {
    const regresiones = Object.entries(actual)
      .filter(([archivo, n]) => n > (SNAPSHOT_TABLAS_ARIA[archivo] ?? 0))
      .map(([archivo, n]) => `${archivo}: ${SNAPSHOT_TABLAS_ARIA[archivo] ?? 0} → ${n}`);
    expect(regresiones, "Usa components/PulsoTable.tsx para una tabla nueva.").toEqual([]);
  });

  test("la foto ARIA no guarda conteos que ya bajaron", () => {
    const viejos = Object.entries(SNAPSHOT_TABLAS_ARIA)
      .filter(([archivo, n]) => (actual[archivo] ?? 0) < n)
      .map(([archivo, n]) => `${archivo}: ${n} → ${actual[archivo] ?? 0}`);
    expect(viejos).toEqual([]);
  });
});
