// Pestaña Experimentos del editor (checklist elección por pares C8 y C10, 2026-11-07). A la izquierda, los experimentos
// que ya tiene el formulario y los que se pueden agregar; a la derecha, el diseño del elegido. Hay seis tipos:
// elección por pares (conjoint), viñetas (encuesta factorial), versiones al azar (split-sample, C12), lista (técnica
// de conteo de ítems, C14), respaldo (endorsement, C15) y orden al azar de las opciones (C16).

import { useMemo, useState } from "react";
import { stripMarkdown } from "../helpers/markdown";
import { Coins, Columns2, GitFork, ListChecks, Scale, ScrollText, Shuffle, Split, Trash2, Users } from "../../../vendor/lucide-react";
import { quitarBloque, quitarOrden } from "../conjoint/quitarExperimento";
import { insertarTratamiento, leerTratamientos, quitarTratamiento, reemplazarTratamiento, type DisenoTratamiento } from "../conjoint/modeloTratamiento";
import { DisenoTratamiento as DisenoTratamientoPanel, type PreguntaAsignable } from "../conjoint/DisenoTratamiento";
import { insertarAleatorizada, leerAleatorizadas, quitarAleatorizada, reemplazarAleatorizada, type DisenoAleatorizada } from "../conjoint/modeloAleatorizada";
import { DisenoAleatorizada as DisenoAleatorizadaPanel } from "../conjoint/DisenoAleatorizada";
import { ComoFunciona } from "../conjoint/explicaciones/ComoFunciona";
import type { TipoExperimento } from "../conjoint/explicaciones/guiones";
import { insertarMaxDiff, leerMaxDiff, quitarMaxDiff, reemplazarMaxDiff, type DisenoMaxDiff } from "../conjoint/modeloMaxDiff";
import { DisenoMaxDiff as DisenoMaxDiffPanel, type ListaDeItems } from "../conjoint/DisenoMaxDiff";
import { leerConjoint } from "../conjoint/leerConjoint";
import { insertarConjoint, insertarLista, insertarRespaldo, insertarVersiones, insertarVinetas, listasDe, prefijoLibre, reemplazarConjoint, reemplazarLista, reemplazarRespaldo, reemplazarVersiones, reemplazarVinetas } from "../conjoint/insertarConjoint";
import { leerRespaldo } from "../conjoint/leerRespaldo";
import { aplicarOrden, leerOrden, validarOrden, type DisenoOrden } from "../conjoint/modeloOrden";
import { DisenoOrden as DisenoOrdenPanel, type PreguntaSeleccion } from "../conjoint/DisenoOrden";
import { indiceInsercion } from "../state/accionesConstructor";
import { rowToRecord } from "../parsing/sheetUtils";
import type { DisenoRespaldo } from "../conjoint/modeloRespaldo";
import { DisenoRespaldo as DisenoRespaldoPanel } from "../conjoint/DisenoRespaldo";
import { leerLista } from "../conjoint/leerLista";
import type { DisenoLista } from "../conjoint/modeloLista";
import { DisenoLista as DisenoListaPanel } from "../conjoint/DisenoLista";
import { leerVersiones } from "../conjoint/leerVersiones";
import type { DisenoVersiones } from "../conjoint/modeloVersiones";
import { DisenoVersiones as DisenoVersionesPanel } from "../conjoint/DisenoVersiones";
import { leerVinetas } from "../conjoint/leerVinetas";
import type { DisenoVinetas } from "../conjoint/modeloVinetas";
import { DisenoVinetas as DisenoVinetasPanel } from "../conjoint/DisenoVinetas";
import type { DisenoConjoint } from "../conjoint/modeloConjoint";
import { DisenoPares } from "../conjoint/DisenoPares";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { BuilderSelection, BuilderStructure, XlsformEditorWorkbook } from "../types";
import { PanelCard, ReadsAs } from "../kit";
import { PestanaReglas, type ReglaListaGrupo } from "./PestanaReglas";

