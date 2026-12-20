// Una pregunta de lugar en el panel "Lugares del estudio": su nivel, cada opción con su código del INEI, el área que
// nombra el catálogo y su zona. Los códigos sugeridos por nombre se ponen con un botón y se ven antes de guardar.

import { useState } from "react";
import type { AmbitoDeLugar, CandidataDeLugar, LugarDelEstudio, NivelTerritorio } from "../../../api/territorio";
import { EstadoChip } from "../../../components/EstadoChip";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { ambitosDe, borradorDe, cambiado, conCodigoEnBorrador, conSugeridos, formaValida, nombreLegible, plural, sugeridosPendientes, DIGITOS_NIVEL } from "./modeloLugares";

const NIVELES: { value: NivelTerritorio | "ninguno"; label: string }[] = [
  { value: "departamento", label: "Departamento" },
  { value: "provincia", label: "Provincia" },
  { value: "distrito", label: "Distrito" },
  { value: "ninguno", label: "No es un lugar" },
];
const NOMBRE: Record<NivelTerritorio, string> = { departamento: "departamento", provincia: "provincia", distrito: "distrito" };

export function FichaLugar({
  lugar,
  onGuardar,
  onRestablecer,
}: {
  lugar: LugarDelEstudio;
  onGuardar: (nivel: NivelTerritorio | "ninguno", ambitos: AmbitoDeLugar[]) => Promise<unknown>;
  onRestablecer: () => Promise<unknown>;
}) {
  const [b, setB] = useState(() => borradorDe(lugar));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const nivel = b.nivel === "ninguno" ? lugar.nivel : b.nivel;
  const pendientes = sugeridosPendientes(b, lugar);
  const malos = lugar.opciones.filter((o) => !formaValida(b.ubigeos[o.codigo] ?? "", nivel));
  const sucio = cambiado(b, lugar);

  const correr = (p: Promise<unknown>) => {
    setGuardando(true);
    setError("");
    p.catch((e: unknown) => setError(e instanceof Error ? e.message : "No se pudo guardar.")).finally(() => setGuardando(false));
  };

  return (
    <section className="pulso-lugar" aria-labelledby={`lugar-${lugar.variable}`}>
      <header className="pulso-lugar-cabecera">
        <div className="pulso-lugar-titulo">
          <h3 id={`lugar-${lugar.variable}`}>{lugar.etiqueta || lugar.variable}</h3>
          <span className="pulso-lugar-variable">{lugar.variable}</span>
        </div>
        <EstadoChip label={lugar.origen === "formulario" ? "Marcada en el formulario" : "Marcada en Procesamiento"} tone="neutral" />
      </header>
      <div className="pulso-lugar-mandos">
        <PulsoSelect size="sm" ariaLabel="Nivel del lugar" value={b.nivel} options={NIVELES} onValueChange={(v) => setB({ ...b, nivel: v as BorradorNivel })} />
        <span className="pulso-lugar-cuenta">
          {sucio ? conCodigoEnBorrador(b, lugar, nivel) : lugar.conArea} de {plural(lugar.total, "opción", "opciones")} con código del INEI
          {sucio ? <span className="pulso-lugar-sin-guardar">, sin guardar</span> : null}
        </span>
      </div>
      {b.nivel === "ninguno" ? (
        <p className="pulso-lugar-nota">Al guardar, la pregunta deja de ser un lugar y sus mapas no se dibujan.</p>
      ) : (
        <div className="pulso-lugar-tabla" role="list" aria-label={`Códigos del INEI de ${lugar.etiqueta || lugar.variable}`}>
          <div className="pulso-lugar-fila is-cabecera" aria-hidden="true">
            <span>Opción</span>
            <span>Código del INEI</span>
            <span>Zona</span>
          </div>
          {lugar.opciones.map((o) => {
            const escrito = b.ubigeos[o.codigo] ?? "";
            const mala = !formaValida(escrito, nivel);
            const detalle = mala
              ? `Un ${NOMBRE[nivel]} lleva ${DIGITOS_NIVEL[nivel]} dígitos`
              : escrito.trim() && escrito.trim() === (o.ubigeo ?? "")
                ? o.estado === "ubigeo_fuera" ? "No está en el catálogo del INEI" : nombreLegible(o.area)
                : o.sugerido && (!escrito.trim() || escrito.trim() === o.sugerido.ubigeo)
                  ? `Sugerido: ${nombreLegible(o.sugerido.nombre)}`
                  : escrito.trim() ? "Se revisa al guardar" : "Sin código";
            return (
              <div key={o.codigo} className="pulso-lugar-fila" role="listitem">
                <span className="pulso-lugar-opcion">
                  <span>{o.etiqueta || o.codigo}</span>
                  <span className="pulso-lugar-variable">{o.codigo}</span>
                </span>
                <span className="pulso-lugar-ubigeo">
                  <PulsoInput
                    size="sm"
                    inputMode="numeric"
                    aria-label={`Código del INEI de ${o.etiqueta || o.codigo}`}
                    value={escrito}
                    placeholder={o.sugerido?.ubigeo ?? `${DIGITOS_NIVEL[nivel]} dígitos`}
                    aria-invalid={mala || o.estado === "ubigeo_fuera" || undefined}
                    onChange={(e) => setB({ ...b, ubigeos: { ...b.ubigeos, [o.codigo]: e.target.value } })}
                  />
                  <small className={mala || o.estado === "ubigeo_fuera" ? "pulso-lugar-estado is-error" : "pulso-lugar-estado"}>{detalle}</small>
                </span>
                <span>
                  <PulsoInput
                    size="sm"
                    aria-label={`Zona de ${o.etiqueta || o.codigo}`}
                    value={b.zonas[o.codigo] ?? ""}
                    placeholder="Opcional"
                    maxLength={60}
                    onChange={(e) => setB({ ...b, zonas: { ...b.zonas, [o.codigo]: e.target.value } })}
                  />
                </span>
              </div>
            );
          })}
        </div>
      )}
      {error ? <p className="pulso-lugar-nota is-error" role="alert">{error}</p> : null}
      <footer className="pulso-lugar-pie">
        {lugar.origen === "procesamiento" ? (
          <PulsoButton variant="secondary" size="accion" disabled={guardando} onClick={() => correr(onRestablecer())}>
            Volver a lo del formulario
          </PulsoButton>
        ) : <span />}
        <div className="pulso-lugar-pie-acciones">
          {pendientes && b.nivel !== "ninguno" ? (
            <PulsoButton variant="secondary" size="accion" disabled={guardando} onClick={() => setB(conSugeridos(b, lugar))}>
              Poner {plural(pendientes, "código sugerido", "códigos sugeridos")}
            </PulsoButton>
          ) : null}
          <PulsoButton variant="primary" size="accion" disabled={guardando || !sucio || (b.nivel !== "ninguno" && malos.length > 0)}
            onClick={() => correr(onGuardar(b.nivel, b.nivel === "ninguno" ? [] : ambitosDe(b, lugar)))}>
            Guardar
          </PulsoButton>
        </div>
      </footer>
    </section>
  );
}

