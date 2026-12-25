// Los casos que Monitoreo eligió para un corte: los sospechosos agrupados por operador, que se dejan dentro o fuera
// de la base juntos o caso por caso, y aparte los marcados y los de la selección aleatoria, que no se tocan aquí.
//
// Contrato de Superficie: vive dentro de la columna de casos del corte (DetalleDelCorte); las tablas son del kit.

import { useId, useMemo, useState } from "react";

import { apiTelefonicaSupervisionElegir, type CasoDeSupervision, type CasosDelCorte } from "../../../api/materialTelefonicaSupervision";
import { mensajeDeError } from "../../../components/errorPresentation";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, PULSO_TABLE_ALTO_FILA, type PulsoTableColumna } from "../../../components/PulsoTable";
import { fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ChevronDown, ChevronRight } from "../../../vendor/lucide-react";
import { agruparSospechosos, type GrupoDeSospechosos } from "./modeloCortes";

const CASO: PulsoTableColumna<CasoDeSupervision> = { id: "caso", encabezado: "Caso", ancho: 150, celda: (c) => <b>{c.llave}</b>, valor: (c) => c.llave };
const FECHA: PulsoTableColumna<CasoDeSupervision> = { id: "fecha", encabezado: "Encuesta", ancho: 130, celda: (c) => fechaDia(c.fecha) || "Sin fecha", valor: (c) => c.fecha };
const MOTIVO: PulsoTableColumna<CasoDeSupervision> = { id: "motivo", encabezado: "Motivo", ancho: 220, celda: (c) => c.detalle || "Sin motivo publicado", valor: (c) => c.detalle };
const COLUMNAS_POR_OPERADOR: readonly PulsoTableColumna<CasoDeSupervision>[] = [
  CASO,
  { id: "operador", encabezado: "Operador", ancho: 220, celda: (c) => c.responsable || "Sin operador", valor: (c) => c.responsable },
  FECHA,
];

