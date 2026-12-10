// Material › Códigos de resultado (etapa 10, prototipo v42 `territorial.material.codigos`): todos los códigos con
// su Tipo y "Se usa", y "Agregar" un resultado propio. Lee la tabla de `GET .../territorial/formatos` y guarda con
// `PUT` (`en_uso` por código editable, `propios` como lista entera, `rotulos`).
//
// Fijo (1, 4, 6, 7 y 8): siempre se usa, porque Monitoreo cuenta con ellos. Editable (2, 3, 5 y 99): se deja de
// usar. Propio: del estudio, desde el 10, nunca cuenta como efectiva; apagarlo lo quita de la lista. Los rótulos se
// editan en la tabla y se guardan juntos; "Se usa" y "Agregar" guardan al momento.
//
// Contrato de Superficie: un panel de ancho completo, miembro del grupo de la pestaña que declara el shell; la
// tabla del kit no fija alto y el scroll es del panel de la sección (C4).

import { useEffect, useMemo, useState } from "react";

import type { FilaDeCodigo } from "../../../api/materialTerritorial";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { Lock, Plus } from "../../../vendor/lucide-react";
import { useFormatos } from "./HojasDeCampo";
import { cambioDeRotulos, conPropioNuevo, conUso, listaConY, proximoCodigoPropio, rotulosDeLaTabla, sinPropio } from "./modeloCodigos";
import "./revisionTerritorial.css";
import "../campanas/panelAccionEnFila.css";

const TIPO: Record<FilaDeCodigo["tipo"], string> = { fijo: "Fijo", editable: "Editable", propio: "Propio" };
/** Cómo cuenta Monitoreo cada resultado (`grupo` del formato): sólo el 8 es efectiva y el 99 saca la manzana. */
const CUENTA: Record<FilaDeCodigo["grupo"], string> = { efectiva: "Efectiva", no_aplicada: "No aplicada", manzana: "Manzana no elegible" };
const NOTA_FIJOS = "rec-terr-codigos-fijos";

type Props = { f: ReturnType<typeof useFormatos> };

