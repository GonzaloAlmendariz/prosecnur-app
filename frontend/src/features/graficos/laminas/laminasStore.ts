// Estado UI efímero de la pestaña Láminas (F6.1). El plan vive en `usePlanStore` y en el backend; aquí sólo lo que la
// vista recuerda mientras está abierta: qué parte se mira, qué sección del inspector, qué ramas del árbol están
// cerradas, la búsqueda y lo que el motor contó de cada lámina ya vista (para el punto de estado del árbol).

import { create } from "zustand";
import type { EstadoSalida } from "./estadoLamina";
import type { Lateral } from "./lateralLaminas";
import { conSeccion, seccionAbierta, type SeccionesAbiertas, type SeccionTarjeta } from "./gruposTarjeta";
import { conSeccionLamina, seccionLaminaAbierta, type SeccionesLaminaAbiertas, type SeccionLamina } from "./tarjetaLamina/seccionesLamina";

export type SeccionInspector = "contenido" | "composicion" | "graficos" | "estado";

export type ResumenLamina = { estado: EstadoSalida | null; partes: number; avisos: number; avisosTexto?: string[] };

/** "ajustar" encaja la lámina entera en el lienzo; los demás la agrandan sobre ese ajuste y el lienzo se desplaza. */
export type ZoomVisor = "ajustar" | "125" | "150";

type LaminasUiStore = {
  /** Parte "(cont.)" activa, 1-based; vuelve a 1 al cambiar de lámina. */
  parte: number;
  seccionInspector: SeccionInspector;
  consulta: string;
  cerrados: Record<string, true>;
  /** Por id de lámina, lo que dijo la última vista previa. Se olvida al cambiar de sesión (recarga). */
  resumenes: Record<string, ResumenLamina>;
  /** Imagen de la parte 1 de cada lámina ya vista: la tira la usa en vez de pedir renders en masa. */
  miniaturas: Record<string, string>;
  zoom: ZoomVisor;
  tiraVisible: boolean;
  /** Plegar la Estructura deja a la lámina el ancho de esa columna (la tira sigue navegando). */
  /** Lateral abierto que se recuerda por sesión (Estructura e Inspector se excluyen); null = la lámina a todo lo ancho. */
  lateral: Lateral | null;
  setLateral: (l: Lateral | null) => void;
  /** Editor ancho abierto desde una tarjeta de gráfico (bloques de multiapiladas o filtros), sobre visor e inspector. */
  editorAmplio: { tipo: "bloques" | "filtros"; slideId: string; slot: string } | null;
  setEditorAmplio: (e: { tipo: "bloques" | "filtros"; slideId: string; slot: string } | null) => void;
  setZoom: (z: ZoomVisor) => void;
  alternarTira: () => void;
  registrarMiniatura: (slideId: string, png: string) => void;
  setParte: (parte: number) => void;
  setSeccionInspector: (s: SeccionInspector) => void;
  /** El visor muestra la maqueta (editar es inmediato) o "cómo queda" (el dibujo del motor). */
  verComoQueda: boolean;
  alternarComoQueda: () => void;
  setConsulta: (q: string) => void;
  alternarNodo: (id: string) => void;
  fijarCerrados: (ids: string[]) => void;
  registrarResumen: (slideId: string, r: ResumenLamina) => void;
  /** R9-2: el motivo de la última vista previa que falló, por lámina. Con él, el inspector no promete "N de M en la lámina". */
  erroresPreview: Record<string, string>;
  registrarErrorPreview: (slideId: string, motivo: string | null) => void;
  /** H4: qué secciones de la tarjeta del gráfico están abiertas; se recuerda mientras la app está abierta. */
  seccionesTarjeta: SeccionesAbiertas;
  alternarSeccionTarjeta: (s: SeccionTarjeta) => void;
  abrirSeccionTarjeta: (s: SeccionTarjeta) => void;
  /** H4: la última sección que se abrió o a la que se saltó; al volver a la tarjeta (de Identidad, de otra lámina), se va a ella. */
  seccionReciente: SeccionTarjeta | null;
  /** H4: lo mismo en la pestaña "Lámina" (Composición, Textos y, en las de resumen, sus ajustes y capítulos). */
  seccionesLamina: SeccionesLaminaAbiertas;
  alternarSeccionLamina: (s: SeccionLamina) => void;
  abrirSeccionLamina: (s: SeccionLamina) => void;
  seccionRecienteLamina: SeccionLamina | null;
  /** GI4: "Más ajustes" del Detalle de la forma (lo poco usado), plegado por defecto; se recuerda mientras la app está abierta. */
  masAjustesAbierto: boolean;
  alternarMasAjustes: () => void;
  abrirMasAjustes: () => void;
  /** H4: los avisos de la lámina, plegados en un chip bajo la cabecera del inspector. */
  avisosAbiertos: boolean;
  alternarAvisos: () => void;
};