type BorradorNivel = NivelTerritorio | "ninguno";

export function CandidataLugar({ candidata, desmarcada, onMarcar }: { candidata: CandidataDeLugar; desmarcada?: boolean; onMarcar: () => Promise<unknown> }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="pulso-lugar-candidata">
      <div className="pulso-lugar-titulo">
        <span className="pulso-lugar-candidata-nombre">{candidata.etiqueta}</span>
        <span className="pulso-lugar-variable">
          {desmarcada
            ? `${candidata.variable}: el formulario la marca como lugar`
            : `${candidata.variable}: ${candidata.coinciden} de ${plural(candidata.opciones, "opción", "opciones")} con nombre de ${NOMBRE[candidata.nivelSugerido]}`}
        </span>
        {error ? <span className="pulso-lugar-estado is-error" role="alert">{error}</span> : null}
      </div>
      <PulsoButton variant="secondary" size="accion" disabled={ocupado}
        onClick={() => {
          setOcupado(true);
          setError("");
          onMarcar().catch((e: unknown) => setError(e instanceof Error ? e.message : "No se pudo marcar.")).finally(() => setOcupado(false));
        }}>
        {desmarcada ? "Volver a marcarla" : `Marcar como lugar por ${NOMBRE[candidata.nivelSugerido]}`}
      </PulsoButton>
    </div>
  );
}
