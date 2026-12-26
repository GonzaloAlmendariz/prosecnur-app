/**
 * Publicación > Publicados (prototipo aprobado `22-v15-maq-publicar-publicados` y `-publicados-vacio`; contrato de
 * publicación en Cloudflare, 3.7): primero los enlaces públicos (`TablaDeEnlaces`, con su registro en el proyecto)
 * y después, en su propia sección, los paquetes (zip o archivo HTML único, columna Formato) con las acciones del kit
 * de entregables (abrir, mostrar en la carpeta o descargar): los de esta sesión y los que siguen en
 * Entregables/Dashboard junto al proyecto, con su aviso si el tablero cambió después de armarlos.
 */

import { AccionesArchivo } from "../../../../components/entregables/AccionesArchivo";
import { Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { EmptyState, LoadingBlock } from "../../../../components/States";
import { EstadoChip } from "../../../../components/EstadoChip";
import { Archive, Globe2, Package } from "../../../../vendor/lucide-react";
import type { FormatoDelPaquete } from "../modelo/tipos";
import { fechaDePublicacion } from "./fechaDePublicacion";
import { plural, textoDelPeso } from "./modeloPublicacion";
import { TablaDeEnlaces } from "./TablaDeEnlaces";
import { avisoDelPublicado } from "./publicadosDelProyecto";
import { usePublicacionStore, type Publicado } from "./usePublicacionStore";

export { fechaDePublicacion };

/** Nombre del formato en la columna Formato; sin el dato, zip. */
export const rotuloDelFormato = (formato: FormatoDelPaquete | undefined): string => (formato === "html" ? "HTML único" : "Zip");

export function PestanaPublicados({ publicados, onIrAPaquete, onAbrirConexiones }: { publicados: readonly Publicado[]; onIrAPaquete: () => void; onAbrirConexiones: () => void }) {
  const enlaces = usePublicacionStore((s) => s.enlaces);
  const delProyecto = usePublicacionStore((s) => s.alcanceDePublicados) === "proyecto";
  const leyendo = usePublicacionStore((s) => s.cargaDePublicados) === "cargando";
  const columnas: PulsoTableColumna<Publicado>[] = [
    {
      id: "tablero",
      encabezado: "Tablero",
      ancho: 320,
      celda: (p) => (
        <span className="tablero-publicacion-publicado">
          <strong>{p.titulo || p.archivo.nombre}</strong>
          {p.titulo ? <small>{p.archivo.nombre}</small> : null}
          {avisoDelPublicado(p) ? <EstadoChip label={avisoDelPublicado(p) ?? ""} tone={p.disponible === false ? "danger" : "warn"} /> : null}
        </span>
      ),
      valor: (p) => p.titulo || p.archivo.nombre,
    },
    { id: "fecha", encabezado: "Publicado", ancho: 170, celda: (p) => fechaDePublicacion(p.fecha), valor: (p) => p.fecha },
    { id: "formato", encabezado: "Formato", ancho: 120, celda: (p) => rotuloDelFormato(p.formato), valor: (p) => rotuloDelFormato(p.formato) },
    { id: "contenido", encabezado: "Contenido", ancho: 230, celda: (p) => `${plural(p.paginas, "página")}, ${plural(p.combinaciones, "combinación de filtros", "combinaciones de filtros")}` },
    { id: "peso", encabezado: "Peso", ancho: 100, tipo: "cifra", celda: (p) => (p.archivo.tamano ? textoDelPeso(p.archivo.tamano) : ""), valor: (p) => p.archivo.tamano ?? 0 },
    { id: "acciones", encabezado: "Archivo", ancho: 150, celda: (p) => <AccionesArchivo archivo={p.archivo} compacta sinDescargar /> },
  ];
  return (
    <Hoja className="tablero-publicacion-publicados" grupo="tablero/publicacion/publicados">
      <SeccionDeHoja titulo="Enlaces públicos" icono={Globe2} cuenta={enlaces ? enlaces.enlaces.length : null}>
        <TablaDeEnlaces onAbrirConexiones={onAbrirConexiones} />
      </SeccionDeHoja>
      <SeccionDeHoja titulo={leyendo ? "Paquetes" : delProyecto ? "Paquetes del proyecto" : "Paquetes de esta sesión"} icono={Archive} cuenta={leyendo ? null : publicados.length}>
        {leyendo ? (
          <LoadingBlock label="Leyendo los paquetes publicados" variant="inline" />
        ) : publicados.length ? (
          <PulsoTable columnas={columnas} filas={[...publicados]} idDeFila={(p) => p.id} ariaLabel={delProyecto ? "Paquetes del proyecto" : "Paquetes armados en esta sesión"} altoMaximo={100000} />
        ) : (
          <EmptyState
            icon={<Archive size={22} aria-hidden="true" />}
            title={delProyecto ? "Ningún paquete en el proyecto" : "Ningún paquete en esta sesión"}
            hint="Cada publicación deja su archivo junto al proyecto."
            cta={(
              <PulsoButton variant="secondary" size="sm" onClick={onIrAPaquete}>
                <Package size={14} aria-hidden="true" />
                Ir a Paquete
              </PulsoButton>
            )}
          />
        )}
      </SeccionDeHoja>
    </Hoja>
  );
}
