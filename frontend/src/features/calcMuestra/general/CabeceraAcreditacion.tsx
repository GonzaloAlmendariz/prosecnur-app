/**
 * Cabecera de Barridos por grupo (4.1), como en la maqueta: una franja de tres tarjetas con ícono (población,
 * encuestas y actores con selección), con la geometría y los tokens de la banda de Muestra general, y la barra
 * "Siguiente" aparte. Marco no la monta: tiene su propia cabecera con el actor y sus pasos.
 */
import { CheckSquare, Shuffle, Users, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import type { CalcMuestraComponente } from "../../../api/calcMuestra";
import type { CalcMuestraGeneralCorrida, CalcMuestraGeneralMarco } from "../../../api/calcMuestraGeneral";
import { Panel } from "../../../components/Panel";
import type { CifraDePestana } from "../../../components/procesamiento/CifrasDePestana";
import { fmtInt, safeNumber } from "../sharedCore";
import { conteoSorteosAcreditacion, type EstadoMesa } from "./bandaDisenoModelo";
import { EncabezadoSeccion } from "./EncabezadoSeccion";
import { searchConSeccionYPestana, tieneCabeceraVisible } from "./modeloPestanas";
import "./mesaFranja.css";

/** El dado de la maqueta no está en el juego de íconos de la app: la selección aleatoria usa Shuffle, como su pestaña. */
const ICONO: Readonly<Record<string, LucideIcon>> = { poblacion: Users, encuestas: CheckSquare, seleccion: Shuffle };

const cifra = new Intl.NumberFormat("en-US");

/** Las tres cifras del estudio: población, encuestas y actores con su selección (u orden de contacto). */
export function cifrasCabeceraAcreditacion(args: {
  componentes: readonly CalcMuestraComponente[];
  corridas: Readonly<Record<string, CalcMuestraGeneralCorrida>>;
  marcos?: Readonly<Record<string, CalcMuestraGeneralMarco>>;
  hrefSeleccion: string;
}): CifraDePestana[] {
  const conN = args.componentes.filter((c) => safeNumber(c.marco?.marco_validado, 0) > 0);
  const calculados = conN.filter((c) => safeNumber(c.resultado?.n_objetivo, 0) > 0);
  const sorteos = conteoSorteosAcreditacion(args);
  const cifras: CifraDePestana[] = [
    {
      clave: "poblacion",
      valor: conN.length ? cifra.format(conN.reduce((s, c) => s + safeNumber(c.marco?.marco_validado, 0), 0)) : "Sin N",
      rotulo: "población",
      titulo: `Suma de los marcos de ${fmtInt(conN.length)} ${conN.length === 1 ? "actor" : "actores"}.`,
      rango: 1,
    },
    {
      clave: "encuestas",
      valor: calculados.length ? cifra.format(calculados.reduce((s, c) => s + safeNumber(c.resultado?.n_objetivo, 0), 0)) : "Sin calcular",
      rotulo: "encuestas",
      titulo: "Suma de las metas de los actores calculados.",
      rango: 1,
    },
  ];
  // La tercera tarjeta está siempre: el marco de la franja no depende de los datos (C2).
  cifras.push(sorteos.sorteables > 0
    ? {
        clave: "seleccion",
        valor: cifra.format(sorteos.vigentes),
        base: cifra.format(sorteos.sorteables),
        rotulo: "actores con selección",
        tono: sorteos.vigentes < sorteos.sorteables ? "alerta" : "ok",
        enlace: args.hrefSeleccion,
        rango: 2,
      }
    : {
        clave: "seleccion",
        valor: "—",
        rotulo: "actores con selección",
        titulo: conN.length ? "Ningún actor con N tiene una técnica que seleccione." : "Ningún actor tiene N todavía.",
        rango: 2,
      });
  return cifras;
}

export function CabeceraAcreditacion({ seccion, pestana, estado, componentes, corridas, marcos }: {
  seccion: string;
  pestana: string | null;
  estado: EstadoMesa;
  componentes: readonly CalcMuestraComponente[];
  corridas: Readonly<Record<string, CalcMuestraGeneralCorrida>>;
  marcos?: Readonly<Record<string, CalcMuestraGeneralMarco>>;
}) {
  const location = useLocation();
  const hrefSeleccion = `${location.pathname}${searchConSeccionYPestana(location.search, "seleccion", "seleccion-sorteo")}`;
  const cifras = cifrasCabeceraAcreditacion({ componentes, corridas, marcos, hrefSeleccion });
  return (
    <>
      <Panel noPadding className="cmg-franja-marco">
      <ul
        className="cmg-franja-cifras"
        data-cuantas={cifras.length}
        data-orden="valor"
        aria-label="Cifras del estudio"
        data-qa-geometry-group="calc-muestra/acreditacion-cifras"
        data-qa-geometry-contract="equal"
      >
        {cifras.map((c) => {
          const Icono = ICONO[c.clave] ?? Users;
          const valor = (
            <strong>
              {c.valor}
              {c.base ? <span className="cmg-franja-base">/{c.base}</span> : null}
            </strong>
          );
          return (
            <li key={c.clave} className="cmg-franja-cifra" data-clave={c.clave} title={c.titulo} data-qa-geometry-member>
              <span className="cmg-franja-icono" aria-hidden="true"><Icono size={15} /></span>
              <span className="cmg-franja-copia">
                {c.enlace ? <Link to={c.enlace} className="cmg-franja-enlace">{valor}</Link> : valor}
                <small>{c.rotulo}</small>
              </span>
            </li>
          );
        })}
      </ul>
      </Panel>
      <EncabezadoSeccion
        modo="acreditacion"
        seccion={seccion}
        pestana={pestana}
        estado={estado}
        sinTituloOculto={tieneCabeceraVisible(seccion)}
      />
    </>
  );
}