/** Foco del experimento de elección por pares que ya está en el formulario. */
export const FOCO_PARES = "pares";
/** Foco para crear uno nuevo. */
export const FOCO_NUEVO_PARES = "nuevo:pares";
export const FOCO_VINETAS = "vinetas";
export const FOCO_NUEVO_VINETAS = "nuevo:vinetas";
export const FOCO_NUEVO_VERSIONES = "nuevo:versiones";
/** Foco de una pregunta con versiones al azar: puede haber varias, se distinguen por su código. */
export const focoVersiones = (pregunta: string) => `versiones:${pregunta}`;
export const FOCO_NUEVO_LISTA = "nuevo:lista";
/** Foco de un experimento de lista: puede haber varios, se distinguen por su prefijo. */
export const focoLista = (prefijo: string) => `lista:${prefijo}`;
export const FOCO_NUEVO_RESPALDO = "nuevo:respaldo";
/** Foco de un experimento de respaldo: puede haber varios, se distinguen por su prefijo. */
export const focoRespaldo = (prefijo: string) => `respaldo:${prefijo}`;
export const FOCO_NUEVO_ORDEN = "nuevo:orden";
/** Foco de un orden al azar: se distingue por su prefijo (el de su semilla). */
export const focoOrden = (prefijo: string) => `orden:${prefijo}`;
export const FOCO_NUEVO_TRATAMIENTO = "nuevo:tratamiento";
export const FOCO_NUEVO_MAXDIFF = "nuevo:maxdiff";
/** Foco de un MaxDiff: se distingue por su prefijo. */
export const focoMaxDiff = (prefijo: string) => `maxdiff:${prefijo}`;
/** Foco de un tratamiento y control: se distingue por su prefijo. */
export const focoTratamiento = (prefijo: string) => `tratamiento:${prefijo}`;
export const FOCO_NUEVO_ALEATORIZADA = "nuevo:aleatorizada";
/** Foco de una respuesta aleatorizada: se distingue por su prefijo. */
export const focoAleatorizada = (prefijo: string) => `aleatorizada:${prefijo}`;

