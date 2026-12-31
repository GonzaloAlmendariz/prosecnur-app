// Los códigos de una pregunta que cambió después de aplicar: cuántas respuestas tiene cada uno en la base
// codificada y cuántas en Codificar.
import type { PreguntaCambiada } from "../../../api/codificacionCambios";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { filasCambiadas, type FilaCambiada } from "./codigosCambiados";

const COLUMNAS: readonly PulsoTableColumna<FilaCambiada>[] = [
  { id: "codigo", encabezado: "Código", ancho: 70, celda: (f) => <code>{f.codigo}</code> },
  {
    id: "categoria",
    encabezado: "Categoría",
    ancho: 240,
    celda: (f) => (
      <span className="pulso-aplicar-categoria-cambiada">
        {f.categoria}
        {f.antes ? <small>En la base: {f.antes}</small> : null}
      </span>
    ),
  },
  { id: "base", encabezado: "En la base", ancho: 90, tipo: "cifra", celda: (f) => f.enLaBase },
  { id: "codificar", encabezado: "En Codificar", ancho: 100, tipo: "cifra", celda: (f) => (f.cambio ? <strong>{f.enCodificar}</strong> : f.enCodificar) },
];

export function TablaDeCambios({ pregunta }: { pregunta: PreguntaCambiada }) {
  return (
    <div className="pulso-aplicar-cambios">
      <PulsoTable columnas={COLUMNAS} filas={filasCambiadas(pregunta)} idDeFila={(f) => f.id} ariaLabel={`Códigos de ${pregunta.parent}`} vacio="La pregunta no tiene códigos." />
    </div>
  );
}
