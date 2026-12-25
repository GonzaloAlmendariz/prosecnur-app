// Telefónica › Cierre › Traspaso: el Excel con el cierre de cada caso (llave, status final y fecha de la última
// llamada), leído del libro de barrido. Lo recibe la aplicación que armó el marco telefónico generado.
//
// Contrato de Superficie: un Panel, miembro del grupo de la pestaña (intrinsic); sin scroll propio (C4).

import { useState } from "react";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { apiMaterialTelefonicaCierre, type CierreTelefonico } from "../../../api/materialTelefonicaCierre";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { FileSpreadsheet } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";

const contar = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

/** Los casos del archivo y, si los hay, los datos que faltan en el libro de barrido. */
export function lineasDelCierre(c: CierreTelefonico): string[] {
  const lineas = [`${contar(c.casos, "caso", "casos")}, ${formatoConteo(c.sin_llamar)} sin llamar.`];
  if (c.sin_status) lineas.push(`${contar(c.sin_status, "caso tiene", "casos tienen")} intentos o fecha y no status: en el archivo el status va vacío.`);
  if (c.sin_llave) lineas.push(`${contar(c.sin_llave, "fila con datos no tiene", "filas con datos no tienen")} código y no ${c.sin_llave === 1 ? "está" : "están"} en el archivo.`);
  if (c.fechas_ilegibles) lineas.push(`${contar(c.fechas_ilegibles, "fecha no se pudo leer y va vacía", "fechas no se pudieron leer y van vacías")}.`);
  return lineas;
}

export function CierreDelBarrido({ config }: { config: ConfigTelefonica }) {
  const gen = useGeneracion({ titulo: "Cierre del barrido", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "el" });
  const [cierre, setCierre] = useState<CierreTelefonico | null>(null);
  const { construido } = config.barrido;
  const exportar = () => {
    setCierre(null);
    void gen.ejecutar(async () => {
      const r = await apiMaterialTelefonicaCierre(config.campaign_id);
      setCierre(r);
      return r;
    });
  };
  return (
    <Panel
      className="rec-tel-cierre"
      data-qa-geometry-member
      title={<><FileSpreadsheet size={16} aria-hidden /> Cierre del barrido</>}
      actions={(
        <PulsoButton variant="secondary" size="sm" disabled={!construido || gen.estado.fase === "en_curso"} onClick={exportar}>
          Exportar cierre
        </PulsoButton>
      )}
    >
      <p className="rec-terr-nota">
        {construido
          ? "Excel con el código, el status final y la fecha de la última llamada de cada caso, sin nombres, teléfonos ni respuestas."
          : "La campaña no tiene su libro de barrido en Google Sheets: el cierre se lee de ahí."}
      </p>
      {cierre ? (
        <ul className="rec-tel-lista" role="status">
          {lineasDelCierre(cierre).map((l) => <li key={l}>{l}</li>)}
        </ul>
      ) : null}
      <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
    </Panel>
  );
}