export function PestanaExperimentos({ workbook, structure, selection, updateWorkbook, seleccionada, onSeleccionar, onEditar }: {
  workbook: XlsformEditorWorkbook;
  structure: BuilderStructure | null;
  selection: BuilderSelection | null;
  updateWorkbook: (mutator: (draft: XlsformEditorWorkbook) => void) => void;
  seleccionada: string | null;
  onSeleccionar: (foco: string) => void;
  /** Lleva a una fila en el Constructor. */
  onEditar: (rowIndex: number) => void;
}) {
  const lectura = useMemo(() => leerConjoint(workbook), [workbook]);
  const lecturaV = useMemo(() => leerVinetas(workbook), [workbook]);
  const lecturasVs = useMemo(() => leerVersiones(workbook), [workbook]);
  const lecturasLs = useMemo(() => leerLista(workbook), [workbook]);
  const lecturasRs = useMemo(() => leerRespaldo(workbook), [workbook]);
  const lecturasOr = useMemo(() => leerOrden(workbook), [workbook]);
  const lecturasTc = useMemo(() => leerTratamientos(workbook), [workbook]);
  const lecturasRa = useMemo(() => leerAleatorizadas(workbook), [workbook]);
  const lecturasMd = useMemo(() => leerMaxDiff(workbook), [workbook]);
  // Listas del formulario con sus opciones, para elegir los ítems de un MaxDiff.
  const listasConItems = useMemo<ListaDeItems[]>(() => {
    const m = new Map<string, { name: string; label: string }[]>();
    workbook.choices.rows.forEach((_, i) => {
      const r = rowToRecord(workbook.choices, i);
      const l = (r.list_name ?? "").trim();
      if (l) m.set(l, [...(m.get(l) ?? []), { name: (r.name ?? "").trim(), label: stripMarkdown(r.label ?? "").trim() }]);
    });
    return [...m.entries()].filter(([l]) => !/_items$/.test(l) || !lecturasMd.some((x) => `${x.diseno.prefijo}_items` === l)).map(([listName, items]) => ({ listName, items }));
  }, [workbook, lecturasMd]);
  // Preguntas, notas y secciones que pueden ser lo que ve un grupo de tratamiento y control.
  const preguntasAsignables = useMemo<PreguntaAsignable[]>(
    () => (structure?.outline ?? [])
      .filter((n) => (n.kind === "question" || n.kind === "note" || n.kind === "section") && n.name && n.typeInfo.base !== "calculate")
      .map((n) => ({ name: n.name, label: stripMarkdown(n.label ?? "").replace(/\s+/g, " ").trim() })),
    [structure],
  );
  // Preguntas de selección con sus opciones, para elegir cuáles barajan (C16).
  const seleccion = useMemo<PreguntaSeleccion[]>(() => {
    const opciones = new Map<string, { codigo: string; etiqueta: string }[]>();
    workbook.choices.rows.forEach((_, i) => {
      const r = rowToRecord(workbook.choices, i);
      const l = (r.list_name ?? "").trim();
      if (l) opciones.set(l, [...(opciones.get(l) ?? []), { codigo: (r.name ?? "").trim(), etiqueta: (r.label ?? "").trim() }]);
    });
    return workbook.survey.rows.flatMap((_, i) => {
      const r = rowToRecord(workbook.survey, i);
      const m = /^select_(?:one|multiple)\s+(\S+)/.exec((r.type ?? "").trim());
      return m && r.name?.trim() ? [{ nombre: r.name.trim(), etiqueta: r.label ?? "", opciones: opciones.get(m[1]!) ?? [] }] : [];
    });
  }, [workbook]);
  const listas = useMemo(() => listasDe(workbook), [workbook]);
  const validos = [
    FOCO_NUEVO_PARES, FOCO_NUEVO_VINETAS, FOCO_NUEVO_VERSIONES, FOCO_NUEVO_LISTA, FOCO_NUEVO_RESPALDO, FOCO_NUEVO_ORDEN, FOCO_NUEVO_TRATAMIENTO, FOCO_NUEVO_MAXDIFF, FOCO_NUEVO_ALEATORIZADA,
    ...(lectura ? [FOCO_PARES] : []), ...(lecturaV ? [FOCO_VINETAS] : []),
    ...lecturasVs.map((l) => focoVersiones(l.diseno.pregunta)),
    ...lecturasLs.map((l) => focoLista(l.diseno.prefijo)),
    ...lecturasRs.map((l) => focoRespaldo(l.diseno.prefijo)),
    ...lecturasOr.map((l) => focoOrden(l.diseno.prefijo)),
    ...lecturasTc.map((l) => focoTratamiento(l.diseno.prefijo)),
    ...lecturasMd.map((l) => focoMaxDiff(l.diseno.prefijo)),
    ...lecturasRa.map((l) => focoAleatorizada(l.diseno.prefijo)),
  ];
  const foco = seleccionada && validos.includes(seleccionada)
    ? seleccionada
    : lectura ? FOCO_PARES : lecturaV ? FOCO_VINETAS : lecturasVs[0] ? focoVersiones(lecturasVs[0].diseno.pregunta) : lecturasLs[0] ? focoLista(lecturasLs[0].diseno.prefijo) : lecturasRs[0] ? focoRespaldo(lecturasRs[0].diseno.prefijo) : lecturasOr[0] ? focoOrden(lecturasOr[0].diseno.prefijo) : lecturasTc[0] ? focoTratamiento(lecturasTc[0].diseno.prefijo) : lecturasMd[0] ? focoMaxDiff(lecturasMd[0].diseno.prefijo) : lecturasRa[0] ? focoAleatorizada(lecturasRa[0].diseno.prefijo) : FOCO_NUEVO_PARES;
  // La confirmación y el motivo de no poder eliminar valen para el experimento elegido: cambiar de fila los descarta.
  const [confirmarEn, setConfirmarEn] = useState<string | null>(null);
  const [motivosEn, setMotivosEn] = useState<{ foco: string; motivos: string[] } | null>(null);
  const confirmar = confirmarEn === foco;
  const setConfirmar = (si: boolean) => setConfirmarEn(si ? foco : null);
  const motivosQuitar = motivosEn?.foco === foco ? motivosEn.motivos : [];
  const setMotivosQuitar = (motivos: string[]) => setMotivosEn(motivos.length ? { foco, motivos } : null);
  const cuantos = (lectura ? 1 : 0) + (lecturaV ? 1 : 0) + lecturasVs.length + lecturasLs.length + lecturasRs.length + lecturasOr.length + lecturasTc.length + lecturasMd.length + lecturasRa.length;

  const grupos: ReglaListaGrupo[] = [
    {
      titulo: "En el formulario",
      items: [
        ...(lectura
          ? [{
              key: FOCO_PARES,
              baseType: "note",
              numero: "",
              titulo: "Elección por pares",
          icono: <Columns2 size={13} />,
              resumen: `${formatoConteo(lectura.pares.length)} ${lectura.pares.length === 1 ? "par" : "pares"}, ${lectura.diseno.atributos.length} atributos`,
              aviso: !lectura.fiel,
            }]
          : []),
        ...(lecturaV
          ? [{
              key: FOCO_VINETAS,
              baseType: "note",
              numero: "",
              titulo: "Viñetas",
          icono: <ScrollText size={13} />,
              resumen: `${formatoConteo(lecturaV.vinetas.length)} ${lecturaV.vinetas.length === 1 ? "viñeta" : "viñetas"}, ${lecturaV.diseno.atributos.length} atributos`,
              aviso: !lecturaV.fiel,
            }]
          : []),
        ...lecturasVs.map((l) => ({
          key: focoVersiones(l.diseno.pregunta),
          baseType: "note",
          numero: "",
          titulo: "Versiones al azar",
          icono: <Split size={13} />,
          resumen: `${l.diseno.pregunta}: ${l.diseno.versiones.length} versiones`,
          aviso: !l.fiel,
        })),
        ...lecturasLs.map((l) => ({
          key: focoLista(l.diseno.prefijo),
          baseType: "note",
          numero: "",
          titulo: "Lista",
          icono: <ListChecks size={13} />,
          resumen: `${l.diseno.controles.length} afirmaciones y 1 sensible`,
          aviso: !l.fiel,
        })),
        ...lecturasRs.map((l) => ({
          key: focoRespaldo(l.diseno.prefijo),
          baseType: "note",
          numero: "",
          titulo: "Respaldo",
          icono: <Users size={13} />,
          resumen: `${l.diseno.politicas.length} ${l.diseno.politicas.length === 1 ? "política" : "políticas"}, ${l.diseno.actores.length} ${l.diseno.actores.length === 1 ? "actor" : "actores"}`,
          aviso: !l.fiel,
        })),
        ...lecturasOr.map((l) => ({
          key: focoOrden(l.diseno.prefijo),
          baseType: "note",
          numero: "",
          titulo: "Orden al azar",
          icono: <Shuffle size={13} />,
          resumen: `Opciones de ${l.diseno.preguntas.length} ${l.diseno.preguntas.length === 1 ? "pregunta" : "preguntas"}`,
        })),
        ...lecturasTc.map((l) => ({
          key: focoTratamiento(l.diseno.prefijo),
          baseType: "note",
          icono: <GitFork size={13} />,
          numero: "",
          titulo: "Tratamiento y control",
          resumen: l.diseno.grupos.map((g) => g.nombre).join(", "),
        })),
        ...lecturasMd.map((l) => ({
          key: focoMaxDiff(l.diseno.prefijo),
          baseType: "note",
          icono: <Scale size={13} />,
          numero: "",
          titulo: "MaxDiff",
          resumen: `${l.diseno.pantallas} pantallas de ${l.diseno.porPantalla} ítems, ${l.diseno.versiones} ${l.diseno.versiones === 1 ? "versión" : "versiones"}`,
        })),
        ...lecturasRa.map((l) => ({
          key: focoAleatorizada(l.diseno.prefijo),
          baseType: "note",
          icono: <Coins size={13} />,
          numero: "",
          titulo: "Respuesta aleatorizada",
          resumen: `Con ${l.diseno.dispositivo === "dado" ? "dado" : "moneda"}: ${l.diseno.pregunta}`.slice(0, 90),
        })),
      ],
    },
    {
      titulo: "Agregar",
      items: [{
        key: FOCO_NUEVO_PARES,
        baseType: "note",
        numero: "",
        titulo: "Elección por pares",
          icono: <Columns2 size={13} />,
        resumen: "Dos perfiles sorteados por par; se elige uno",
      }, {
        key: FOCO_NUEVO_VINETAS,
        baseType: "note",
        numero: "",
        titulo: "Viñetas",
          icono: <ScrollText size={13} />,
        resumen: "Un escenario con atributos sorteados; se califica",
      }, {
        key: FOCO_NUEVO_VERSIONES,
        baseType: "note",
        numero: "",
        titulo: "Versiones al azar",
          icono: <Split size={13} />,
        resumen: "Una pregunta en varias redacciones; a cada uno le toca una",
      }, {
        key: FOCO_NUEVO_LISTA,
        baseType: "note",
        numero: "",
        titulo: "Lista",
          icono: <ListChecks size={13} />,
        resumen: "Cuántas afirmaciones son ciertas, con y sin una sensible",
      }, {
        key: FOCO_NUEVO_RESPALDO,
        baseType: "note",
        numero: "",
        titulo: "Respaldo",
          icono: <Users size={13} />,
        resumen: "Las mismas políticas, con o sin el apoyo de un actor",
      }, {
        key: FOCO_NUEVO_ORDEN,
        baseType: "note",
        numero: "",
        titulo: "Orden al azar",
          icono: <Shuffle size={13} />,
        resumen: "Las opciones de cada pregunta en otro orden",
      }, {
        key: FOCO_NUEVO_TRATAMIENTO,
        baseType: "note",
        numero: "",
        titulo: "Tratamiento y control",
        icono: <GitFork size={13} />,
        resumen: "Grupos al azar; cada uno ve su nota o sus preguntas",
      }, {
        key: FOCO_NUEVO_MAXDIFF,
        baseType: "note",
        numero: "",
        titulo: "MaxDiff",
        icono: <Scale size={13} />,
        resumen: "En cada pantalla, el más y el menos importante",
      }, {
        key: FOCO_NUEVO_ALEATORIZADA,
        baseType: "note",
        numero: "",
        titulo: "Respuesta aleatorizada",
        icono: <Coins size={13} />,
        resumen: "Una moneda en privado decide si responde la verdad",
      }],
    },
  ];

  const destino = selection?.kind === "survey"
    ? { despuesDeFila: selection.rowIndex, seccionFila: null }
    : { despuesDeFila: workbook.survey.rows.length - 1, seccionFila: null };
  /** Aplica una escritura al formulario; si crea uno nuevo, queda elegido. */
  const escribir = (hacer: (draft: XlsformEditorWorkbook) => { ok: true } | { ok: false; motivos: string[] }, alCrear: string | null): string[] => {
    let motivos: string[] = [];
    let ok = false;
    updateWorkbook((draft) => {
      const r = hacer(draft);
      if (r.ok) ok = true;
      else motivos = r.motivos;
    });
    if (ok && alCrear) onSeleccionar(alCrear);
    return motivos;
  };
  const aplicar = (d: DisenoConjoint): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    const existente = foco === FOCO_PARES ? lectura : null;
    return escribir((draft) => (existente ? reemplazarConjoint(draft, existente, d) : insertarConjoint(draft, structure, destino, d)), existente ? null : FOCO_PARES);
  };
  const aplicarVinetas = (d: DisenoVinetas): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    const existente = foco === FOCO_VINETAS ? lecturaV : null;
    return escribir((draft) => (existente ? reemplazarVinetas(draft, existente, d) : insertarVinetas(draft, structure, destino, d)), existente ? null : FOCO_VINETAS);
  };

  const lecturaVs = lecturasVs.find((l) => focoVersiones(l.diseno.pregunta) === foco) ?? null;
  const aplicarVersiones = (d: DisenoVersiones): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    const existente = lecturaVs;
    return escribir((draft) => (existente ? reemplazarVersiones(draft, existente, d) : insertarVersiones(draft, structure, destino, d)), focoVersiones(d.pregunta));
  };
  const esVersiones = foco === FOCO_NUEVO_VERSIONES || Boolean(lecturaVs);
  const lecturaLs = lecturasLs.find((l) => focoLista(l.diseno.prefijo) === foco) ?? null;
  const aplicarLista = (d: DisenoLista): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    const existente = lecturaLs;
    return escribir((draft) => (existente ? reemplazarLista(draft, existente, d) : insertarLista(draft, structure, destino, d)), focoLista(d.prefijo));
  };
  const esLista = foco === FOCO_NUEVO_LISTA || Boolean(lecturaLs);
  const lecturaRs = lecturasRs.find((l) => focoRespaldo(l.diseno.prefijo) === foco) ?? null;
  const aplicarRespaldo = (d: DisenoRespaldo): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    const existente = lecturaRs;
    return escribir((draft) => (existente ? reemplazarRespaldo(draft, existente, d) : insertarRespaldo(draft, structure, destino, d)), focoRespaldo(d.prefijo));
  };
  const esRespaldo = foco === FOCO_NUEVO_RESPALDO || Boolean(lecturaRs);
  const lecturaOr = lecturasOr.find((l) => focoOrden(l.diseno.prefijo) === foco) ?? null;
  const aplicarOrdenAzar = (d: DisenoOrden): string[] => {
    const problemas = validarOrden(d, seleccion.map((p) => p.nombre));
    if (problemas.length) return problemas;
    const indice = structure ? indiceInsercion(structure, destino, workbook.survey.rows.length) : 0;
    return escribir((draft) => {
      aplicarOrden(draft, d, lecturaOr ? 0 : indice, lecturaOr);
      return { ok: true };
    }, focoOrden(d.prefijo));
  };
  const esOrden = foco === FOCO_NUEVO_ORDEN || Boolean(lecturaOr);
  const lecturaTc = lecturasTc.find((l) => focoTratamiento(l.diseno.prefijo) === foco) ?? null;
  const esTratamiento = foco === FOCO_NUEVO_TRATAMIENTO || Boolean(lecturaTc);
  const lecturaMd = lecturasMd.find((l) => focoMaxDiff(l.diseno.prefijo) === foco) ?? null;
  const esMaxDiff = foco === FOCO_NUEVO_MAXDIFF || Boolean(lecturaMd);
  const aplicarMaxDiff = (d: DisenoMaxDiff): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    return escribir((draft) => (lecturaMd ? reemplazarMaxDiff(draft, lecturaMd, d) : insertarMaxDiff(draft, structure, destino, d)), focoMaxDiff(d.prefijo));
  };
  const aplicarTratamiento = (d: DisenoTratamiento): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    return escribir((draft) => (lecturaTc ? reemplazarTratamiento(draft, lecturaTc, d) : insertarTratamiento(draft, structure, destino, d)), focoTratamiento(d.prefijo));
  };
  const lecturaRa = lecturasRa.find((l) => focoAleatorizada(l.diseno.prefijo) === foco) ?? null;
  const esAleatorizada = foco === FOCO_NUEVO_ALEATORIZADA || Boolean(lecturaRa);
  const aplicarAleatorizada = (d: DisenoAleatorizada): string[] => {
    if (!structure) return ["El formulario todavía no está listo."];
    return escribir((draft) => (lecturaRa ? reemplazarAleatorizada(draft, lecturaRa, d) : insertarAleatorizada(draft, structure, destino, d)), focoAleatorizada(d.prefijo));
  };
  const esVinetas = foco === FOCO_VINETAS || foco === FOCO_NUEVO_VINETAS;
  const existente = foco === FOCO_PARES ? lectura : null;
  const existenteV = foco === FOCO_VINETAS ? lecturaV : null;
  // Eliminar el experimento elegido (mejora 2, 2026-12-01): sus filas y su lista propia, con confirmación.
  const quitarElegido = (draft: XlsformEditorWorkbook) =>
    lecturaRa ? quitarAleatorizada(draft, lecturaRa)
    : lecturaMd ? quitarMaxDiff(draft, lecturaMd)
    : lecturaTc ? quitarTratamiento(draft, lecturaTc)
    : lecturaOr ? quitarOrden(draft, lecturaOr)
    : existente ? quitarBloque(draft, existente.filas, existente.nombres.lista)
    : existenteV ? quitarBloque(draft, existenteV.filas, existenteV.nombres.lista)
    : lecturaVs ? quitarBloque(draft, lecturaVs.filas, "")
    : lecturaLs ? quitarBloque(draft, lecturaLs.filas, "")
    : lecturaRs ? quitarBloque(draft, lecturaRs.filas, `${lecturaRs.diseno.prefijo}_apoyo`)
    : null;
  const eliminar = () => {
    let motivos: string[] = [];
    updateWorkbook((draft) => {
      const r = quitarElegido(draft);
      if (r && !r.ok) motivos = r.motivos;
    });
    setConfirmar(false);
    setMotivosQuitar(motivos);
    if (!motivos.length) onSeleccionar(FOCO_NUEVO_PARES);
  };
  const tipo: TipoExperimento = esAleatorizada ? "aleatorizada" : esMaxDiff ? "maxdiff" : esTratamiento ? "tratamiento" : esOrden ? "orden" : esRespaldo ? "respaldo" : esLista ? "lista" : esVersiones ? "versiones" : esVinetas ? "vinetas" : "pares";
  const primeraFila = existente ? existente.pares[0]!.grupo : existenteV ? existenteV.vinetas[0]!.grupo : lecturaVs ? lecturaVs.pregunta : lecturaLs ? lecturaLs.conteo : lecturaRs ? lecturaRs.sorteo[0]! : lecturaOr ? lecturaOr.semilla : lecturaTc ? lecturaTc.ancla : lecturaMd ? lecturaMd.ancla : lecturaRa ? lecturaRa.ancla : null;
  return (
    <PestanaReglas
      titulo="Experimentos"
      total={cuantos ? `${cuantos} en el formulario` : "Ninguno en el formulario"}
      grupos={grupos}
      seleccionada={foco}
      onSeleccionar={onSeleccionar}
      vacio={null}
      vacioDetalle={
        <PanelCard title="Experimentos" fill flush>
          <ReadsAs label="Qué es">Un diseño que asigna al azar lo que ve cada encuestado para medir el efecto de lo que cambia.</ReadsAs>
        </PanelCard>
      }
    >
      <div className="xfp-encabezado">
        <span className="xfp-encabezado__ruta">{primeraFila != null ? "Experimento" : "Experimento nuevo"}</span>
        <h2 className="xfp-encabezado__titulo">{esAleatorizada ? "Respuesta aleatorizada" : esMaxDiff ? "MaxDiff" : esTratamiento ? "Tratamiento y control" : esOrden ? "Orden al azar" : esRespaldo ? "Respaldo" : esLista ? "Lista" : esVersiones ? "Versiones al azar" : esVinetas ? "Viñetas" : "Elección por pares"}</h2>
        {primeraFila == null ? <span className="xfp-encabezado__accion"><ComoFunciona tipo={tipo} /></span> : null}
        {primeraFila != null ? (
          <span className="xfp-encabezado__accion">
            <ComoFunciona tipo={tipo} />
            <button type="button" className="xfp-boton" onClick={() => onEditar(primeraFila)}>
              Ver en el Constructor
            </button>
            {confirmar ? (
              <>
                <button type="button" className="xfp-boton is-peligro" onClick={eliminar}>Eliminar sus filas</button>
                <button type="button" className="xfp-boton" onClick={() => setConfirmar(false)}>Cancelar</button>
              </>
            ) : (
              <button type="button" className="xfp-boton" onClick={() => { setMotivosQuitar([]); setConfirmar(true); }}>
                <Trash2 size={13} aria-hidden="true" /> Eliminar
              </button>
            )}
          </span>
        ) : null}
      </div>
      {motivosQuitar.length ? <p className="xfp-nota is-aviso" role="alert">No se eliminó: {motivosQuitar.join(" ")}</p> : null}
      {esAleatorizada ? (
        <DisenoAleatorizadaPanel
          key={lecturaRa ? `aleatorizada-${lecturaRa.diseno.prefijo}-${lecturaRa.filas.join(",")}` : "nuevo-aleatorizada"}
          prefijoSugerido={prefijoLibre(workbook, "ra")}
          existente={lecturaRa}
          onInsertar={aplicarAleatorizada}
        />
      ) : esMaxDiff ? (
        <DisenoMaxDiffPanel
          key={lecturaMd ? `maxdiff-${lecturaMd.diseno.prefijo}-${lecturaMd.filas.length}` : "nuevo-maxdiff"}
          prefijoSugerido={prefijoLibre(workbook, "md")}
          listas={listasConItems}
          existente={lecturaMd}
          onInsertar={aplicarMaxDiff}
        />
      ) : esTratamiento ? (
        <DisenoTratamientoPanel
          key={lecturaTc ? `tratamiento-${lecturaTc.diseno.prefijo}-${lecturaTc.filas.join(",")}` : "nuevo-tratamiento"}
          prefijoSugerido={prefijoLibre(workbook, "tc")}
          preguntas={preguntasAsignables}
          existente={lecturaTc}
          onInsertar={aplicarTratamiento}
        />
      ) : esOrden ? (
        <DisenoOrdenPanel
          key={lecturaOr ? `orden-${lecturaOr.diseno.prefijo}-${lecturaOr.diseno.preguntas.join("|")}` : "nuevo-orden"}
          prefijoSugerido={prefijoLibre(workbook, "or")}
          preguntas={seleccion}
          existente={lecturaOr}
          onInsertar={aplicarOrdenAzar}
        />
      ) : esRespaldo ? (
        <DisenoRespaldoPanel
          key={lecturaRs ? `respaldo-${lecturaRs.diseno.prefijo}-${lecturaRs.diseno.politicas.length}-${lecturaRs.diseno.actores.length}` : "nuevo-respaldo"}
          prefijoSugerido={prefijoLibre(workbook, "rs")}
          existente={lecturaRs}
          onInsertar={aplicarRespaldo}
        />
      ) : esLista ? (
        <DisenoListaPanel
          key={lecturaLs ? `lista-${lecturaLs.diseno.prefijo}-${lecturaLs.diseno.controles.length}` : "nuevo-lista"}
          prefijoSugerido={prefijoLibre(workbook, "ls")}
          existente={lecturaLs}
          onInsertar={aplicarLista}
        />
      ) : esVersiones ? (
        <DisenoVersionesPanel
          key={lecturaVs ? `versiones-${lecturaVs.diseno.pregunta}-${lecturaVs.diseno.versiones.length}` : "nuevo-versiones"}
          prefijoSugerido={prefijoLibre(workbook, "vs")}
          listas={listas}
          existente={lecturaVs}
          onInsertar={aplicarVersiones}
        />
      ) : esVinetas ? (
        <DisenoVinetasPanel
          key={existenteV ? `vinetas-${existenteV.vinetas.length}-${existenteV.filas.length}` : "nuevo-vinetas"}
          prefijoSugerido={prefijoLibre(workbook, "vi")}
          existente={existenteV}
          onInsertar={aplicarVinetas}
        />
      ) : (
        <DisenoPares
          // Otro experimento u otra cantidad de pares: el diseño se vuelve a leer del formulario.
          key={existente ? `pares-${existente.pares.length}-${existente.filas.length}` : "nuevo"}
          prefijoSugerido={prefijoLibre(workbook)}
          existente={existente}
          onInsertar={aplicar}
        />
      )}
    </PestanaReglas>
  );
}
