// Territorial › Catálogo en una muestra por cuotas (ADR 0125 §2). La ficha por UMP, la hoja de zona, la hoja de
// ruteo y la de consolidados se arman con manzanas sorteadas; un envío por cuotas no las trae y reenviarlo no
// cambia eso. En vez de un "no trae UMP, vuelve a enviarla", la pestaña dice por qué la pieza no aplica y lleva,
// con tarjetas-botón, a lo que campo sí imprime en cuotas.
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/catalogo-cuotas`.
// - C3: la superficie es su propio vacío, con causa y salida.

import { Link } from "react-router-dom";

import type { UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Archive, FileText, Hash, Printer } from "../../../vendor/lucide-react";
import { nombreDeUnidad } from "./modeloCuotas";
import "./catalogoEnCuotas.css";

const plural = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

/** La pieza de la pestaña, en sustantivo, para la frase de causa. */
const PIEZA: Record<"fichas" | "zonas" | "ruteo" | "consolidados", string> = {
  fichas: "La ficha por UMP",
  zonas: "La hoja de zona",
  ruteo: "La hoja de ruteo",
  consolidados: "La hoja de consolidados",
};

type Props = {
  pestana: keyof typeof PIEZA;
  unidades: UnidadesTerritoriales;
  hrefZonas: string;
  hrefPaquetes: string;
  hrefCodigos: string;
};

export function CatalogoEnCuotas({ pestana, unidades, hrefZonas, hrefPaquetes, hrefCodigos }: Props) {
  const filas = unidades.unidades_cuota;
  const nombres = filas.map(nombreDeUnidad).join(", ");
  const piezas = [
    {
      href: hrefZonas,
      icono: <Printer size={16} aria-hidden />,
      titulo: "Hoja de conteo",
      detalle: filas.length ? `Una por unidad con su cuota por celda: ${nombres}` : "Una por sede o zona, con su cuota por celda",
      donde: "En Zonas, una por una",
    },
    {
      href: hrefPaquetes,
      icono: <Archive size={16} aria-hidden />,
      titulo: "Hojas de conteo de todas",
      detalle: unidades.fichas.length
        ? `${plural(filas.length, "hoja", "hojas")} para ${plural(unidades.fichas.length, "ficha", "fichas")}`
        : `${plural(filas.length, "hoja", "hojas")} en un solo PDF`,
      donde: "En Paquetes, de una vez",
    },
    {
      href: hrefCodigos,
      icono: <Hash size={16} aria-hidden />,
      titulo: "Códigos de resultado",
      detalle: "Los del estudio, para anotar cada visita",
      donde: "En esta sección, Códigos",
    },
  ];
  return (
    <section className="rec-terr-cuotas-catalogo" data-qa-geometry-group="material-campo/territorial/catalogo-cuotas" data-qa-geometry-contract="intrinsic">
      <header>
        <span className="rec-terr-cuotas-catalogo-icono" aria-hidden><FileText size={18} /></span>
        <span>
          <h2>{PIEZA[pestana]} no aplica en una muestra por cuotas</h2>
          <p>
            Se arma con manzanas sorteadas y el envío de esta campaña trae {formatoConteo(filas.length)}{" "}
            {filas.length === 1 ? "unidad" : "unidades"} de cuota y {formatoConteo(unidades.n_entrevistas)} entrevistas, sin manzanas.
          </p>
        </span>
      </header>
      <h3>Lo que campo imprime en cuotas</h3>
      <ul>
        {piezas.map((p) => (
          <li key={p.titulo}>
            <Link className="rec-terr-cuotas-pieza" to={p.href}>
              <span className="rec-terr-cuotas-pieza-icono">{p.icono}</span>
              <span className="rec-terr-cuotas-pieza-texto">
                <b>{p.titulo}</b>
                <small>{p.detalle}</small>
              </span>
              <span className="rec-terr-cuotas-pieza-donde">{p.donde}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
