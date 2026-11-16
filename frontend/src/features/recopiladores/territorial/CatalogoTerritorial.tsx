// Territorial › Catálogo (ADR 0118 §1): las dos piezas que se imprimen, con los
// mismos motores de Hojas de ruta (layout legacy de E2).
//
// - Ficha por UMP: qué dice cada cara y una prueba sobre una UMP elegida o
//   sobre una manzana al azar (`ficha-ump`, `random-pdf`).
// - Hoja de zona: qué trae y cuántas salen; no tiene vista previa propia en el
//   backend, se genera dentro del ZIP de Paquetes.
//
// Contrato de Superficie: cada pieza es una tarjeta con título y su propio
// vacío (C1/C3); el scroll es del panel de la sección (C4).

import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { HojasRutaState } from "../../../api/hojasRuta";
import type { UnidadesTerritoriales, UnidadTerritorial } from "../../../api/materialTerritorial";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { formatoConteo } from "../../../lib/formatoNumero";
import { conNivel } from "../../../lib/navegacion/direccion";
import { ChevronLeft, ChevronRight, FileText, MapPinned } from "../../../vendor/lucide-react";
import { FichaPorUmp } from "./FichaPorUmp";
import { MaquetaDeZona } from "./MaquetaDeHoja";
import "./ficha.css";
import { CodigosDeResultado, HojaDePapel } from "./HojasDeCampo";
import { CatalogoEnCuotas } from "./CatalogoEnCuotas";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { AvisoDesactualizada, VacioSinFuente } from "./UnidadesTerritoriales";



const PESTANAS_DE_CATALOGO = ["fichas", "zonas", "ruteo", "consolidados", "codigos"] as const;
export type PestanaDeCatalogo = (typeof PESTANAS_DE_CATALOGO)[number];

export function esPestanaDeCatalogo(valor: string): valor is PestanaDeCatalogo {
  return (PESTANAS_DE_CATALOGO as readonly string[]).includes(valor);
}

type Props = {
  pestana: PestanaDeCatalogo;
  campaignId: string;
  unidades: UnidadesTerritoriales | null;
  hojas: HojasRutaState | null;
};

