// El error de una acción del editor. El cuestionario abierto sigue en uso, así que el título nombra la acción que falló.
// Si el archivo elegido es de otro tipo, ofrece abrirlo donde corresponde.
import { PulsoButton } from "../../../components/PulsoButton";
import { ErrorBlock } from "../../../components/States";

export type ErrorDelEditor = {
  titulo: string;
  detalle: string;
  /** El archivo que se intentó importar. */
  archivo?: File;
  /** Lo que el motor reconoció en él. */
  tipo?: string;
};

/** Lee el tipo de archivo que el motor adjunta al error de importación (`details.archivo.tipo`). */
export function tipoDeArchivoDelError(error: unknown): string | undefined {
  const detalles = (error as { detalles?: { archivo?: { tipo?: unknown } } } | null)?.detalles;
  return typeof detalles?.archivo?.tipo === "string" ? detalles.archivo.tipo : undefined;
}

export function errorDeImportacion(archivo: File, error: unknown): ErrorDelEditor {
  return {
    titulo: `No se importó "${archivo.name}"`,
    detalle: error instanceof Error ? error.message : String(error),
    archivo,
    tipo: tipoDeArchivoDelError(error),
  };
}

export function BloqueErrorDelEditor({ error, hayCuestionario, onElegirOtro, onAbrirEnCarga, onCerrar }: {
  error: ErrorDelEditor;
  hayCuestionario: boolean;
  onElegirOtro: () => void;
  onAbrirEnCarga: (archivo: File) => void;
  onCerrar: () => void;
}) {
  const { archivo } = error;
  if (!archivo) return <ErrorBlock label={error.titulo} detail={error.detalle} />;
  return (
    <ErrorBlock
      variante="enmarcado"
      label={error.titulo}
      detail={error.detalle}
      queda={hayCuestionario ? "El cuestionario abierto no cambió" : undefined}
      acciones={
        <>
          {error.tipo === "base" ? (
            <PulsoButton variant="primary" size="md" onClick={() => onAbrirEnCarga(archivo)}>Abrir en Carga</PulsoButton>
          ) : null}
          <PulsoButton variant="secondary" size="md" onClick={onElegirOtro}>Elegir otro archivo</PulsoButton>
          <PulsoButton variant="ghost" size="md" onClick={onCerrar}>Cerrar</PulsoButton>
        </>
      }
    />
  );
}
