/**
 * Publicación > Publicados (prototipo aprobado `22-v15-maq-publicar-publicados` y `-publicados-vacio`): lo que se
 * publicó en esta sesión, con el archivo y sus acciones del kit de entregables (abrir, mostrar en la carpeta o
 * descargar). La lista vive solo en la sesión: el motor todavía no lleva un registro de publicados entre aperturas.
 * La vigencia, el enlace y el retiro del prototipo son del enlace público, que no se construye.
 */

import { AccionesArchivo } from "../../../../components/entregables/AccionesArchivo";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { EmptyState } from "../../../../components/States";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Archive, Package } from "../../../../vendor/lucide-react";
import { plural, textoDelPeso } from "./modeloPublicacion";
import type { Publicado } from "./usePublicacionStore";

/** "22 nov 2026, 15:12". */
export function fechaDePublicacion(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const fecha = d.toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" }).replace(/\./g, "");
  const hora = d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${fecha}, ${hora}`;
}

export function PestanaPublicados({ publicados, onIrAPaquete }: { publicados: readonly Publicado[]; onIrAPaquete: () => void }) {
  const columnas: PulsoTableColumna<Publicado>[] = [
    {
      id: "tablero",
      encabezado: "Tablero",
      ancho: 320,
      celda: (p) => (
        <span className="tablero-publicacion-publicado">
          <strong>{p.titulo}</strong>
          <small>{p.archivo.nombre}</small>
        </span>
      ),
      valor: (p) => p.titulo,
    },
    { id: "fecha", encabezado: "Publicado", ancho: 170, celda: (p) => fechaDePublicacion(p.fecha), valor: (p) => p.fecha },
    { id: "contenido", encabezado: "Contenido", ancho: 230, celda: (p) => `${plural(p.paginas, "página")}, ${formatoConteo(p.combinaciones)} combinaciones` },
    { id: "peso", encabezado: "Peso", ancho: 100, tipo: "cifra", celda: (p) => (p.archivo.tamano ? textoDelPeso(p.archivo.tamano) : ""), valor: (p) => p.archivo.tamano ?? 0 },
    { id: "acciones", encabezado: "Archivo", ancho: 150, celda: (p) => <AccionesArchivo archivo={p.archivo} compacta sinDescargar /> },
  ];
  return (
    <div className="tablero-publicacion-publicados">
      <Panel
        className="tablero-datos-panel"
        title={(
          <span className="tablero-datos-titulo">
            <Archive size={16} aria-hidden="true" />
            Tableros publicados
            <span className="tablero-datos-cuenta">{publicados.length}</span>
          </span>
        )}
      >
        {publicados.length ? (
          <PulsoTable columnas={columnas} filas={[...publicados]} idDeFila={(p) => p.id} ariaLabel="Tableros publicados en esta sesión" altoMaximo={100000} />
        ) : (
          <EmptyState
            icon={<Archive size={22} aria-hidden="true" />}
            title="Ningún tablero publicado"
            hint="Lo que publiques en esta sesión aparece aquí, con su archivo junto al proyecto."
            cta={(
              <PulsoButton variant="secondary" size="sm" onClick={onIrAPaquete}>
                <Package size={14} aria-hidden="true" />
                Ir a Paquete
              </PulsoButton>
            )}
          />
        )}
      </Panel>
    </div>
  );
}
