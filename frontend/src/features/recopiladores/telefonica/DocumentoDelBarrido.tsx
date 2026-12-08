// Telefónica › Material › Libro de barrido (ADR 0155 §4, etapa 4): el libro de barrido del prototipo aprobado
// (vista `telefonica.material.plantilla`) en lugar de los pasos y la lista de columnas del revamp v5.
// Este archivo arma lo que sale del libro: "Generar y subir a Drive" (etapa 7, crea el Sheets en la carpeta
// del estudio y Monitoreo lo toma de Material), construirlo en un Sheets propio pegando su enlace, la base
// de barrido llena con la selección y la plantilla vacía. Las reglas del documento, que repetían el Léeme,
// ya no están en la vista.
//
// Contrato de Superficie: los paneles del libro son miembros del grupo `material-campo/telefonica/material/plantilla`
// (intrinsic) que declara el shell; ver LibroDeBarrido.

import { useCallback } from "react";

import {
  apiMaterialTelefonicaBaseBarrido,
  apiMaterialTelefonicaPlantilla,
  apiMaterialTelefonicaSheetsDrive,
  type ConfigTelefonica,
} from "../../../api/materialTelefonica";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { PulsoButton, PulsoButtonEnlace } from "../../../components/PulsoButton";
import { ExternalLink, UploadCloud } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { AccionBaseDeBarrido, useResumenBaseDeBarrido } from "./BaseDeBarrido";
import { BarridoEnSheets } from "./BarridoEnSheets";
import { LibroDeBarrido } from "./LibroDeBarrido";
import { FalloEnDrive, ResultadoEnDrive, useSubirADrive } from "./SubirADrive";
import "./barrido.css";

const fmt = (n: number) => n.toLocaleString("es-PE");

type Props = {
  config: ConfigTelefonica;
  campaignId: string;
  /** Se conservan por la firma que usa SeccionesTelefonicas; los pasos que los usaban ya no están. */
  hrefCasos?: string;
  hrefFuentes?: string;
  onCambio: () => void;
};

export function DocumentoDelBarrido({ config, campaignId, onCambio }: Props) {
  // La espera y el archivo van en el contenedor del kit (ADR 0133): el botón sólo se deshabilita.
  const gen = useGeneracion({ titulo: "Plantilla vacía", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "la" });
  const genBase = useGeneracion({ titulo: "Base de barrido", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "la" });
  const resumenBase = useResumenBaseDeBarrido(campaignId, config.revision);
  const enCurso = gen.estado.fase === "en_curso";
  const { barrido } = config;
  const casos = config.muestra + config.backup;
  const generar = () => { void gen.ejecutar(() => apiMaterialTelefonicaPlantilla(campaignId)); };
  const generarBase = () => { void genBase.ejecutar(() => apiMaterialTelefonicaBaseBarrido(campaignId)); };
  // Tras subir, la campaña se relee: `barrido.construido` y su enlace salen de ahí.
  const subir = useCallback(() => apiMaterialTelefonicaSheetsDrive(campaignId), [campaignId]);
  const drive = useSubirADrive(subir, onCambio);
  const generado = barrido.construido && Boolean(barrido.url);

  const acciones = (
    <>
      {generado && barrido.url ? (
        <PulsoButtonEnlace variant="secondary" size="sm" href={barrido.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={14} aria-hidden /> Abrir en Drive
        </PulsoButtonEnlace>
      ) : null}
      <PulsoButton variant="primary" size="sm" disabled={drive.ocupado} aria-busy={drive.ocupado} onClick={drive.ejecutar}>
        <UploadCloud size={14} aria-hidden /> {drive.ocupado ? "Subiendo a Drive" : generado ? "Volver a generar" : "Generar y subir a Drive"}
      </PulsoButton>
    </>
  );

  const salidas = (
    <>
      {drive.fallo ? <FalloEnDrive fallo={drive.fallo} /> : null}
      {drive.hecho ? <ResultadoEnDrive resultado={drive.hecho} /> : null}
      <BarridoEnSheets campaignId={campaignId} sensibles={config.sensibles} construido={barrido.construido} onHecho={onCambio} />
      <div className="rec-tel-alterno">
        <span className="rec-tel-alterno-titulo">Sin Google Sheets, en Excel</span>
        <AccionBaseDeBarrido resumen={resumenBase} enCurso={genBase.estado.fase === "en_curso"} onGenerar={generarBase} />
        <PulsoButton variant="ghost" size="sm" disabled={enCurso} onClick={generar}>
          {`Plantilla vacía${casos ? ` (${fmt(casos)} filas)` : " (2,000 filas)"}`}
        </PulsoButton>
      </div>
      <ContenedorEntregable estado={genBase.estado} forma="bloque" onCerrar={genBase.cerrar} />
      <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
    </>
  );

  return <LibroDeBarrido config={config} campaignId={campaignId} onCambio={onCambio} acciones={acciones} salidas={salidas} />;
}
