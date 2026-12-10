import { ZonaVidrio } from "../../components/vidrio/ZonaVidrio";
import { MaterialCampoShell } from "./campanas/MaterialCampoShell";

/**
 * Route boundary only; the campaign list and each campaign live in owned files (ADR 0111).
 * Prueba de vidrio líquido: el módulo entero va dentro de `ZonaVidrio` (se apaga desde su control).
 */
export default function RecopiladoresPage() {
  return (
    <ZonaVidrio>
      <MaterialCampoShell />
    </ZonaVidrio>
  );
}
