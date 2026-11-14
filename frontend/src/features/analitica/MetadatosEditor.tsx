// Entrega › Base final › Lectura de cada variable: el tipo de medida con el que
// SPSS lee cada variable del SAV. Solo la medida (nominal, ordinal o escala) se
// cambia aquí; el formato lo elige el escritor del SAV según el tipo de la columna
// y no se toca, porque un formato equivocado invalida el archivo. CSV y Excel no
// la usan. La lectura llega de Base final (una sola consulta para la nota del SAV
// y esta tabla); la búsqueda es por nombre, etiqueta o tipo.

import { useMemo, useState } from "react";

import type { BasesMetadataVariable, MeasureSpss } from "../../api/analitica";
import { CargaDeBloque } from "../../components/CargaDeBloque";
import { EstadoVacio } from "../../components/EstadoVacio";
import { FichaPregunta } from "../../components/procesamiento/FichaPregunta";
import { PulsoButton } from "../../components/PulsoButton";
import { PulsoInput } from "../../components/PulsoInput";
import { PulsoSelect } from "../../components/PulsoSelect";
import { formatoConteo } from "../../lib/formatoNumero";
import { ClipboardList, RotateCcw, Search } from "../../vendor/lucide-react";
import {
  MEDIDAS_SPSS,
  rotuloDeMedida,
  tipoDeLaVariable,
  variablesQueCoinciden,
  type LecturaDeMetadatos,
} from "./entrega/modeloDeBaseFinal";
import { CodigoConCortes } from "./datos/CodigoConCortes";
import { useAnaliticaStore } from "./store";

const OPCIONES_DE_MEDIDA = MEDIDAS_SPSS.map((m) => ({ value: m.valor, label: m.rotulo }));

function esMedida(valor: string): valor is MeasureSpss {
  return MEDIDAS_SPSS.some((m) => m.valor === valor);
}

export function MetadatosEditor({ lectura }: { lectura: LecturaDeMetadatos }) {
  const overrides = useAnaliticaStore((s) => s.config.bases.overrides);
  const setOverride = useAnaliticaStore((s) => s.setBasesOverride);
  const clearOverride = useAnaliticaStore((s) => s.clearBasesOverride);
  const [consulta, setConsulta] = useState("");

  const variables = lectura.estado === "listo" ? lectura.variables : [];
  const visibles = useMemo(() => variablesQueCoinciden(variables, consulta), [variables, consulta]);

  if (lectura.estado === "leyendo") return <CargaDeBloque label="Leyendo las variables de la base" />;
  if (lectura.estado === "error") {
    return <p className="libro-error entrega-nota" role="alert">No se pudieron leer las variables de la base: {lectura.detalle}</p>;
  }
  if (variables.length === 0) {
    return (
      <EstadoVacio
        icono={<ClipboardList size={16} />}
        titulo="La base no trae variables"
        descripcion="Revisa la base activa en Carga; al volver, la lista se lee de nuevo."
      />
    );
  }

  return (
    <div className="entrega-medidas">
      <div className="datos-buscador entrega-medidas-buscador">
        <Search size={14} aria-hidden="true" />
        <PulsoInput
          size="sm"
          type="search"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder="Buscar variable, etiqueta o tipo"
          aria-label="Buscar variable, etiqueta o tipo"
        />
      </div>
      <div className="entrega-medidas-marco">
        <table className="entrega-medidas-tabla" aria-label="Medida de cada variable en SPSS">
          <colgroup>
            <col />
            <col className="entrega-medidas-col-tipo" />
            <col className="entrega-medidas-col-medida" />
            <col className="entrega-medidas-col-formato" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Variable</th>
              <th scope="col">Tipo</th>
              <th scope="col">Medida en SPSS</th>
              <th scope="col">Formato</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((v) => (
              <FilaDeMedida
                key={v.name}
                variable={v}
                cambiada={overrides[v.name]?.measure}
                onCambiar={(m) => (m === v.inferred_measure ? clearOverride(v.name) : setOverride(v.name, { measure: m }))}
                onRestaurar={() => clearOverride(v.name)}
              />
            ))}
          </tbody>
        </table>
        {visibles.length === 0 ? (
          <p className="entrega-medidas-vacio">Ninguna variable coincide con "{consulta.trim()}".</p>
        ) : null}
      </div>
      {consulta.trim() && visibles.length > 0 ? (
        <p className="entrega-nota">{formatoConteo(visibles.length)} de {formatoConteo(variables.length)} variables</p>
      ) : null}
    </div>
  );
}

function FilaDeMedida({ variable, cambiada, onCambiar, onRestaurar }: {
  variable: BasesMetadataVariable;
  cambiada: MeasureSpss | undefined;
  onCambiar: (medida: MeasureSpss) => void;
  onRestaurar: () => void;
}) {
  const tipo = tipoDeLaVariable(variable);
  const medida = cambiada ?? variable.inferred_measure;
  const etiqueta = (variable.label ?? "").trim();
  return (
    <tr data-cambiada={cambiada !== undefined ? "" : undefined}>
      <td>
        <code className="libro-codigo"><CodigoConCortes nombre={variable.name} /></code>
        {etiqueta && etiqueta !== variable.name ? <span className="entrega-medidas-etiqueta" title={etiqueta}>{etiqueta}</span> : null}
      </td>
      <td>{tipo.tono ? <FichaPregunta tipo={tipo.tono} etiqueta={tipo.nombre} /> : <span className="libro-tipo">{tipo.nombre}</span>}</td>
      <td>
        <div className="entrega-medidas-control">
          <PulsoSelect
            size="sm"
            value={medida}
            options={OPCIONES_DE_MEDIDA}
            onValueChange={(valor) => { if (esMedida(valor)) onCambiar(valor); }}
            ariaLabel={`Medida en SPSS de ${variable.name}`}
          />
          {cambiada !== undefined ? (
            <PulsoButton
              variant="icon"
              size="sm"
              onClick={onRestaurar}
              aria-label={`Volver a la sugerida para ${variable.name} (${rotuloDeMedida(variable.inferred_measure)})`}
              title={`Sugerida: ${rotuloDeMedida(variable.inferred_measure)}`}
            >
              <RotateCcw size={14} aria-hidden="true" />
            </PulsoButton>
          ) : null}
        </div>
      </td>
      <td>
        {variable.inferred_format_spss === "auto"
          ? <span className="entrega-medidas-formato">Automático</span>
          : <code className="entrega-medidas-formato">{variable.inferred_format_spss}</code>}
      </td>
    </tr>
  );
}