function HojaDeZona({ unidades }: { unidades: UnidadesTerritoriales }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Las zonas en el orden en que llegan, con sus UMP: la maqueta dibuja la elegida.
  const zonas = useMemo(() => {
    const porZona = new Map<string, { clave: string; zona: string; distrito: string; units: UnidadTerritorial[] }>();
    for (const u of unidades.units) {
      const clave = `${u.ubigeo}|${u.zona}`;
      const z = porZona.get(clave) ?? { clave, zona: u.zona, distrito: u.distrito, units: [] };
      z.units.push(u);
      porZona.set(clave, z);
    }
    return [...porZona.values()];
  }, [unidades]);
  const [elegida, setElegida] = useState(zonas[0]?.clave ?? "");
  const zona = zonas.find((z) => z.clave === elegida) ?? zonas[0] ?? null;
  const indice = zona ? zonas.indexOf(zona) : -1;
  const ir = (paso: number) => { const destino = zonas[indice + paso]; if (destino) setElegida(destino.clave); };
  // Cuántas hojas traen 1, 2 o más rutas titulares: lo que cambia el armado del paquete.
  const reparto = useMemo(() => {
    const cuenta = new Map<number, number>();
    for (const z of zonas) {
      const rutas = z.units.filter((u) => u.role === "titular").length;
      cuenta.set(rutas, (cuenta.get(rutas) ?? 0) + 1);
    }
    return [...cuenta.entries()].sort((a, b) => a[0] - b[0]);
  }, [zonas]);
  const mayorReparto = Math.max(1, ...reparto.map(([, n]) => n));
  const aPaquetes = `${location.pathname}${conNivel(conNivel(location.search, "seccion", "paquetes"), "pestana", "armado")}`;
  // Pasada de diseño (2 nov 2026): el esquema de Fichas, con la hoja de la zona elegida en maqueta.
  return (
    <div className="rec-terr-ficha" data-qa-geometry-member>
      <figure className="rec-terr-ficha-escenario" data-qa-geometry-capacity="owned">
        <div key={zona?.clave ?? "vacia"} className="rec-terr-ficha-lamina">
          {zona ? <MaquetaDeZona unidades={zona.units} zona={zona.zona} /> : null}
        </div>
        <figcaption>{zona ? `${nombreDistrito(zona.distrito)}, zona ${zona.zona || "sin código"}, estructura de la hoja` : ""}</figcaption>
      </figure>
      <aside className="rec-terr-ficha-panel" aria-labelledby="rec-terr-hoja-zona">
        <div>
          <h2 id="rec-terr-hoja-zona"><MapPinned size={18} aria-hidden /> Hoja de zona</h2>
          <p className="rec-terr-nota">
            Una página apaisada por zona con todas sus rutas sobre el mismo mapa: titulares numeradas, reemplazos con
            borde discontinuo e insignia "R", y al lado la tabla de rutas.
          </p>
        </div>
        <dl className="rec-terr-cifras">
          <div><dt>Hojas de zona</dt><dd>{formatoConteo(zonas.length)}</dd></div>
          <div><dt>UMP en ellas</dt><dd>{formatoConteo(unidades.units.length)}</dd></div>
        </dl>
        <div className="rec-terr-campo">
          <span aria-hidden>Zona</span>
          <PulsoSelect
            size="sm"
            ariaLabel="Zona de la maqueta"
            value={elegida || undefined}
            onValueChange={setElegida}
            options={zonas.map((z) => ({ value: z.clave, label: `${nombreDistrito(z.distrito)}, zona ${z.zona || "sin código"}` }))}
          />
          <span className="rec-terr-ficha-paso" role="group" aria-label="Pasar de zona">
            <button type="button" onClick={() => ir(-1)} disabled={indice <= 0} aria-label="Zona anterior"><ChevronLeft size={15} aria-hidden /></button>
            <span>{indice >= 0 ? `${formatoConteo(indice + 1)} de ${formatoConteo(zonas.length)}` : ""}</span>
            <button type="button" onClick={() => ir(1)} disabled={indice < 0 || indice >= zonas.length - 1} aria-label="Zona siguiente"><ChevronRight size={15} aria-hidden /></button>
          </span>
        </div>
        {reparto.length ? (
          <section className="rec-terr-hojas-reparto" aria-label="Hojas por número de rutas titulares">
            <h3>Rutas titulares por hoja</h3>
            <ul>
              {reparto.map(([rutas, hojasN]) => (
                <li key={rutas}>
                  <span>{rutas === 0 ? "Sólo reemplazos" : `${formatoConteo(rutas)} ${rutas === 1 ? "ruta" : "rutas"}`}</span>
                  <i aria-hidden><i style={{ transform: `scaleX(${hojasN / mayorReparto})` }} /></i>
                  <b>{formatoConteo(hojasN)} {hojasN === 1 ? "hoja" : "hojas"}</b>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <p className="rec-terr-nota">No tiene vista previa suelta: sale dentro del ZIP del paquete.</p>
        <div className="rec-terr-ficha-acciones">
          <PulsoButton variant="secondary" onClick={() => navigate(aPaquetes)}>Ir a Paquetes</PulsoButton>
        </div>
      </aside>
    </div>
  );
}

export function CatalogoTerritorial({ pestana, campaignId, unidades, hojas }: Props) {
  const location = useLocation();
  const a = (seccion: string, pestanaDestino: string) => `${location.pathname}${conNivel(conNivel(location.search, "seccion", seccion), "pestana", pestanaDestino)}`;
  if (!unidades) {
    return (
      <div className="rec-terr-seccion" data-qa-geometry-capacity="owned">
        <VacioSinFuente mensaje={null} />
      </div>
    );
  }
  return (
    <div className="rec-terr-seccion">
      {unidades.stale ? <AvisoDesactualizada enviadoAt={unidades.enviado_at} /> : null}
      <div className="rec-terr-tarjetas" data-qa-geometry-group={`material-campo/territorial/catalogo-${pestana}`} data-qa-geometry-contract="intrinsic">
        {unidades.kind === "cuotas" && pestana !== "codigos" ? (
          <CatalogoEnCuotas
            pestana={pestana}
            unidades={unidades}
            hrefZonas={a("unidades", "lista")}
            hrefPaquetes={a("paquetes", "armado")}
            hrefCodigos={a("catalogo", "codigos")}
          />
        ) : null}
        {pestana === "zonas" && unidades.kind !== "cuotas" ? <HojaDeZona unidades={unidades} /> : null}
        {pestana === "codigos" ? <CodigosDeResultado campaignId={campaignId} /> : null}
        {(pestana === "fichas" || pestana === "ruteo" || pestana === "consolidados") && unidades.kind !== "cuotas" && !unidades.units.length ? (
          <EstadoVacio icono={<FileText size={18} />} titulo="La muestra enviada no trae UMP" descripcion="Vuelve a enviarla desde Hojas de ruta." />
        ) : null}
        {pestana === "fichas" && unidades.kind !== "cuotas" && unidades.units.length ? <FichaPorUmp unidades={unidades} hojas={hojas} /> : null}
        {(pestana === "ruteo" || pestana === "consolidados") && unidades.kind !== "cuotas" && unidades.units.length ? (
          <HojaDePapel key={pestana} pieza={pestana} campaignId={campaignId} unidades={unidades} />
        ) : null}
      </div>
    </div>
  );
}