function nCasos(n: number): string {
  return `${formatoConteo(n)} ${n === 1 ? "caso" : "casos"}`;
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function altoDe(filas: number, maximo: number): number {
  return Math.min(maximo, (filas + 1) * PULSO_TABLE_ALTO_FILA.compacta + 12);
}

type Props = {
  campaignId: string;
  corteId: string;
  nombre: string;
  casos: readonly CasoDeSupervision[];
  /** La base ya está en Sheets: lo elegido no llegaría al supervisor. */
  baseEnSheets: boolean;
  /** Ya se descargó un Excel de este corte. */
  conExcel: boolean;
  onCambio: (casos: CasosDelCorte) => void;
};

export function CasosDelCortePorMotivo({ campaignId, corteId, nombre, casos, baseEnSheets, conExcel, onCambio }: Props) {
  const grupos = useMemo(() => agruparSospechosos(casos), [casos]);
  const marcados = useMemo(() => casos.filter((c) => c.motivo === "marcado"), [casos]);
  const resto = useMemo(() => casos.filter((c) => c.motivo !== "marcado" && c.motivo !== "sospecha"), [casos]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [cambio, setCambio] = useState(false);

  const elegir = (llaves: readonly string[], supervisar: boolean) => {
    if (!llaves.length || ocupado) return;
    setOcupado(true);
    setError("");
    apiTelefonicaSupervisionElegir(campaignId, corteId, llaves, supervisar)
      .then((r) => { onCambio(r); setCambio(true); })
      .catch((e: unknown) => setError(mensajeDeError(e, "No se pudo guardar la selección.")))
      .finally(() => setOcupado(false));
  };

  if (!casos.length) return <p className="rec-terr-nota">Monitoreo no publicó los casos de este corte.</p>;

  return (
    <div className="rec-sup-grupos">
      {grupos.length ? (
        <section className="rec-sup-seccion" aria-label="Sospechosos por operador">
          <h4>Sospechosos por operador</h4>
          {grupos.map((g, i) => (
            <GrupoDeOperador key={g.operador} grupo={g} abiertoAlEntrar={i === 0} fijo={baseEnSheets} ocupado={ocupado} onElegir={elegir} />
          ))}
          {baseEnSheets ? <p className="rec-terr-nota">La base ya está en Sheets y sus casos no cambian.</p> : null}
          {cambio && conExcel && !baseEnSheets ? <p className="rec-terr-nota" role="status">El Excel ya descargado no tiene este cambio. Hay que generarlo otra vez.</p> : null}
          {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
        </section>
      ) : null}
      {marcados.length ? <GrupoFijo titulo="Marcados en Monitoreo" casos={marcados} nombre={nombre} /> : null}
      {resto.length ? <GrupoFijo titulo="Selección aleatoria" casos={resto} nombre={nombre} abiertoAlEntrar={!grupos.length && !marcados.length} /> : null}
    </div>
  );
}

function GrupoDeOperador({ grupo, abiertoAlEntrar, fijo, ocupado, onElegir }: {
  grupo: GrupoDeSospechosos;
  abiertoAlEntrar: boolean;
  fijo: boolean;
  ocupado: boolean;
  onElegir: (llaves: readonly string[], supervisar: boolean) => void;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(abiertoAlEntrar);
  const total = grupo.casos.length;
  const fuera = grupo.casos.filter((c) => !c.supervisar).map((c) => c.llave);
  const dentro = grupo.casos.filter((c) => c.supervisar).map((c) => c.llave);
  const unSoloMotivo = grupo.motivos.length <= 1;
  const columnas = useMemo<readonly PulsoTableColumna<CasoDeSupervision>[]>(() => [
    {
      id: "supervisar",
      encabezado: "Supervisar",
      ancho: 104,
      celda: (c) => (
        <input
          type="checkbox"
          className="rec-sup-casilla"
          aria-label={`Supervisar ${c.llave}`}
          checked={c.supervisar}
          disabled={fijo || ocupado}
          onChange={() => onElegir([c.llave], !c.supervisar)}
        />
      ),
    },
    CASO,
    FECHA,
    ...(unSoloMotivo ? [] : [MOTIVO]),
  ], [fijo, ocupado, onElegir, unSoloMotivo]);

  return (
    <div className="rec-sup-grupo">
      <button type="button" className="rec-sup-grupo-cabeza" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((v) => !v)}>
        {abierto ? <ChevronDown size={15} aria-hidden /> : <ChevronRight size={15} aria-hidden />}
        <b>{grupo.operador}</b>
        <span className="rec-sup-grupo-n">{grupo.elegidos === total ? nCasos(total) : `${formatoConteo(grupo.elegidos)} de ${nCasos(total)}`}</span>
        {grupo.motivos.length ? <span className="rec-sup-grupo-motivo">{conMayuscula(grupo.motivos.join(", "))}</span> : null}
      </button>
      {abierto ? (
        <div id={id} className="rec-sup-grupo-cuerpo">
          {fijo ? null : (
            <div className="rec-sup-grupo-acciones" role="group" aria-label={`Casos de ${grupo.operador}`}>
              <PulsoButton variant="secondary" size="sm" disabled={ocupado || !fuera.length} onClick={() => onElegir(fuera, true)}>
                {total === 1 ? "Supervisar" : `Supervisar los ${formatoConteo(total)}`}
              </PulsoButton>
              <PulsoButton variant="ghost" size="sm" disabled={ocupado || !dentro.length} onClick={() => onElegir(dentro, false)}>
                Quitar selección
              </PulsoButton>
            </div>
          )}
          <PulsoTable
            columnas={columnas}
            filas={grupo.casos}
            idDeFila={(c) => c.llave}
            ariaLabel={`Sospechosos de ${grupo.operador}`}
            densidad="compacta"
            altoMaximo={altoDe(total, 340)}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Los casos que aquí solo se leen: los marcados en Monitoreo y los de la selección aleatoria. */
function GrupoFijo({ titulo, casos, nombre, abiertoAlEntrar = false }: {
  titulo: string;
  casos: readonly CasoDeSupervision[];
  nombre: string;
  abiertoAlEntrar?: boolean;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(abiertoAlEntrar);
  const operadores = new Set(casos.map((c) => c.responsable || "Sin operador")).size;
  return (
    <div className="rec-sup-grupo">
      <button type="button" className="rec-sup-grupo-cabeza" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((v) => !v)}>
        {abierto ? <ChevronDown size={15} aria-hidden /> : <ChevronRight size={15} aria-hidden />}
        <b>{titulo}</b>
        <span className="rec-sup-grupo-n">{nCasos(casos.length)}</span>
        <span className="rec-sup-grupo-motivo">{formatoConteo(operadores)} {operadores === 1 ? "operador" : "operadores"}</span>
      </button>
      {abierto ? (
        <div id={id} className="rec-sup-grupo-cuerpo">
          <PulsoTable
            columnas={COLUMNAS_POR_OPERADOR}
            filas={casos}
            idDeFila={(c) => c.llave}
            ariaLabel={`${titulo} del ${nombre}`}
            densidad="compacta"
            altoMaximo={altoDe(casos.length, 340)}
          />
        </div>
      ) : null}
    </div>
  );
}
