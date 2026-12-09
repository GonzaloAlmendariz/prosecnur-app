// Territorial › Paquetes en una muestra por cuotas (ADR 0125 §2, ADR 0147). El paquete por distrito, el Excel
// operativo y los reemplazos puntuales se arman con UMP de selección aleatoria: un envío por cuotas no las trae, así que
// aquí no se pintan apagados ni se pide a Hojas de ruta "cuotas, manzanas" que no aplican. Lo que campo lleva en
// cuotas es la hoja de conteo de cada sede o zona (el mismo endpoint que Zonas) y sus fichas.
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/paquetes-cuotas`, cifras del envío y una tarjeta con la pieza.
// - C3: un envío sin unidades de cuota tiene su línea propia.
// - C5: cada cifra declara su base (unidades del envío, fichas de 8 encuestas, entrevistas del estudio).

import { Link } from "react-router-dom";

import { apiMaterialTerritorialPapel, type AsignacionTerritorial, type UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Archive, Eye, FileText, Printer } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { fichasDeUnidad } from "./modeloMatrizDeCuota";
import { encuestadoresPorUnidad, nombreDeUnidad } from "./modeloCuotas";
import { MaquetaDeConteo } from "./MaquetaDeConteo";
import { MiniaturaA4 } from "./MiniaturaA4";
import "./revisionTerritorial.css";
import { AvisoDesactualizada } from "./UnidadesTerritoriales";
import "./paquetes.css";
import "./cuotasDeclaradas.css";

const plural = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

type Props = {
  campaignId: string;
  unidades: UnidadesTerritoriales;
  /** Zonas de la campaña, donde cada unidad tiene su hoja de conteo. */
  hrefZonas: string;
  /** Material › Hoja de conteo por zona, donde se elige qué dimensión va en columnas. */
  hrefHoja?: string;
  /** La asignación leída por la campaña: el encuestador de cada zona en su miniatura. */
  asignacion?: AsignacionTerritorial | null;
};

export function PaquetesDeCuotas({ campaignId, unidades, hrefZonas, hrefHoja, asignacion = null }: Props) {
  const conteo = useGeneracion({ titulo: "Hojas de conteo de todas las unidades", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "las" });
  const leeme = useGeneracion({ titulo: "LEEME de impresión", modulo: MODULO_MATERIAL, formato: "md", articulo: "el" });
  const generando = conteo.estado.fase === "en_curso" || leeme.estado.fase === "en_curso";
  const quien = asignacion && !unidades.fichas.length ? encuestadoresPorUnidad(asignacion) : null;
  const filas = unidades.unidades_cuota;
  const sedes = filas.filter((u) => u.tipo_unidad === "sede").length;
  const zonas = filas.length - sedes;
  const fichas = unidades.fichas;
  const tamano = fichas.length && fichas.every((f) => f.n === fichas[0].n) ? fichas[0].n : null;
  const porUnidad = new Map(filas.map((u) => [`${u.tipo_unidad}-${u.id_zona}`, fichasDeUnidad(u, fichas).length]));
  const cuentas = [...porUnidad.values()];
  const repartoParejo = cuentas.length > 1 && cuentas.every((n) => n === cuentas[0]) ? cuentas[0] : null;
  const mayor = Math.max(1, ...porUnidad.values());
  const unidadRotulo = sedes && zonas ? "Sedes y zonas" : sedes ? "Sedes" : "Zonas";
  return (
    <div className="rec-terr-seccion">
      {unidades.stale ? <AvisoDesactualizada enviadoAt={unidades.enviado_at} /> : null}
      <CifrasEnTarjeta
        cifras={[
          {
            id: "unidades",
            rotulo: unidadRotulo,
            valor: formatoConteo(filas.length),
            // Con fichas, la hoja de conteo es por ficha (Generar todas), no por unidad.
            nota: sedes && zonas
              ? `${plural(sedes, "sede", "sedes")} y ${plural(zonas, "zona", "zonas")}${fichas.length ? "" : ", una hoja de conteo cada una"}`
              : fichas.length ? "donde se reparten las fichas" : "una hoja de conteo cada una",
          },
          ...(fichas.length ? [{
            id: "fichas",
            rotulo: "Fichas",
            valor: formatoConteo(fichas.length),
            nota: tamano ? `de ${plural(tamano, "encuesta", "encuestas")} cada una` : "con su rango de encuestas",
          }] : []),
          { id: "entrevistas", rotulo: "Entrevistas", valor: formatoConteo(unidades.n_entrevistas), nota: "del estudio, por cuota" },
        ]}
        grupo="material-campo/territorial/paquetes-cuotas/cifras"
      />
      <div className="rec-terr-tarjetas" data-qa-geometry-group="material-campo/territorial/paquetes-cuotas" data-qa-geometry-contract="intrinsic">
        <Panel
          data-qa-geometry-member
          title={<><Archive size={16} aria-hidden /> Para campo</>}
        >
          <ul className="rec-terr-piezas-lista" data-qa-geometry-group="material-campo/territorial/paquetes-cuotas/piezas" data-qa-geometry-contract="intrinsic">
            <li className="rec-terr-pieza">
              <span className="rec-terr-pieza-icono" aria-hidden><Printer size={16} /></span>
              <span className="rec-terr-pieza-texto">
                <strong>Hojas de conteo</strong>
                <small>
                  {!filas.length
                    ? "El envío no trae unidades de cuota."
                    : fichas.length
                      // Lo que sale de verdad: una hoja por ficha, con su encuestador y su cuota, y al dorso el mapa.
                      ? `Una por ficha, a dos caras (la cuota de la ficha y el mapa de su zona), con su encuestador: ${plural(fichas.length, "ficha", "fichas")} de ${filas.map(nombreDeUnidad).join(", ")}`
                      : `Una por ${sedes && zonas ? "sede o zona" : sedes ? "sede" : "zona"}, con su cuota por celda: ${filas.map(nombreDeUnidad).join(", ")}`}
                </small>
              </span>
              <span className="rec-terr-pieza-formato">PDF</span>
              <PulsoButton
                variant="primary"
                size="sm"
                disabled={!filas.length || generando || unidades.stale}
                onClick={() => { void conteo.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "conteo", { alcance: "todas" })); }}
              >
                Generar todas
              </PulsoButton>
              <div className="rec-terr-pieza-extra">
                <ContenedorEntregable estado={conteo.estado} forma="bloque" onCerrar={conteo.cerrar} />
              </div>
            </li>
            {/* Etapa 10: el LEEME de impresión, el mismo que en UMP (`pieza = "leeme"`), con la hoja de conteo. */}
            <li className="rec-terr-pieza">
              <span className="rec-terr-pieza-icono" aria-hidden><FileText size={16} /></span>
              <span className="rec-terr-pieza-texto">
                <strong>LEEME de impresión</strong>
                <small>El orden, las páginas, cómo se imprime y la cantidad de cada pieza, para la imprenta</small>
              </span>
              <span className="rec-terr-pieza-formato">MD</span>
              <PulsoButton
                variant="secondary"
                size="sm"
                disabled={!filas.length || generando || unidades.stale}
                onClick={() => { void leeme.ejecutar(() => apiMaterialTerritorialPapel(campaignId, "leeme")); }}
              >
                Generar
              </PulsoButton>
              <div className="rec-terr-pieza-extra">
                <ContenedorEntregable estado={leeme.estado} forma="bloque" onCerrar={leeme.cerrar} />
              </div>
            </li>
          </ul>
          {/* Auditoría M21: barras solo cuando las unidades difieren; si todas llevan lo mismo, una línea. */}
          {fichas.length && repartoParejo !== null ? (
            <p className="rec-terr-nota">{plural(filas.length, "unidad", "unidades")}, {plural(repartoParejo, "ficha", "fichas")} cada una.</p>
          ) : null}
          {fichas.length && repartoParejo === null ? (
            <ul className="rec-terr-cuota-reparto" aria-label="Fichas por unidad">
              {filas.map((u) => {
                const n = porUnidad.get(`${u.tipo_unidad}-${u.id_zona}`) ?? 0;
                return (
                  <li key={`${u.tipo_unidad}-${u.id_zona}`}>
                    <span>{nombreDeUnidad(u)}</span>
                    <b>{plural(n, "ficha", "fichas")}</b>
                    <i aria-hidden><i style={{ transform: `scaleX(${n / mayor})` }} /></i>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p className="rec-terr-nota">
            La hoja de una sola unidad, con su cuota y sus fichas, sale en <Link to={hrefZonas}>Zonas y cuotas</Link>.
          </p>
        </Panel>
      </div>
      {/* Etapa 10 (prototipo `territorialc.revision.hojas`): una miniatura por zona, con la primera dimensión en columnas
          como sale el PDF de todas. */}
      {filas.length ? (
        <Panel
          className="rec-terr-hojas-conteo"
          data-qa-geometry-member
          title={<><Eye size={16} aria-hidden /> Hojas de conteo</>}
          hint={hrefHoja ? <>La dimensión que va en columnas se elige en <Link to={hrefHoja}>Hoja de conteo por zona</Link>.</> : undefined}
        >
          <ul
            className="rec-terr-miniaturas"
            aria-label="Hojas de conteo por zona"
            data-qa-geometry-group="material-campo/territorial/revision/hojas-conteo/miniaturas"
            data-qa-geometry-contract="equal"
            data-qa-geometry-capacity="owned"
          >
            {filas.map((u) => (
              <li key={`${u.tipo_unidad}-${u.id_zona}`} className="rec-terr-miniatura-tarjeta">
                <MiniaturaA4 lienzo={720}>
                  <MaquetaDeConteo unidad={u} encuestador={quien ? quien.get(u.id_zona)?.join(", ") ?? null : undefined} />
                </MiniaturaA4>
                <span className="rec-terr-miniatura-pie"><strong>{u.id_zona}</strong> {nombreDeUnidad(u)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
