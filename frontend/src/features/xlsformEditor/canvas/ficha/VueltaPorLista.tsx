// Una vuelta por cada opción de una lista, desde la ficha de la repetición: qué lista, cuántas vueltas da, cómo se
// citan el código y el texto de cada vuelta, y un aviso cuando la lista cambió después de copiar sus códigos.
// Las fórmulas las escribe modeloVueltaPorLista.ts.

import { TriangleAlert } from "../../../../vendor/lucide-react";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import type { BuilderStructure, CatalogSummary } from "../../types";
import { plural } from "./modeloFicha";
import { calculosDeVuelta } from "./modeloRepeticion";
import type { VueltaPorLista as Lectura } from "./modeloVueltaPorLista";
import { CodigoXlsform } from "./piezasFicha";

export function VueltaPorLista({ lectura, structure, filaRepeticion, catalogs, onLista }: {
  lectura: Lectura;
  structure: BuilderStructure | null;
  filaRepeticion: number;
  catalogs: readonly CatalogSummary[];
  onLista: (lista: string) => void;
}) {
  const { calculo, lista } = lectura;
  const vuelta = calculosDeVuelta(structure, filaRepeticion);
  const actuales = lista?.items.filter((i) => i.name.trim()).length ?? 0;
  const conOpciones = catalogs.filter((c) => c.items.length > 0);
  return (
    <div className="xfh-listado" data-testid="vuelta-por-lista">
      <PulsoField label="Lista">
        <PulsoSelect
          size="sm"
          ariaLabel="Lista cuyas opciones dan las vueltas"
          value={lista?.listName ?? ""}
          options={[
            ...(lista ? [] : [{ value: "", label: "Lista no encontrada" }]),
            ...conOpciones.map((c) => ({ value: c.listName, label: c.title && c.title !== c.listName ? `${c.title} (${c.listName})` : c.listName })),
          ]}
          onValueChange={(v) => { if (v) onLista(v); }}
        />
      </PulsoField>
      <span className="xfh-det__sub">
        {`${plural(calculo.codigos.length, "vuelta", "vueltas")}, una por cada opción, en el orden de la lista.`}
      </span>
      {lista && (lectura.codigosDesactualizados || lectura.textosDesactualizados) ? (
        <div className="xfh-aviso is-warn" role="status" data-testid="lista-cambio">
          <TriangleAlert size={15} aria-hidden="true" />
          <div>
            <b>La lista cambió después de copiar sus opciones</b>
            <p>
              {lectura.codigosDesactualizados
                ? `La lista "${lista.listName}" tiene ${plural(actuales, "opción", "opciones")} y la repetición da ${plural(calculo.codigos.length, "vuelta", "vueltas")} con los códigos copiados antes.`
                : `Los textos de la lista "${lista.listName}" ya no son los que muestra cada vuelta.`}
            </p>
            <div className="xfh-det__pie">
              <button type="button" className="xfh-boton is-primario" onClick={() => onLista(lista.listName)}>Actualizar códigos</button>
            </div>
          </div>
        </div>
      ) : null}
      {!lista ? (
        <span className="xfh-det__sub">{`No hay una lista "${calculo.name.replace(/^opciones_/, "")}": elige la lista que da las vueltas.`}</span>
      ) : null}
      {vuelta.codigo && vuelta.texto ? (
        <dl className="xfh-vuelta__lista">
          <dt>Texto de la opción</dt>
          <dd><code className="xfh-vuelta__ref">{`\${${vuelta.texto.name}}`}</code></dd>
          <dt>Código de la opción</dt>
          <dd><code className="xfh-vuelta__ref">{`\${${vuelta.codigo.name}}`}</code></dd>
        </dl>
      ) : lista ? (
        <div className="xfh-det__pie">
          <button type="button" className="xfh-boton" onClick={() => onLista(lista.listName)}>Crear código y texto de la opción</button>
        </div>
      ) : null}
      <CodigoXlsform lineas={[{ columna: calculo.name, raw: structure?.outline.find((n) => n.rowIndex === calculo.rowIndex)?.calculation ?? "" }]} />
    </div>
  );
}