export const useLaminasUi = create<LaminasUiStore>((set) => ({
  parte: 1,
  seccionInspector: "contenido",
  consulta: "",
  cerrados: {},
  resumenes: {},
  miniaturas: {},
  zoom: "ajustar",
  tiraVisible: true,
  lateral: "estructura",
  setLateral: (lateral) => set({ lateral }),
  editorAmplio: null,
  setEditorAmplio: (editorAmplio) => set({ editorAmplio }),
  setZoom: (zoom) => set({ zoom }),
  alternarTira: () => set((s) => ({ tiraVisible: !s.tiraVisible })),
  registrarMiniatura: (slideId, png) => set((s) => (s.miniaturas[slideId] === png ? s : { miniaturas: { ...s.miniaturas, [slideId]: png } })),
  setParte: (parte) => set({ parte: Math.max(1, Math.floor(parte)) }),
  setSeccionInspector: (seccionInspector) => set({ seccionInspector }),
  verComoQueda: false,
  alternarComoQueda: () => set((s) => ({ verComoQueda: !s.verComoQueda })),
  setConsulta: (consulta) => set({ consulta }),
  alternarNodo: (id) => set((s) => {
    const cerrados = { ...s.cerrados };
    if (cerrados[id]) delete cerrados[id];
    else cerrados[id] = true;
    return { cerrados };
  }),
  fijarCerrados: (ids) => set({ cerrados: Object.fromEntries(ids.map((id) => [id, true as const])) }),
  seccionesTarjeta: {},
  alternarSeccionTarjeta: (k) => set((s) => {
    const abrir = !seccionAbierta(s.seccionesTarjeta, k);
    return { seccionesTarjeta: conSeccion(s.seccionesTarjeta, k, abrir), seccionReciente: abrir ? k : s.seccionReciente === k ? null : s.seccionReciente };
  }),
  abrirSeccionTarjeta: (k) => set((s) => ({ seccionesTarjeta: conSeccion(s.seccionesTarjeta, k, true), seccionReciente: k })),
  seccionReciente: null,
  seccionesLamina: {},
  alternarSeccionLamina: (k) => set((s) => {
    const abrir = !seccionLaminaAbierta(s.seccionesLamina, k);
    return {
      seccionesLamina: conSeccionLamina(s.seccionesLamina, k, abrir),
      seccionRecienteLamina: abrir ? k : s.seccionRecienteLamina === k ? null : s.seccionRecienteLamina,
    };
  }),
  abrirSeccionLamina: (k) => set((s) => ({ seccionesLamina: conSeccionLamina(s.seccionesLamina, k, true), seccionRecienteLamina: k })),
  seccionRecienteLamina: null,
  masAjustesAbierto: false,
  alternarMasAjustes: () => set((s) => ({ masAjustesAbierto: !s.masAjustesAbierto })),
  abrirMasAjustes: () => set({ masAjustesAbierto: true }),
  avisosAbiertos: false,
  alternarAvisos: () => set((s) => ({ avisosAbiertos: !s.avisosAbiertos })),
  erroresPreview: {},
  registrarErrorPreview: (slideId, motivo) => set((s) => {
    if ((s.erroresPreview[slideId] ?? null) === motivo) return s;
    const erroresPreview = { ...s.erroresPreview };
    if (motivo === null) delete erroresPreview[slideId];
    else erroresPreview[slideId] = motivo;
    return { erroresPreview };
  }),
  registrarResumen: (slideId, r) => set((s) => {
    const prev = s.resumenes[slideId];
    if (prev && prev.estado === r.estado && prev.partes === r.partes && prev.avisos === r.avisos
      && (prev.avisosTexto ?? []).join("\n") === (r.avisosTexto ?? []).join("\n")) return s;
    return { resumenes: { ...s.resumenes, [slideId]: r } };
  }),
}));
