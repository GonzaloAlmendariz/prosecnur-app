// Marco de los diálogos "Plan portátil" y "Exportar o importar secciones" que abre el menú ⋯ de la barra de Láminas
// (decisión 10). Monta el Dialog del kit (G2 de la segunda pasada, 2026-11-14, como G1 con Atajos y la vista previa del
// Word): capa de modal sobre la barra del informe, entrada y salida del kit con movimiento reducido, Escape y velo
// cierran, `?panel=` lo abre y el foco vuelve al botón ⋯. El portal se monta dentro de `.pulso-graficos-frame`, donde
// resuelven los estilos del cuerpo compartido con el Editor anterior. El cuerpo es el único dueño del desplazamiento
// (C4) y las acciones del cuerpo van al pie fijo por la ranura de `ranuraAcciones.tsx`.
// X2 H1 (QA de la oleada 2): al abrir, el foco entra al primer control del contenido (el cuerpo y, si no tiene, las
// acciones del pie), no a la X de la cabecera, donde un Enter de más cerraba el diálogo. El kit no expone el foco
// inicial: Radix enfoca la X y, en el cuadro siguiente, el foco pasa al contenido. Escape lo sigue devolviendo al ⋯.

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Dialog, type DialogAlto, type DialogSize } from "../../../components/Dialog";
import type { PanelDeclarado } from "../../../lib/navegacion/paneles";
import { AlertCircle, Check } from "../../../vendor/lucide-react";
import { ProveedorRanuraAcciones } from "./ranuraAcciones";
import "./compartir.css";

type Props = {
  /** Panel declarado (`?panel=`): abrir escribe el param y cerrar lo borra. */
  panel: PanelDeclarado;
  /** Clave de readiness y de superficie (`graficos/<clave>`). */
  clave: string;
  titulo: string;
  descripcion: string;
  icono: ReactNode;
  /** Ancho del kit: `md` 720, `lg` 980. */
  size: DialogSize;
  alto: DialogAlto;
  /** Adónde vuelve el foco si el disparador ya no está (el botón ⋯, que sobrevive al menú). */
  retornoRef: RefObject<HTMLElement | null>;
  mensaje: string;
  error: string;
  children: ReactNode;
};

const CONTROLES = "button, input, select, textarea, a[href], [tabindex]";

function enfocable(el: HTMLElement): boolean {
  if (el.matches(":disabled") || el.getAttribute("tabindex") === "-1" || el.getAttribute("aria-hidden") === "true") return false;
  if (el instanceof HTMLInputElement && el.type === "hidden") return false;
  return !el.closest("[hidden], [inert]");
}

/** Campos del cuerpo: un switch o una entrada, que no hacen nada en bloque con un Enter. */
const CAMPOS = "[role='switch'], input, select, textarea";

/**
 * El primer control del contenido: el primer campo del cuerpo (en Secciones JSON, el switch "Láminas" y no "Nada", que
 * apagaría los diez componentes con un Enter); si no hay, el primer control del cuerpo; si tampoco, la primera acción
 * del pie. Null sin ninguno.
 */
export function primerControlDelContenido(dialogo: HTMLElement): HTMLElement | null {
  const pasos: Array<[string, string]> = [
    [".pulso-dialog__body", CAMPOS],
    [".pulso-dialog__body", CONTROLES],
    [".pulso-dialog__actions", CONTROLES],
  ];
  for (const [zona, selector] of pasos) {
    const raiz = dialogo.querySelector<HTMLElement>(zona);
    const control = raiz ? Array.from(raiz.querySelectorAll<HTMLElement>(selector)).find(enfocable) : undefined;
    if (control) return control;
  }
  return null;
}

/** El foco sigue en la cabecera (la X que eligió Radix) o fuera del diálogo: todavía no lo movió nadie. */
export function focoSinElegir(dialogo: HTMLElement, activo: Element | null): boolean {
  if (!activo || !dialogo.contains(activo)) return true;
  return activo === dialogo || !!activo.closest(".pulso-dialog__head");
}

/** Montado dentro del cuerpo: al abrir pasa el foco de la X al primer control del contenido. */
function FocoInicial() {
  const ancla = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let marco = requestAnimationFrame(() => {
      marco = requestAnimationFrame(() => {
        const dialogo = ancla.current?.closest<HTMLElement>(".pulso-dialog");
        if (!dialogo || !focoSinElegir(dialogo, document.activeElement)) return;
        primerControlDelContenido(dialogo)?.focus();
      });
    });
    return () => cancelAnimationFrame(marco);
  }, []);
  return <span ref={ancla} hidden />;
}

export function DialogoCompartir({
  panel, clave, titulo, descripcion, icono, size, alto, retornoRef, mensaje, error, children,
}: Props) {
  const [ranura, setRanura] = useState<HTMLDivElement | null>(null);
  const estado = error ? (
    <span role="alert" className="pulso-f6-compartir-error">
      <AlertCircle size={12} aria-hidden="true" /> {error}
    </span>
  ) : mensaje ? (
    <span className="pulso-f6-compartir-estado">
      <Check size={12} aria-hidden="true" /> {mensaje}
    </span>
  ) : null;

  return (
    <Dialog
      panel={panel}
      size={size}
      alto={alto}
      icon={icono}
      title={titulo}
      subtitle={descripcion}
      portalScope=".pulso-graficos-frame"
      returnFocusTo={retornoRef}
      className="pulso-f6-compartir-dialogo"
      bodyClassName="pulso-f6-compartir-cuerpo"
      footerStatus={estado}
      footer={<div ref={setRanura} className="pulso-f6-compartir-acciones" />}
    >
      <ProveedorRanuraAcciones value={{ enDialogo: true, nodo: ranura }}>
        <FocoInicial />
        <div
          data-audit-ready={clave}
          data-qa-surface={`graficos/${clave}`}
          data-qa-geometry-group={`graficos/${clave}-cuerpo`}
          data-qa-geometry-contract="intrinsic"
        >
          <div data-qa-geometry-member>{children}</div>
        </div>
      </ProveedorRanuraAcciones>
    </Dialog>
  );
}
