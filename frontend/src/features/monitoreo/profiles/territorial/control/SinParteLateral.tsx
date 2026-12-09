import { useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { fmt } from "../rotulos";
import { ReservaDeSiluetas, SiluetaDeDistrito } from "../avance/SiluetaDeDistrito";
import type { BaldosaDeUmp } from "./reportesModel";

type Bloque = { distrito: string; baldosas: BaldosaDeUmp[] };

/**
 * Lateral de Reportes UMP (N36): buscador de UMP y las que no tienen parte
 * agrupadas por distrito con el mismo encabezado que la retícula. A escala
 * nacional son cientos; cada distrito muestra su conteo y se abre a pedido.
 * Con búsqueda, los grupos que tienen coincidencias se abren solos.
 */
export function SinParteLateral({
  distritos,
  totalSinParte,
  onElegir,
}: {
  distritos: Bloque[];
  totalSinParte: number;
  onElegir: (ump: string) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set());
  const texto = busqueda.trim().replace(/^UMP\s*/i, "");
  const todas = useMemo(() => distritos.flatMap((bloque) => bloque.baldosas), [distritos]);
  const grupos = useMemo(
    () => distritos
      .map((bloque) => ({ distrito: bloque.distrito, umps: bloque.baldosas.filter((b) => b.partes === 0).map((b) => b.ump) }))
      .filter((grupo) => grupo.umps.length > 0),
    [distritos],
  );
  // Pocas UMP sin parte caben a la vista; desde ahí se pliegan por distrito.
  const plegar = totalSinParte > 24 && grupos.length > 1;
  const coincidencias = texto ? todas.filter((b) => b.ump.startsWith(texto)).sort((a, b) => Number(a.ump) - Number(b.ump)).slice(0, 30) : [];

  function alternar(distrito: string) {
    setAbiertos((previo) => {
      const siguiente = new Set(previo);
      if (siguiente.has(distrito)) siguiente.delete(distrito);
      else siguiente.add(distrito);
      return siguiente;
    });
  }

  return (
    <>
      <label className="mon-rep-buscar">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          inputMode="numeric"
          value={busqueda}
          placeholder="Buscar UMP"
          aria-label="Buscar UMP por número"
          onChange={(event) => setBusqueda(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            const exacta = todas.find((b) => b.ump === texto) ?? (coincidencias.length === 1 ? coincidencias[0] : undefined);
            if (exacta) onElegir(exacta.ump);
          }}
        />
      </label>
      {texto ? (
        <section aria-labelledby="mon-rep-busqueda">
          <h4 id="mon-rep-busqueda" className="mon-ocu-subtitulo">
            Coincidencias <span className="mon-ter-cuenta">{fmt(coincidencias.length)}</span>
          </h4>
          {coincidencias.length ? (
            <ul className="mon-rep-chips">
              {coincidencias.map((b) => (
                <li key={b.ump}>
                  <button type="button" data-estilo-propio className={b.partes === 0 ? "is-sin-parte" : undefined} onClick={() => onElegir(b.ump)}>{b.ump}</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mon-ocu-base">Ninguna UMP de la ruta empieza con "{texto}".</p>
          )}
        </section>
      ) : null}
      <section aria-labelledby="mon-rep-sin-parte">
        <h4 id="mon-rep-sin-parte" className="mon-ocu-subtitulo">Sin parte <span className="mon-ter-cuenta">{fmt(totalSinParte)}</span></h4>
        {!grupos.length ? (
          <p className="mon-ocu-base">Todas las UMP tienen su parte.</p>
        ) : !plegar ? (
          <ul className="mon-rep-chips">
            {grupos.flatMap((g) => g.umps).map((ump) => (
              <li key={ump}><button type="button" data-estilo-propio className="is-sin-parte" onClick={() => onElegir(ump)}>{ump}</button></li>
            ))}
          </ul>
        ) : (
          <ReservaDeSiluetas distritos={grupos.map((g) => g.distrito)}><ul className="mon-rep-grupos">
            {grupos.map((grupo) => {
              const abierto = abiertos.has(grupo.distrito);
              const idLista = `mon-rep-grupo-${grupo.distrito.replace(/\W+/g, "-")}`;
              return (
                <li key={grupo.distrito} className={abierto ? "is-abierto" : undefined}>
                  <button
                    type="button"
                    data-estilo-propio
                    className="mon-rep-grupo-cabecera"
                    aria-expanded={abierto}
                    aria-controls={idLista}
                    onClick={() => alternar(grupo.distrito)}
                  >
                    <ChevronRight size={14} aria-hidden="true" className="mon-rep-grupo-flecha" />
                    <SiluetaDeDistrito distrito={grupo.distrito} lado={18} />
                    <span className="mon-rep-grupo-nombre">{grupo.distrito}</span>
                    <span className="mon-rep-grupo-cifra">{fmt(grupo.umps.length)}</span>
                  </button>
                  {abierto ? (
                    <ul id={idLista} className="mon-rep-chips">
                      {grupo.umps.map((ump) => (
                        <li key={ump}><button type="button" data-estilo-propio className="is-sin-parte" onClick={() => onElegir(ump)}>{ump}</button></li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul></ReservaDeSiluetas>
        )}
      </section>
    </>
  );
}
