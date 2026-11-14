// Marco de los diálogos "Plan portátil" y "Exportar o importar secciones" que abre el menú ⋯ de la barra de Láminas
// (decisión 10). Monta el Dialog del kit (G2 de la segunda pasada, 2026-11-14, como G1 con Atajos y la vista previa del
// Word): capa de modal sobre la barra del informe, entrada y salida del kit con movimiento reducido, Escape y velo
// cierran, `?panel=` lo abre y el foco vuelve al botón ⋯. El portal se monta dentro de `.pulso-graficos-frame`, donde
// resuelven los estilos del cuerpo compartido con el Editor anterior. El cuerpo es el único dueño del desplazamiento
// (C4) y las acciones del cuerpo van al pie fijo por la ranura de `ranuraAcciones.tsx`.

import { useState, type ReactNode, type RefObject } from "react";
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
  retornoRef: RefObject<HTMLElement>;
  mensaje: string;
  error: string;
  children: ReactNode;
};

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
