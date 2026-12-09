// Accesos › Canales: "Vista previa del enlace de un aula" (vista `aulas.accesos.canales` del prototipo v42).
// Toma la primera titular del plan que ya tiene acceso y muestra su enlace con el código resaltado, su QR y el
// campo que lleva el código. Sin accesos, o si el motor no daría enlace, la tarjeta dice la causa.

import type { CollectionDeployment, CollectionPlan } from "../../../api/recopiladores";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButtonEnlace } from "../../../components/PulsoButton";
import { Eye, Link2 } from "../../../vendor/lucide-react";
import { codigoOperativoDe } from "../codigoOperativo";
import { codificarComoR, enlaceDeAcceso } from "./enlaceDeAcceso";
import { useQrDeEnlace } from "./qrDeEnlace";
import "./piezasDeAulas.css";

type Props = {
  plan: CollectionPlan;
  /** El despliegue vigente o el de la vista previa recién generada. */
  deployment: CollectionDeployment | null;
};

const esTitular = (rol: string | null | undefined) => (rol ?? "").toLowerCase().replace(/[ -]+/g, "_") === "titular";

/** La URL con el código del aula en negrita; si no se encuentra, la URL tal cual. */
function UrlConCodigo({ url, codigo }: { url: string; codigo: string }) {
  const marca = codigo ? codificarComoR(codigo) : "";
  const i = marca ? url.lastIndexOf(marca) : -1;
  if (i < 0) return <>{url}</>;
  return <>{url.slice(0, i)}<b>{url.slice(i, i + marca.length)}</b>{url.slice(i + marca.length)}</>;
}

export function EnlaceDeAula({ plan, deployment }: Props) {
  const porUnidad = new Map((deployment?.bindings ?? []).map((b) => [b.unit_id, b] as const));
  const unidad = plan.units.find((u) => esTitular(u.role) && porUnidad.has(u.unit_id))
    ?? plan.units.find((u) => porUnidad.has(u.unit_id))
    ?? null;
  const binding = unidad ? porUnidad.get(unidad.unit_id) ?? null : null;
  const enlace = binding && deployment ? enlaceDeAcceso(binding, deployment) : null;
  const qr = useQrDeEnlace(enlace?.url ?? null);
  const codigoOperativo = unidad ? codigoOperativoDe(unidad) || unidad.label : "";
  const aula = unidad?.dimensions?.venue;
  const pares = Object.entries(binding?.prefill ?? {})
    .map(([campo, v]) => [campo, v === null || v === undefined ? "" : String(v).trim()] as const)
    .filter(([, valor]) => valor);

  return (
    <Panel
      className="rec-aul-enlace"
      data-qa-geometry-member
      data-qa-geometry-capacity="owned"
      title={<><Eye size={16} aria-hidden /> Vista previa del enlace de un aula</>}
      actions={enlace?.url ? (
        <PulsoButtonEnlace variant="secondary" size="sm" href={enlace.url} target="_blank" rel="noreferrer">
          <Link2 size={14} aria-hidden /> Probar el enlace
        </PulsoButtonEnlace>
      ) : undefined}
    >
      {!unidad || !enlace ? (
        <EstadoVacio
          icono={<Link2 size={16} aria-hidden />}
          titulo="Sin enlace que mostrar"
          descripcion="Ninguna aula del plan tiene acceso todavía: el enlace aparece con la vista previa o al preparar los accesos."
        />
      ) : (
        <div className="rec-aul-enlace-cuerpo">
          {enlace.url ? (
            <p className="rec-aul-enlace-url"><UrlConCodigo url={enlace.url} codigo={pares[0]?.[1] ?? ""} /></p>
          ) : (
            <p className="rec-aul-enlace-causa" role="status">{enlace.causa}</p>
          )}
          <div className="rec-aul-enlace-fila">
            <div className="rec-aul-enlace-qr" aria-hidden={!qr}>
              {qr ? <img src={qr} alt={`QR del enlace de ${codigoOperativo}`} /> : <span>Sin QR</span>}
            </div>
            <dl className="rec-aul-kv">
              <div><dt>Aula</dt><dd>{typeof aula === "string" && aula.trim() ? `${codigoOperativo}, ${aula.trim()}` : codigoOperativo}</dd></div>
              {/* Un renglón por campo del enlace, con su valor: "unidad" lleva el código del aula y, si el formulario
                  pide otro (como "ola"), va en su propio renglón en vez de juntarse con coma. */}
              {pares.length ? pares.map(([campo, valor]) => (
                <div key={campo}><dt>Campo {campo}</dt><dd><span className="rec-aul-etiqueta">{valor}</span></dd></div>
              )) : <div><dt>Código</dt><dd>Sin campo de personalización</dd></div>}
            </dl>
          </div>
        </div>
      )}
    </Panel>
  );
}
