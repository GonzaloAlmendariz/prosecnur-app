/**
 * "Estudios anteriores": la lista de estudios del histórico, cuál es el de
 * referencia y qué rendimiento usa el cálculo (ADR 0146).
 *
 * Las cifras de cada fila son el "Total del estudio" que publica el motor:
 * efectivas entre elegibles sobre todas sus aulas aplicadas. La columna se
 * llama "Efectivas" y no "Logrado" porque la lectura del estudio, más abajo,
 * llama "Logrado" a lo que declara su diseño, que puede ser otra cifra.
 */
import type {
  CalcMuestraHistorico,
  CalcMuestraHistoricoEstudio,
  CalcMuestraHistoricoModo,
} from "../../../../api/calcMuestraHistorico";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { CALC_MUESTRA_HISTORICO_MODOS } from "../../../../api/calcMuestraHistorico";
import { Panel } from "../../../../components/Panel";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { EstadoChip } from "../../../../components/EstadoChip";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Eye, Flag, History, Plus, Trash2 } from "../../../../vendor/lucide-react";
import { fmtInt } from "../../sharedCore";
import { SIN_CIFRA } from "../../../../lib/formatoNumero";
import {
  ROTULO_MODO,
  estudioDeReferencia,
  etiquetaEstudio,
  pct,
  rangoAnios,
  rendimientoDelPromedio,
} from "./historicoModel";

/** Archivo de origen del estudio: "campo_2025.xlsx, hoja Resumen". */
function archivoDeEstudio(e: CalcMuestraHistoricoEstudio): string {
  if (!e.archivo.file_name) return "";
  return e.archivo.sheet_name ? `${e.archivo.file_name}, hoja ${e.archivo.sheet_name}` : e.archivo.file_name;
}

