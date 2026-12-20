/**
 * Datos > Territorio, zonas: las áreas del territorio agrupadas en zonas que el mapa pinta por color (`modelo/zonas.ts`,
 * `api/R/dashboard_tablero_zonas.R`). Se declaran las preguntas que dicen el área de cada caso (una o varias, cuando el
 * cuestionario parte la pregunta con un salto), el código de área de cada opción y a qué zona va cada área.
 *
 * Todo se guarda por código de área (ubigeo): los nombres solo sirven para proponer. Lo que una lista pegada no
 * encuentra se dice.
 */

import { useState, type CSSProperties } from "react";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoTextarea } from "../../../../components/PulsoTextarea";
import { Layers, Plus, Trash2, Wand2, X } from "../../../../vendor/lucide-react";
import { SeccionDeHoja } from "../editor/controles/Hoja";
import { opcionesDePreguntas } from "../editor/controles/modeloSelector";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";
import { capasDe, conCapa } from "../modelo/bases";
import type { CodigoSugerido } from "../modelo/geo";
import { plural } from "../modelo/formato";
import type { FuenteDelTablero, RotulosDeBase, Tablero, Territorio, VariableDeFuente } from "../modelo/tipos";
import {
  areasPorAsignar,
  asignarArea,
  colorDeZona,
  conCodigosDeArea,
  conNombreDeZona,
  conPregunta,
  conZonaNueva,
  sinZona,
  zonasDesdeTexto,
  zonasVacias,
  ZONAS_MAXIMAS,
  type ZonasDelTerritorio,
} from "../modelo/zonas";
import { editarDocumento } from "./editarDocumento";

const SIN_ZONA = "__ninguna__";

/** Aplica un cambio a las zonas del territorio de una base; sin preguntas ni zonas, el territorio deja de declararlas. */
function editarZonas(base: string, cambiar: (z: ZonasDelTerritorio) => ZonasDelTerritorio | null): void {
  editarDocumento((d: Tablero) => {
    const terr = capasDe(d, base).territorio;
    if (!terr) return d;
    const z = cambiar(terr.zonas ?? zonasVacias("distrito"));
    if (!z) return d;
    const { zonas: _antes, ...resto } = terr;
    const vacia = !z.preguntas.length && !z.grupos.length;
    return conCapa(d, base, "territorio", vacia ? resto : { ...resto, zonas: z });
  });
}

/** Aviso de una lista pegada que no entró entera: las áreas sin encontrar y las líneas sin leer. */
export function avisoDeLoPegado(sinArea: readonly string[], lineasMalas: readonly string[]): string | null {
  const partes = [
    sinArea.length ? `${sinArea.length} ${plural(sinArea.length, "área")} sin encontrar o repetidas: ${sinArea.join(", ")}` : null,
    lineasMalas.length ? `${lineasMalas.length} ${plural(lineasMalas.length, "línea")} sin leer: ${lineasMalas.join("; ")}` : null,
  ].filter(Boolean);
  return partes.length ? `${partes.join(". ")}.` : null;
}

type Props = {
  base: string;
  territorio: Territorio;
  fuente: FuenteDelTablero;
  /** Preguntas de una sola opción que pueden nombrar áreas. */
  candidatas: readonly VariableDeFuente[];
  rotulos: RotulosDeBase;
  /** Códigos de área que el motor propone por nombre para las opciones de las preguntas que no tienen uno. */
  sugeridas: readonly (CodigoSugerido & { variable: string })[];
};

