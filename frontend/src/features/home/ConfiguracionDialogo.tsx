import { GlobalSettingsDialog } from "./GlobalSettingsDialog";
import type { SettingsTab, TarjetaDeConfiguracion } from "./seccionesConfiguracion";
import { PULSO_FULL_NAME } from "./HomePage";
import { RELEASE_NOTES } from "./releaseNotes";

// La configuración global con lo que sólo sabe el Home (notas y atribución).
// Archivo propio para que <ConfiguracionHost/> la cargue diferida: el Layout
// está en el bundle principal y el diálogo pesa.
// `abierto` llega del anfitrión, que la deja montada tras la primera apertura
// para que al cerrarse corra la salida del diálogo.
export default function ConfiguracionDialogo({
  abierto,
  onClose,
  seccion,
  tarjeta = null,
}: {
  abierto: boolean;
  onClose: () => void;
  seccion: SettingsTab | null;
  tarjeta?: TarjetaDeConfiguracion | null;
}) {
  return (
    <GlobalSettingsDialog
      open={abierto}
      notes={RELEASE_NOTES}
      pulsoName={PULSO_FULL_NAME}
      onClose={onClose}
      seccionInicial={seccion}
      tarjetaInicial={tarjeta}
    />
  );
}