export function TablaDeCodigos({ f }: Props) {
  const { formatos, error, guardando, guardar } = f;
  const [rotulos, setRotulos] = useState<Record<string, string>>({});
  const [nuevo, setNuevo] = useState("");
  // Se resiembra sólo si cambian los rótulos guardados: "Se usa" trae un `formatos` nuevo y no debe borrar lo escrito.
  const sembrado = formatos ? JSON.stringify(formatos.tabla.map((c) => [c.codigo, c.rotulo])) : "";
  useEffect(() => { if (formatos) setRotulos(rotulosDeLaTabla(formatos.tabla)); }, [sembrado]);

  const filas = formatos?.tabla ?? [];
  const cambio = useMemo(() => (formatos ? cambioDeRotulos(formatos, rotulos) : null), [formatos, rotulos]);
  if (!formatos) {
    return (
      <Panel data-qa-geometry-member aria-label="Códigos de resultado">
        {error ? <p className="rec-terr-error" role="alert">{error}</p> : <CargaDeBloque label="Leyendo los códigos" />}
      </Panel>
    );
  }
  const fijos = filas.filter((c) => c.tipo === "fijo").map((c) => c.codigo);
  const proximo = proximoCodigoPropio(formatos);
  const rotuloNuevo = nuevo.trim();
  const agregar = () => {
    if (!proximo || !rotuloNuevo) return;
    void guardar({ propios: conPropioNuevo(formatos, { codigo: proximo, rotulo: rotuloNuevo }) }).then((ok) => { if (ok) setNuevo(""); });
  };

  const columnas: PulsoTableColumna<FilaDeCodigo>[] = [
    { id: "codigo", encabezado: "Código", ancho: 80, tipo: "cifra", celda: (c) => <strong>{c.codigo}</strong> },
    {
      id: "resultado",
      encabezado: "Resultado",
      ancho: 380,
      celda: (c) => (c.editable ? (
        <PulsoInput
          size="sm"
          aria-label={`Resultado ${c.codigo}`}
          maxLength={formatos.rotulo_max}
          value={rotulos[c.codigo] ?? ""}
          disabled={guardando || !c.se_usa}
          onChange={(ev) => { const valor = ev.target.value; setRotulos((r) => ({ ...r, [c.codigo]: valor })); }}
        />
      ) : c.rotulo),
    },
    {
      id: "cuenta",
      encabezado: "En Monitoreo",
      ancho: 170,
      celda: (c) => <span className={`rec-terr-codigo-cuenta es-${c.grupo}`}><i aria-hidden />{CUENTA[c.grupo]}</span>,
    },
    {
      id: "tipo",
      encabezado: "Tipo",
      ancho: 120,
      celda: (c) => (c.tipo === "fijo" ? <span className="rec-terr-codigo-tipo"><Lock size={13} aria-hidden /> Fijo</span> : TIPO[c.tipo]),
    },
    {
      id: "uso",
      encabezado: "Se usa",
      ancho: 90,
      // Un fijo siempre se usa: se dice en texto, no con un interruptor apagado que parece roto (auditoría M22).
      celda: (c) => (c.tipo === "fijo" ? (
        <span className="rec-terr-codigo-siempre" aria-describedby={NOTA_FIJOS}>Siempre</span>
      ) : (
        <PulsoSwitch
          size="sm"
          ariaLabel={`Usar código ${c.codigo}`}
          checked={c.se_usa}
          disabled={guardando}
          title={c.tipo === "propio" ? "Al apagarlo se quita de la lista" : undefined}
          onCheckedChange={(v) => { void guardar(c.tipo === "propio" ? { propios: sinPropio(formatos, c.codigo) } : { en_uso: conUso(formatos, c.codigo, v) }); }}
        />
      )),
    },
  ];

  return (
    <Panel
      data-qa-geometry-member
      className="rec-terr-codigos-tabla rec-accion-en-fila"
      aria-label="Códigos de resultado"
      actions={(
        <PulsoButton size="sm" variant="primary" disabled={!cambio || cambio.vacio || guardando} onClick={() => { if (cambio && !cambio.vacio) void guardar(cambio.cuerpo); }}>
          {guardando ? "Guardando" : "Guardar rótulos"}
        </PulsoButton>
      )}
    >
      <ul className="rec-terr-codigos-resumen" aria-label="Códigos en uso por cómo los cuenta Monitoreo">
        {(["efectiva", "no_aplicada", "manzana"] as const).map((g) => {
          const enUso = filas.filter((c) => c.grupo === g && c.se_usa);
          return enUso.length ? (
            <li key={g} className={`es-${g}`}>
              <strong>{CUENTA[g]}</strong>
              <span>{enUso.map((c) => c.codigo).join(", ")}</span>
            </li>
          ) : null;
        })}
      </ul>
      <PulsoTable columnas={columnas} filas={filas} idDeFila={(c) => c.codigo} ariaLabel="Códigos de resultado del estudio" densidad="compacta" altoMaximo={100000} />
      <div className="rec-terr-codigos-pie">
        <PulsoInput
          size="sm"
          className="rec-terr-codigos-nuevo"
          placeholder="Nuevo resultado"
          aria-label="Nuevo resultado"
          maxLength={formatos.rotulo_max}
          value={nuevo}
          disabled={guardando || !proximo}
          onChange={(ev) => setNuevo(ev.target.value)}
          onKeyDown={(ev) => { if (ev.key === "Enter") agregar(); }}
        />
        <PulsoButton size="sm" variant="secondary" disabled={guardando || !proximo || !rotuloNuevo} onClick={agregar} title={proximo ? `Se agrega con el código ${proximo}` : undefined}>
          <Plus size={14} aria-hidden /> Agregar
        </PulsoButton>
        {!proximo ? <span className="rec-terr-nota">No quedan códigos libres del {formatos.propio_min} al {formatos.propio_max}.</span> : null}
      </div>
      <p id={NOTA_FIJOS} className="rec-terr-nota">
        {fijos.length ? `Los fijos (${listaConY(fijos)}) siempre se usan: con ellos Monitoreo cuenta las efectivas, las inconclusas, los rechazos y los fuera de cuota. ` : ""}
        Un resultado propio nunca cuenta como efectiva.
      </p>
      {cambio?.vacio ? <p className="rec-terr-nota" role="status">Cada código en uso necesita un resultado.</p> : null}
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </Panel>
  );
}

/** La tabla con su propia lectura de los formatos de la campaña. */
export function CodigosDeLaCampana({ campaignId }: { campaignId: string }) {
  return <TablaDeCodigos f={useFormatos(campaignId)} />;
}
