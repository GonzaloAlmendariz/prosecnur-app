// Accesos › Vinculación: la cabecera y las filas Curso-horario, Código, Enlace y QR (vista `aulas.accesos.vinculacion`
// del prototipo v42) y el botón "Descargar Excel de accesos", que arma el .xlsx en el navegador. La tabla la abre
// AccessSection; aquí van su cuerpo y sus descargas.
//
// Las dos descargas son archivos armados en el front y se entregan por el kit (ADR 0133): el Excel en forma
// anclada bajo su botón; el QR de una fila, en bloque sobre la tabla. El QR se dibuja al pedirlo: un SVG por aula en
// una tabla de miles pesaría megas.

import { useCallback, useMemo, useState, type ReactNode } from "react";

import { Termino } from "../../../components/Termino";
import { ArchivoLocal } from "../../../components/entregables/archivoLocal";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import { FileSpreadsheet, QrCode } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { filtrarVinculacion, hojaDeAccesos, nombreDelExcelDeAccesos, type FilaDeVinculacion } from "./accesosDeVinculacion";
import { libroXlsx, MIME_XLSX } from "./libroXlsx";
import { opcionesDeMuestra, TODAS } from "./modeloImpresion";
import { qrSvg } from "./qrDeEnlace";
import "../styles/entregas.css";
import "./piezasDeAulas.css";
import "./fichasParaImprimir.css";

export function excelDeAccesos(filas: readonly FilaDeVinculacion[]): ArchivoLocal {
  const bytes = libroXlsx(hojaDeAccesos(filas));
  const copia = new Uint8Array(bytes.byteLength);
  copia.set(bytes);
  return new ArchivoLocal(new Blob([copia.buffer], { type: MIME_XLSX }), nombreDelExcelDeAccesos(filas.length));
}

export function BotonExcelDeAccesos({ filas }: { filas: readonly FilaDeVinculacion[] }) {
  const gen = useGeneracion({ titulo: "Excel de accesos", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "el" });
  return (
    <span className="rec-entrega-anclaje">
      <PulsoButton
        variant="secondary"
        size="sm"
        disabled={!filas.length || gen.estado.fase === "en_curso"}
        title={filas.length ? undefined : "Todavía no hay accesos que descargar."}
        onClick={() => { void gen.ejecutar(async () => excelDeAccesos(filas)); }}
      >
        <FileSpreadsheet size={14} aria-hidden /> Descargar Excel de {formatoConteoDe(filas.length, "enlace")}
      </PulsoButton>
      <ContenedorEntregable estado={gen.estado} forma="anclada" onCerrar={gen.cerrar} />
    </span>
  );
}

const nombreDeArchivo = (s: string) => s.replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "") || "aula";

/** El QR de una fila como SVG, entregado por el kit; `contenedor` va sobre la tabla. */
export function useQrDeVinculacion(): { descargar: (fila: FilaDeVinculacion) => void; contenedor: ReactNode } {
  const gen = useGeneracion({ titulo: "QR del aula", modulo: MODULO_MATERIAL, formato: "svg", articulo: "el" });
  const { ejecutar } = gen;
  const descargar = useCallback((fila: FilaDeVinculacion) => {
    const url = fila.url;
    if (!url) return;
    void ejecutar(
      async () => new ArchivoLocal(new Blob([await qrSvg(url)], { type: "image/svg+xml" }), `QR ${nombreDeArchivo(fila.cursoHorario)}.svg`),
      { titulo: `QR de ${fila.cursoHorario}` },
    );
  }, [ejecutar]);
  return { descargar, contenedor: <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} /> };
}

/** El filtro por lugar en la muestra y la búsqueda. El Excel lleva las filas que quedan a la vista. */
export function useFiltroDeEnlaces(filas: readonly FilaDeVinculacion[]): { vistas: FilaDeVinculacion[]; controles: ReactNode } {
  const [muestra, setMuestra] = useState(TODAS);
  const [busqueda, setBusqueda] = useState("");
  const vistas = useMemo(() => filtrarVinculacion(filas, muestra, busqueda), [busqueda, filas, muestra]);
  const opciones = useMemo(() => opcionesDeMuestra(filas.map((f) => f.muestra)), [filas]);
  return {
    vistas,
    controles: (
      <>
        <div className="rec-aul-imp-filtros" role="group" aria-label="Filtros">
          <PulsoSelect size="sm" ariaLabel="Muestra" value={muestra} onValueChange={setMuestra} options={opciones} />
          <PulsoInput type="search" size="sm" aria-label="Buscar un aula" placeholder="Buscar curso-horario, curso o código" value={busqueda} onChange={(ev) => setBusqueda(ev.target.value)} />
        </div>
        {vistas.length ? null : <p className="rec-aul-nota" role="status">Ningún aula coincide con los filtros.</p>}
      </>
    ),
  };
}

/** La causa que comparten todas las filas sin enlace, si todas la comparten: se dice una vez y no en cada fila. */
export function causaComun(filas: readonly FilaDeVinculacion[]): string | null {
  if (!filas.length || filas.some((f) => f.url)) return null;
  const causas = new Set(filas.map((f) => f.causa ?? ""));
  return causas.size === 1 ? [...causas][0] || null : null;
}

export function CuerpoDeVinculacion({ filas, rotuloDeEstado, onQr }: {
  filas: readonly FilaDeVinculacion[];
  rotuloDeEstado: (estado: string) => string;
  onQr: (fila: FilaDeVinculacion) => void;
}) {
  const comun = causaComun(filas);
  return (
    <>
      {comun ? <caption className="rec-aul-vinculacion-aviso">{comun} Ningún aula tiene enlace todavía.</caption> : null}
      <thead><tr><th><Termino>Curso-horario</Termino></th><th>Muestra</th><th>Código</th><th>Enlace</th><th>QR</th><th>Estado</th></tr></thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.accessId}>
            <td title={f.accessId}><strong>{f.cursoHorario}</strong><small>{f.curso}</small></td>
            <td>{f.muestra}</td>
            <td>
              {/* Una etiqueta por campo del enlace (el código del aula y, si el formulario lo pide, otro valor como el
                  módulo): así ninguna se parte en dos renglones. */}
              <span className="rec-aul-codigos">
                {f.codigos?.length
                  ? f.codigos.map((c) => <span key={c.campo} className="rec-aul-etiqueta" title={`Campo ${c.campo}`}>{c.valor}</span>)
                  : <span className="rec-aul-etiqueta">{f.codigo || "Sin código"}</span>}
              </span>
            </td>
            <td className="rec-aul-vinculacion-enlace">
              {f.url ? <span title={f.url}>{f.url}</span> : <span className="rec-aul-sin-enlace" title={f.causa ?? undefined}>{comun ? "Sin enlace" : f.causa}</span>}
            </td>
            <td>
              <PulsoButton
                variant="ghost"
                size="sm"
                disabled={!f.url}
                aria-label={`Descargar el QR de ${f.cursoHorario}`}
                title={f.url ? `QR de ${f.cursoHorario}` : f.causa ?? undefined}
                onClick={() => onQr(f)}
              >
                <QrCode size={15} aria-hidden />
              </PulsoButton>
            </td>
            <td><span className={`rec-state is-${f.estado}`}>{rotuloDeEstado(f.estado)}</span></td>
          </tr>
        ))}
      </tbody>
    </>
  );
}
