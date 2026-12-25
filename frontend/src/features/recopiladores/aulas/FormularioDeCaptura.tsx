// Accesos › Canales: una fila por formulario, con su nombre, plataforma, enlaces listos y última lectura. El
// identificador de la plataforma queda en el `title` del nombre.

import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { FileSpreadsheet } from "../../../vendor/lucide-react";
import type { FilaDeFormulario } from "./modeloFormularioDeCaptura";

const COLUMNAS: readonly PulsoTableColumna<FilaDeFormulario>[] = [
  { id: "nombre", encabezado: "Formulario", ancho: 300, celda: (f) => <strong title={f.id}>{f.nombre}</strong> },
  { id: "plataforma", encabezado: "Plataforma", ancho: 130, celda: (f) => f.plataforma },
  { id: "listos", encabezado: "Enlaces listos", ancho: 120, tipo: "cifra", celda: (f) => f.listos },
  { id: "lectura", encabezado: "Última lectura", ancho: 190, celda: (f) => f.ultimaLectura },
  { id: "estado", encabezado: "Estado", ancho: 160, celda: (f) => <EstadoChip label={f.estado.rotulo} tone={f.estado.tono} /> },
];

export function FormularioDeCaptura({ fila }: { fila: FilaDeFormulario }) {
  return (
    <Panel title={<><FileSpreadsheet size={16} aria-hidden /> Formulario de captura</>}>
      <PulsoTable columnas={COLUMNAS} filas={[fila]} idDeFila={(f) => f.id} ariaLabel="Formulario de captura" />
    </Panel>
  );
}