export function SeccionZonas({ base, territorio, fuente, candidatas, rotulos, sugeridas }: Props) {
  const z = territorio.zonas ?? zonasVacias("distrito");
  const [pegado, setPegado] = useState("");
  const [pegando, setPegando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const variableDe = (v: string) => fuente.variables.find((x) => x.variable === v) ?? null;
  const rotulo = (variable: string, codigo: string) => variableDe(variable)?.opciones.find((o) => o.codigo === codigo)?.etiqueta || codigo;
  const nombreDePregunta = (v: string) => rotulos[v] || variableDe(v)?.etiqueta || v;
  const areas = areasPorAsignar(z, rotulo);
  const conZona = areas.filter((a) => a.zona !== null).length;
  // Opciones de las preguntas que todavía no tienen código de área, y las que el motor propone por su nombre.
  const sinCodigo = z.preguntas.reduce((n, p) => n + Math.max(0, (variableDe(p.variable)?.opciones.length ?? 0) - p.ambitos.length), 0);
  const porUsar = sugeridas.filter((s) => z.preguntas.some((p) => p.variable === s.variable && !p.ambitos.some((a) => a.codigo === s.codigo)));
  const libres = candidatas.filter((v) => !z.preguntas.some((p) => p.variable === v.variable));
  const opcionesDeZona = [{ value: SIN_ZONA, label: "Sin zona" }, ...z.grupos.map((g) => ({ value: g.id, label: g.etiqueta || g.id }))];

  const aplicarPegado = () => {
    const r = zonasDesdeTexto(z, pegado, rotulo);
    if (!r.zonas.grupos.length) {
      setAviso("Ninguna línea trae una zona: cada una va como Nombre | área, área.");
      return;
    }
    editarZonas(base, () => r.zonas);
    setAviso(avisoDeLoPegado(r.sinArea, r.lineasMalas));
    setPegando(false);
    setPegado("");
  };

  return (
    <SeccionDeHoja titulo="Zonas" icono={Layers} cuenta={areas.length ? `${conZona} de ${areas.length} áreas con zona` : undefined} className="tablero-tzonas">
      <div className="tablero-tzonas-preguntas" data-qa-geometry-group="tablero/datos/zonas-preguntas" data-qa-geometry-contract="intrinsic">
        {z.preguntas.map((p) => (
          <span key={p.variable} className="tablero-tzonas-pregunta">
            <span title={variableDe(p.variable)?.etiqueta}>{nombreDePregunta(p.variable)}</span>
            <PulsoButton variant="ghost" size="sm" aria-label={`Quitar ${nombreDePregunta(p.variable)} de las zonas`} onClick={() => editarZonas(base, (x) => conPregunta(x, p.variable, false))}>
              <X size={14} aria-hidden="true" />
            </PulsoButton>
          </span>
        ))}
        <SelectorDePregunta
          ariaLabel="Pregunta de las zonas"
          valor={undefined}
          placeholder={z.preguntas.length ? "Agregar otra pregunta" : "Elegir la pregunta que nombra el área"}
          opciones={opcionesDePreguntas(libres, rotulos)}
          alElegir={(v) => editarZonas(base, (x) => conPregunta(x, v, true))}
        />
      </div>
      {!z.preguntas.length ? <p className="tablero-hoja-vacio">Sin zonas: el mapa por zonas necesita la pregunta que nombra el área de cada caso y las zonas que las agrupan.</p> : null}

      {sinCodigo > 0 ? (
        <Alert kind={areas.length ? "info" : "warn"}>
          <span className="tablero-territorio-faltan">
            <strong>{`${sinCodigo} ${plural(sinCodigo, "opción", "opciones")} sin código de área.`}</strong>
            {porUsar.length ? (
              <PulsoButton variant="secondary" size="sm" onClick={() => editarZonas(base, (x) => conCodigosDeArea(x, porUsar))}>
                <Wand2 size={14} aria-hidden="true" />
                {`Usar los códigos sugeridos (${porUsar.length})`}
              </PulsoButton>
            ) : null}
          </span>
        </Alert>
      ) : null}

      {z.preguntas.length ? (
        <>
          <ul className="tablero-tzonas-lista" data-qa-geometry-group="tablero/datos/zonas" data-qa-geometry-contract="equal">
            {z.grupos.map((g, i) => (
              <li key={g.id} className="tablero-tzonas-zona">
                <i className="tablero-tzonas-muestra" style={{ "--tb-zona-color": colorDeZona(i) } as CSSProperties} aria-hidden="true" />
                <PulsoInput size="sm" aria-label={`Nombre de la zona ${i + 1}`} value={g.etiqueta} onChange={(e) => editarZonas(base, (x) => conNombreDeZona(x, g.id, e.target.value))} />
                <span className="tablero-territorio-estado">{`${g.areas.length} ${plural(g.areas.length, "área")}`}</span>
                <PulsoButton variant="ghost" size="sm" aria-label={`Quitar la zona ${g.etiqueta || i + 1}`} onClick={() => editarZonas(base, (x) => sinZona(x, g.id))}>
                  <Trash2 size={14} aria-hidden="true" />
                </PulsoButton>
              </li>
            ))}
          </ul>
          <div className="tablero-tzonas-acciones">
            <PulsoButton variant="secondary" size="sm" disabled={z.grupos.length >= ZONAS_MAXIMAS} onClick={() => editarZonas(base, conZonaNueva)}>
              <Plus size={14} aria-hidden="true" />
              Agregar zona
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" disabled={!areas.length} aria-expanded={pegando} onClick={() => setPegando((p) => !p)}>
              Pegar zonas como texto
            </PulsoButton>
            {z.grupos.length >= ZONAS_MAXIMAS ? <span className="tablero-territorio-estado">{`Hasta ${ZONAS_MAXIMAS} zonas`}</span> : null}
          </div>
          {pegando ? (
            <div className="tablero-tzonas-pegar">
              <PulsoTextarea
                aria-label="Zonas, una por línea"
                lineas={5}
                placeholder={"Zona norte | Comas, Los Olivos\nZona sur | Chorrillos, Lurín"}
                value={pegado}
                onChange={(e) => setPegado(e.target.value)}
              />
              <p className="tablero-datos-nota">Una zona por línea: su nombre, una barra vertical y sus áreas separadas por comas. Reemplaza las zonas declaradas.</p>
              <PulsoButton variant="primary" size="sm" disabled={!pegado.trim()} onClick={aplicarPegado}>
                Reemplazar zonas
              </PulsoButton>
            </div>
          ) : null}
          {aviso ? <Alert kind="warn">{aviso}</Alert> : null}
        </>
      ) : null}

      {areas.length && z.grupos.length ? (
        <ul className="tablero-territorio-areas tablero-tzonas-areas" data-qa-geometry-group="tablero/datos/zonas-areas" data-qa-geometry-contract="equal">
          {areas.map((a) => (
            <li key={a.ubigeo} className="tablero-territorio-area">
              <span className="tablero-territorio-opcion">{a.nombre}</span>
              <span className="tablero-territorio-estado">{a.ubigeo}</span>
              <PulsoSelect
                size="sm"
                ariaLabel={`Zona de ${a.nombre}`}
                value={a.zona ?? SIN_ZONA}
                options={opcionesDeZona}
                onValueChange={(v) => editarZonas(base, (x) => asignarArea(x, a.ubigeo, v === SIN_ZONA ? null : v))}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </SeccionDeHoja>
  );
}
