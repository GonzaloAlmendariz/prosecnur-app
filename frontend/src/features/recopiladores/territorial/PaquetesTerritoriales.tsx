// Territorial › Paquetes › Armado (ADR 0118 §1, revamp v5): "Para la imprenta" es la lista de
// piezas para la imprenta con su acción (ZIP con su detalle por distrito, Excel operativo, hojas de ruteo y
// consolidados), con los mismos endpoints que Selección › Salidas en Hojas de ruta (`salidas.ts`). Arriba va el
// material de cada encuestador (ADR 0170). Ninguno cambia la selección aleatoria: sólo producen archivos. Los
// reemplazos puntuales están en `ReemplazosPuntuales.tsx`, en Seguimiento (ADR 0161).
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/paquetes` (intrinsic): una tarjeta por miembro.
// - C3/C4: cada tarjeta contiene su vacío; el scroll es del panel de la sección.
//
// Los archivos se entregan por el kit de entregables (ADR 0133): el botón
// sólo se deshabilita y el contenedor (bloque) queda bajo su pieza, con la línea
// de avance del job y el archivo listo; sin enlaces «Descargar» de segundo clic.

import { resumenDelZip } from "./resumenDelZip";
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  apiHojasRutaGenerate,
  apiHojasRutaRouteWorkbook,
  muestraConCuotasRepartidas,
  type HojasRutaJobResult,
  type HojasRutaState,
  type HojasRutaWorkbookResult,
} from "../../../api/hojasRuta";
import type { UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { PulsoButton } from "../../../components/PulsoButton";
import { Archive, FileSpreadsheet } from "../../../vendor/lucide-react";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { Panel } from "../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import {
  conteosDelPaquete,
  conteosPorDistrito,
  listoParaEntregar,
  pasosDeEntrega,
  pesoLegible,
} from "../../hojasRuta/mapa/seleccion/salidas";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import type { MaterialPorEncuestador as MaterialPorEncuestadorLeido } from "../../../api/materialPorEncuestador";
import { HojasDelPaquete } from "./HojasDeCampo";
import { MaterialPorEncuestador } from "./MaterialPorEncuestador";
import { resumenDelReparto } from "./modeloPorEncuestador";
import "./paquetes.css";
import { AvisoDesactualizada, HREF_REENVIO, VacioSinFuente } from "./UnidadesTerritoriales";
import { MODULO_MATERIAL, causaConPista } from "../entregas/modeloEntrega";
import "../styles/entregas.css";

const fmt = (n: number) => new Intl.NumberFormat("es-PE").format(Math.round(Number(n) || 0));
type FilaPaquete = { ubigeo: string; distrito: string; titulares: number; reemplazos: number; zonas: number };
const COLUMNAS_PAQUETE: PulsoTableColumna<FilaPaquete>[] = [
  { id: "distrito", encabezado: "Distrito", ancho: 220, celda: (f) => (f.ubigeo === "total" ? <strong>Total</strong> : nombreDistrito(f.distrito)) },
  { id: "titulares", encabezado: "Fichas titulares", ancho: 130, tipo: "cifra", celda: (f) => fmt(f.titulares) },
  { id: "reemplazos", encabezado: "Fichas de reemplazo", ancho: 150, tipo: "cifra", celda: (f) => fmt(f.reemplazos) },
  { id: "zonas", encabezado: "Hojas por zona", ancho: 130, tipo: "cifra", celda: (f) => fmt(f.zonas) },
];
/** Lo que la pantalla recuerda de cada archivo ya generado (para las cifras y la nota del contenedor). */
type Generados = {
  zip: HojasRutaJobResult | null;
  excel: HojasRutaWorkbookResult | null;
};
const INICIAL: Generados = { zip: null, excel: null };

type ResumenDeReparto = ReturnType<typeof resumenDelReparto>;

type Props = {
  campaignId: string;
  unidades: UnidadesTerritoriales | null;
  hojas: HojasRutaState | null;
  onRecargar: () => Promise<void>;
  /** Plan de campo, donde se asigna cada UMP o zona. */
  hrefPlan: string;
};

export function PaquetesTerritoriales({ campaignId, unidades, hojas, onRecargar, hrefPlan }: Props) {
  const [e, setE] = useState<Generados>(INICIAL);
  const genZip = useGeneracion({ titulo: "Paquete de campo", modulo: MODULO_MATERIAL, formato: "zip", articulo: "el", describirError: causaConPista });
  const genExcel = useGeneracion({ titulo: "Excel operativo", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "el", describirError: causaConPista });
  const [reparto, setReparto] = useState<ResumenDeReparto | null>(null);
  const alLeerReparto = useCallback((r: MaterialPorEncuestadorLeido | null) => setReparto(r ? resumenDelReparto(r) : null), []);
  const config = hojas?.integrated_config ?? null;
  const salidas = hojas?.workspace_outputs ?? null;
  const muestra = salidas?.sample ?? null;
  const pasos = pasosDeEntrega(config?.territorios.length ?? 0, salidas);
  const listo = listoParaEntregar(pasos);
  const corriendo = [genZip, genExcel].some((g) => g.estado.fase === "en_curso");
  const paquete = conteosDelPaquete(muestra?.blocks ?? [], muestra?.replacement_blocks ?? []);
  const porDistrito = useMemo(() => conteosPorDistrito(muestra?.blocks ?? [], muestra?.replacement_blocks ?? []), [muestra]);
  if (!unidades) {
    return (
      <div className="rec-terr-seccion" data-qa-geometry-capacity="owned">
        <VacioSinFuente mensaje={null} />
      </div>
    );
  }

  // Los datos que vuelven son los del motor (`HojasRutaJobResult`…); el kit ya comprobó que traen el archivo.
  const generarZip = () => {
    if (!config) return;
    void genZip.ejecutar(() => apiHojasRutaGenerate(config, muestra)).then((r) => {
      if (r.ok) setE((s) => ({ ...s, zip: r.datos as HojasRutaJobResult }));
    });
  };
  const generarExcel = () => {
    if (!config) return;
    void genExcel.ejecutar(() => apiHojasRutaRouteWorkbook(config, muestra)).then((r) => {
      if (r.ok) setE((s) => ({ ...s, excel: r.datos as HojasRutaWorkbookResult }));
    });
  };
  return (
    <div className="rec-terr-seccion rec-terr-seccion--paquetes">
      {unidades.stale ? <AvisoDesactualizada enviadoAt={unidades.enviado_at} /> : null}
      {unidades.kind !== "cuotas" && muestra && !muestraConCuotasRepartidas(muestra.blocks) ? (
        <div className="rec-terr-aviso" role="status">
          <p>
            Las hojas de esta muestra piden la mitad de hombres y la mitad de mujeres en todos los distritos. Reparte las cuotas por
            distrito en Hojas de ruta antes de armar el paquete. <Link to={HREF_REENVIO}>Ir a Hojas de ruta</Link>
          </p>
        </div>
      ) : null}

      {/* Pasada de diseño (2 nov 2026): lo que lleva el paquete se lee arriba, en cifras, y cada parte vive en su Panel. */}
      {unidades.kind !== "cuotas" ? <CifrasEnTarjeta
        cifras={[
          { id: "titulares", rotulo: "Titulares", valor: fmt(paquete.titulares), nota: "una ficha y una hoja de ruteo cada una" },
          { id: "reemplazos", rotulo: "Reemplazos", valor: fmt(paquete.reemplazos), nota: "por si una titular falla" },
          { id: "zonas", rotulo: "Zonas", valor: fmt(paquete.zonas), nota: `en ${fmt(porDistrito.length)} ${porDistrito.length === 1 ? "distrito" : "distritos"}` },
          ...(reparto?.personas ? [{
            id: "encuestadores", rotulo: "Material al día", valor: fmt(reparto.alDia), de: reparto.personas,
            nota: reparto.cambio ? `${fmt(reparto.cambio)} ${reparto.cambio === 1 ? "cambió" : "cambiaron"} después de generarse` : "encuestadores con su PDF generado",
            avance: { valor: reparto.alDia, total: reparto.personas, etiqueta: "Encuestadores con su material al día" },
          }] : []),
        ]}
        grupo="material-campo/territorial/paquetes/cifras"
      /> : null}
      <div className="rec-terr-paquetes is-una-columna" data-qa-geometry-group="material-campo/territorial/paquetes" data-qa-geometry-contract="intrinsic">
        <div className="rec-terr-paquetes-principal" data-qa-geometry-member>
          <MaterialPorEncuestador campaignId={campaignId} hrefPlan={hrefPlan} bloqueada={unidades.stale} onReparto={alLeerReparto} />
          {unidades.kind !== "cuotas" ? <Panel
            className="rec-terr-piezas"
            title={<><Archive size={16} aria-hidden /> Para la imprenta</>}
            hint="Toda la muestra, ordenada por distrito. No separa por encuestador."
          >
            {!listo ? (
              <p className="rec-terr-aviso" role="status">
                Falta en Hojas de ruta: {pasos.filter((p) => !p.ok).map((p) => p.label.toLocaleLowerCase("es-PE")).join(", ")}. <Link to={HREF_REENVIO}>Ir a Hojas de ruta</Link>
              </p>
            ) : null}
            {!muestra ? (
              <div className="rec-terr-fila">
                <p className="rec-terr-nota">Hojas de ruta no tiene una muestra guardada con la que armar el paquete.</p>
                <PulsoButton variant="ghost" size="sm" onClick={() => { void onRecargar(); }}>Volver a leer Hojas de ruta</PulsoButton>
              </div>
            ) : null}
            <ul className="rec-terr-piezas-lista" data-qa-geometry-group="material-campo/territorial/paquetes/piezas" data-qa-geometry-contract="intrinsic">
              <li className="rec-terr-pieza">
                <span className="rec-terr-pieza-icono" aria-hidden><Archive size={16} /></span>
                <span className="rec-terr-pieza-texto">
                  <strong>Paquete de campo</strong>
                  {/* Lo que arma el motor (hojas_ruta_engine.R): carpetas Titulares, Reemplazos y Zonas, y PDF_unificados
                      con un PDF largo de cada grupo para imprimirlo de una vez. */}
                  <small>Titulares y reemplazos en carpetas aparte, cada grupo también en un PDF unificado para imprimir de una vez, más las hojas de zona y el Excel operativo</small>
                </span>
                <span className="rec-terr-pieza-formato">ZIP</span>
                <PulsoButton variant="secondary" size="sm" disabled={!config || !listo || corriendo || unidades.stale} onClick={generarZip}>
                  Generar
                </PulsoButton>
                <div className="rec-terr-pieza-extra">
                  <ContenedorEntregable
                    estado={genZip.estado}
                    forma="bloque"
                    onCerrar={genZip.cerrar}
                    pie={e.zip ? <span className="rec-entrega-nota">{resumenDelZip(e.zip, pesoLegible(e.zip.size))}</span> : undefined}
                  />
                  {muestra ? (
                    <details className="rec-terr-pieza-detalle">
                      <summary>Ver por distrito ({fmt(porDistrito.length)})</summary>
                      <PulsoTable
                        columnas={COLUMNAS_PAQUETE}
                        filas={[...porDistrito, { ubigeo: "total", distrito: "Total", titulares: paquete.titulares, reemplazos: paquete.reemplazos, zonas: paquete.zonas }]}
                        idDeFila={(f) => f.ubigeo}
                        ariaLabel="Contenido del paquete por distrito"
                        densidad="compacta"
                        altoMaximo={100000}
                      />
                    </details>
                  ) : null}
                </div>
              </li>
              <li className="rec-terr-pieza">
                <span className="rec-terr-pieza-icono" aria-hidden><FileSpreadsheet size={16} /></span>
                <span className="rec-terr-pieza-texto">
                  <strong>Excel operativo</strong>
                  <small>
                    {e.excel
                      ? `${fmt(e.excel.n_blocks)} titulares y ${fmt(e.excel.n_replacement_blocks)} reemplazos, ${pesoLegible(e.excel.size)}`
                      : `${fmt(paquete.titulares)} titulares en tres hojas: resumen por distrito, hojas de ruta y cuotas`}
                  </small>
                </span>
                <span className="rec-terr-pieza-formato">XLSX</span>
                <PulsoButton variant="secondary" size="sm" disabled={!config || !listo || corriendo || unidades.stale} onClick={generarExcel}>
                  Generar
                </PulsoButton>
                <div className="rec-terr-pieza-extra">
                  <ContenedorEntregable estado={genExcel.estado} forma="bloque" onCerrar={genExcel.cerrar} />
                </div>
              </li>
            </ul>
          </Panel> : null}

          {unidades.kind !== "cuotas" ? <HojasDelPaquete campaignId={campaignId} unidades={unidades} /> : null}
        </div>
      </div>
    </div>
  );
}