export function EstudiosAnterioresPanel({
  historico,
  ocupado,
  avisoQuitar,
  lecturaId,
  onVerLectura,
  onUsarReferencia,
  onQuitar,
  onModo,
  onAgregar,
  agregarAbierto,
}: {
  historico: CalcMuestraHistorico;
  ocupado: boolean;
  /** Por qué no se pudo quitar un estudio, junto a su fila. */
  avisoQuitar: { estudioId: string; texto: string } | null;
  /** Estudio cuya lectura se muestra abajo. */
  lecturaId: string | null;
  onVerLectura: (id: string) => void;
  onUsarReferencia: (id: string) => void;
  onQuitar: (id: string) => void;
  onModo: (modo: CalcMuestraHistoricoModo) => void;
  onAgregar: () => void;
  agregarAbierto: boolean;
}) {
  const ref = estudioDeReferencia(historico);
  const promedio = rendimientoDelPromedio(historico);
  const anios = rangoAnios(historico.estudios);
  const cifras: CifraEnTarjeta[] = [
    { id: "estudios", rotulo: "Estudios cargados", valor: fmtInt(historico.estudios.length) },
    { id: "anios", rotulo: "Años", valor: anios ?? "Sin año" },
    {
      id: "promedio",
      rotulo: "Promedio de los estudios",
      valor: pct(promedio?.tasa),
      nota: promedio
        ? `Rendimiento: ${fmtInt(Math.round(promedio.efectivas))} efectivas de ${fmtInt(Math.round(promedio.elegibles))} elegibles`
        : "Sin aulas aplicadas",
    },
    {
      id: "referencia",
      rotulo: "Estudio de referencia",
      valor: ref?.anio != null ? String(ref.anio) : ref?.nombre ?? SIN_CIFRA,
      nota: ref?.anio != null ? ref.nombre : undefined,
    },
  ];

  const avisoEstudio = avisoQuitar ? historico.estudios.find((e) => e.id === avisoQuitar.estudioId) ?? null : null;
  // Anchos que caben en 1024 (840 px útiles): las acciones van como botones de
  // ícono con nombre y title, y efectivas y elegibles quedan en el title del
  // rendimiento para dar lugar a la Meta. Así "Acciones" no queda fuera (C4).
  const columnas: PulsoTableColumna<CalcMuestraHistoricoEstudio>[] = [
    {
      id: "estudio",
      encabezado: "Estudio",
      ancho: 200,
      celda: (e) => {
        const archivo = archivoDeEstudio(e);
        return (
          <span className="cmv2-histv-estudio">
            <strong className="cmv2-histv-nombre">{e.nombre}</strong>
            {archivo ? <small className="cmv2-histv-archivo-origen">{archivo}</small> : null}
          </span>
        );
      },
      valor: (e) => [e.nombre, archivoDeEstudio(e)].filter(Boolean).join(", "),
    },
    { id: "anio", encabezado: "Año", ancho: 56, tipo: "cifra", celda: (e) => e.anio ?? SIN_CIFRA, valor: (e) => e.anio },
    { id: "aulas", encabezado: "Aulas aplicadas", ancho: 100, tipo: "cifra", celda: (e) => fmtInt(e.aulas_aplicadas), valor: (e) => e.aulas_aplicadas },
    {
      id: "meta",
      encabezado: "Meta",
      ancho: 140,
      tipo: "cifra",
      celda: (e) =>
        e.lectura.meta == null ? <span className="cmv2-histv-sin-dato">Sin meta declarada</span> : fmtInt(e.lectura.meta),
    },
    {
      id: "rendimiento",
      encabezado: "Rendimiento",
      ancho: 100,
      tipo: "cifra",
      celda: (e) => pct(e.total_estudio.tasa),
      valor: (e) => `${fmtInt(Math.round(e.total_estudio.efectivas))} efectivas de ${fmtInt(Math.round(e.total_estudio.elegibles))} elegibles`,
    },
    {
      id: "uso",
      encabezado: "Uso",
      // 124: el chip "Comparación" con su punto salía 4 px de la celda de 116
      // (y la tabla entera cabe en 840 px, el ancho útil a 1024).
      ancho: 124,
      celda: (e) =>
        e.es_referencia ? (
          <EstadoChip label="Referencia" tone="info" detail="Su rendimiento es la base del cálculo" />
        ) : e.sin_aulas_utilizables ? (
          <EstadoChip label="Sin aulas" tone="warn" detail="No trae aulas aplicadas con cadena, efectivas y elegibles: no aporta al rendimiento" />
        ) : (
          <EstadoChip label="Comparación" tone="neutral" />
        ),
    },
    {
      id: "acciones",
      encabezado: "Acciones",
      ancho: 120,
      celda: (e) => (
        <span className="cmv2-histv-acciones">
          <PulsoButton
            variant="icon"
            size="sm"
            onClick={() => onVerLectura(e.id)}
            aria-pressed={lecturaId === e.id}
            aria-label={`Ver lectura de ${etiquetaEstudio(e)}`}
            title="Ver lectura"
          >
            <Eye size={14} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton
            variant="icon"
            size="sm"
            disabled={ocupado || e.es_referencia}
            onClick={() => onUsarReferencia(e.id)}
            aria-label={e.es_referencia ? `${etiquetaEstudio(e)} ya es la referencia` : `Usar ${etiquetaEstudio(e)} como referencia`}
            title={e.es_referencia ? "Ya es la referencia" : "Usar como referencia"}
          >
            <Flag size={14} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton
            variant="icon"
            size="sm"
            intent="remove"
            disabled={ocupado}
            onClick={() => onQuitar(e.id)}
            aria-label={`Quitar ${etiquetaEstudio(e)}`}
            title="Quitar"
          >
            <Trash2 size={14} aria-hidden="true" />
          </PulsoButton>
        </span>
      ),
    },
  ];

  return (
    <Panel
      className="cmv2-histv-panel"
      title={
        <span className="cmv2-histv-titulo">
          <History size={15} aria-hidden="true" />
          Estudios anteriores
          <small>{fmtInt(historico.estudios.length)}</small>
        </span>
      }
      actions={
        <PulsoButton
          variant={agregarAbierto ? "secondary" : "primary"}
          size="sm"
          onClick={onAgregar}
          aria-expanded={agregarAbierto}
          disabled={ocupado}
        >
          <Plus size={14} aria-hidden="true" />
          Agregar estudio anterior
        </PulsoButton>
      }
      aria-label="Estudios anteriores"
    >
      <CifrasEnTarjeta cifras={cifras} grupo="calc-muestra/historico-cifras" />
      <div className="cmv2-histv-tabla-wrap" data-qa-geometry-capacity="owned">
        <PulsoTable<CalcMuestraHistoricoEstudio>
          columnas={columnas}
          filas={historico.estudios}
          idDeFila={(e) => e.id}
          ariaLabel="Estudios anteriores"
          densidad="compacta"
          seleccionada={lecturaId}
        />
      </div>
      {avisoQuitar ? (
        <p className="cmv2-histv-aviso" role="alert">
          {avisoEstudio ? `${etiquetaEstudio(avisoEstudio)}: ` : null}
          {avisoQuitar.texto}
        </p>
      ) : null}
      <div className="cmv2-histv-modo">
        <span id="cmv2-histv-modo-rotulo" className="cmv2-histv-rotulo">Rendimiento que usa el cálculo</span>
        <GlidingRadioGroup<CalcMuestraHistoricoModo, CalcMuestraHistoricoModo>
          value={historico.efectividad_modo}
          options={CALC_MUESTRA_HISTORICO_MODOS}
          getOptionValue={(m) => m}
          onValueChange={(m) => {
            if (!ocupado && m !== historico.efectividad_modo) onModo(m);
          }}
          getOptionProps={() => ({ disabled: ocupado })}
          className="cmv2-histv-segmentado"
          aria-labelledby="cmv2-histv-modo-rotulo"
        >
          {(m) => <span>{ROTULO_MODO[m]}</span>}
        </GlidingRadioGroup>
      </div>
    </Panel>
  );
}
