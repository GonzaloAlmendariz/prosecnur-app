#!/usr/bin/env python3
"""Población y viviendas por centro poblado, Censos Nacionales 2017 (INEI).

Fuente: "Directorio Nacional de Centros Poblados" de los Censos Nacionales 2017
(INEI, publicación Lib1541, setiembre de 2018), cuatro tomos en PDF:
https://www.inei.gob.pe/media/MenuRecursivo/publicaciones_digitales/Est/Lib1541/tomo1.pdf
(y tomo2.pdf, tomo3.pdf, tomo4.pdf en la misma carpeta). El INEI no publica el
directorio en Excel ni CSV.

Uso:
    python3 build_cpv2017_directorio_poblacion.py <carpeta_con_tomos> [salida.csv.gz]

Requiere `pdftotext` (poppler) en el PATH. Sin dependencias de Python fuera de
la biblioteca estándar.

Cada fila del directorio trae: código del centro poblado (4 dígitos), nombre,
región natural (según piso altitudinal), altitud (m s.n.m.), población censada
(total, hombres, mujeres) y viviendas particulares (total, ocupadas,
desocupadas). El ubigeo sale de la línea "DISTRITO" que encabeza cada bloque.

Controles que hacen fallar el script:
  - total = hombres + mujeres y viviendas = ocupadas + desocupadas en cada fila;
  - la suma de los centros poblados de cada distrito iguala la línea del distrito;
  - idccpp (ubigeo + código) sin duplicados.
"""

import collections
import csv
import gzip
import io
import itertools
import os
import re
import subprocess
import sys

REGIONES = [
    "Chala", "Yunga marítima", "Yunga fluvial", "Quechua", "Suni", "Puna",
    "Janca", "Rupa Rupa", "Omagua",
]
RE_DISTRITO = re.compile(r"^\s*(\d{6})\s+DISTRITO\s+(.+?)\s{2,}([\d -]+?)\s*$")
_REG = "|".join(REGIONES)
# El nombre largo a veces queda pegado a la región con un solo espacio.
RE_CCPP = re.compile(r"^\s*(\d{4})\s+(.+?)\s+(" + _REG + r")\s+([\d -]+?)\s*$")
# Nombre largo partido: código y nombre en una línea, región y cifras en la siguiente.
RE_CCPP_NOMBRE = re.compile(r"^\s*(\d{4})\s+(\S.*?)\s*$")
RE_CCPP_RESTO = re.compile(r"^\s+(" + _REG + r")\s+([\d -]+?)\s*$")
RE_CCPP_SUELTO = re.compile(r"^\s*(\d{4})\s{2,}(?!PROVINCIA|REGI)\S")

COLUMNAS = [
    "idccpp", "ubigeo", "codccpp", "centro_poblado", "region_natural",
    "altitud_msnm", "poblacion_total", "poblacion_hombres", "poblacion_mujeres",
    "viviendas_particulares", "viviendas_ocupadas", "viviendas_desocupadas",
]


def _particiones(tokens, k):
    """Todas las formas de agrupar los tokens en k números con miles separados
    por espacio: cada número es un token de 1 a 3 dígitos seguido de 0 o más
    tokens de exactamente 3 dígitos. "-" vale 0 y siempre va solo."""
    n = len(tokens)

    def rec(i, faltan):
        if faltan == 0:
            if i == n:
                yield []
            return
        if i >= n:
            return
        t = tokens[i]
        if t == "-":
            for resto in rec(i + 1, faltan - 1):
                yield [0] + resto
            return
        if len(t) > 3:
            return
        j = i + 1
        valor = t
        while True:
            for resto in rec(j, faltan - 1):
                yield [int(valor)] + resto
            if j < n and tokens[j] != "-" and len(tokens[j]) == 3:
                valor += tokens[j]
                j += 1
            else:
                break

    yield from rec(0, k)


def _por_grupos(texto, k):
    """Lectura directa: en el texto con -layout las columnas van separadas por
    dos o más espacios y los miles por uno solo."""
    grupos = re.split(r"\s{2,}", texto.strip())
    if len(grupos) != k:
        return None
    vals = []
    for g in grupos:
        if g == "-":
            vals.append(0)
        elif re.fullmatch(r"\d{1,3}( \d{3})*", g):
            vals.append(int(g.replace(" ", "")))
        else:
            return None
    return vals


def _cuadra(v):
    # v = [..., total, hombres, mujeres, viviendas, ocupadas, desocupadas]
    t, h, m, vv, o, d = v[-6:]
    return t == h + m and vv == o + d


def leer_numeros(texto, k):
    v = _por_grupos(texto, k)
    if v is not None and _cuadra(v):
        return v, "grupos"
    tokens = re.findall(r"\d+|-", texto)
    sols = [p for p in _particiones(tokens, k) if _cuadra(p)]
    if k == 7:  # la altitud del Perú va de 0 a ~5 500 m
        sols = [p for p in sols if p[0] <= 6000]
    unicas = {tuple(s) for s in sols}
    if len(unicas) == 1:
        return list(unicas.pop()), "particion"
    return None, f"ambiguo ({len(unicas)} soluciones)"


def texto_tomo(pdf):
    out = subprocess.run(
        ["pdftotext", "-layout", "-enc", "UTF-8", pdf, "-"],
        check=True, capture_output=True,
    ).stdout
    return out.decode("utf-8")


def extraer(carpeta):
    filas, distritos, errores = [], {}, []
    metodos = {"grupos": 0, "particion": 0}
    ubigeo = None
    for i in range(1, 5):
        pdf = os.path.join(carpeta, f"tomo{i}.pdf")
        pendiente = None
        for nlinea, linea in enumerate(texto_tomo(pdf).splitlines(), 1):
            if pendiente is not None:
                r = RE_CCPP_RESTO.match(linea)
                if r:
                    linea = f"{pendiente[0]}  {pendiente[1]}  {r.group(1)}  {r.group(2)}"
                pendiente = None
            m = RE_DISTRITO.match(linea)
            if m:
                ubigeo = m.group(1)
                v, _ = leer_numeros(m.group(3), 6)
                if v is None:
                    errores.append(f"tomo{i}:{nlinea} distrito ilegible: {linea.strip()}")
                distritos[ubigeo] = v
                continue
            m = RE_CCPP.match(linea)
            if m:
                if ubigeo is None:
                    errores.append(f"tomo{i}:{nlinea} centro poblado antes de un distrito")
                    continue
                v, metodo = leer_numeros(m.group(4), 7)
                if v is None:
                    errores.append(f"tomo{i}:{nlinea} {metodo}: {linea.strip()}")
                    continue
                metodos[metodo] += 1
                cod = m.group(1)
                filas.append([
                    ubigeo + cod, ubigeo, cod, m.group(2).strip(), m.group(3), *v,
                ])
                continue
            if RE_CCPP_SUELTO.match(linea):
                n = RE_CCPP_NOMBRE.match(linea)
                if n and not re.search(r"\d\s*$", linea):
                    pendiente = (n.group(1), n.group(2))
                    continue
                errores.append(f"tomo{i}:{nlinea} línea con código sin leer: {linea.strip()}")
    return filas, distritos, errores, metodos


def validar(filas, distritos):
    problemas = []
    conteo = collections.Counter(f[0] for f in filas)
    dup = {x for x, n in conteo.items() if n > 1}
    if dup:
        problemas.append(f"idccpp duplicados: {sorted(dup)[:20]}")
    suma = {}
    for f in filas:
        s = suma.setdefault(f[1], [0] * 6)
        for j in range(6):
            s[j] += f[6 + j]
    for ub, v in distritos.items():
        if v is None:
            continue
        if suma.get(ub) != v:
            problemas.append(f"distrito {ub}: suma de centros poblados {suma.get(ub)} != línea del distrito {v}")
    sin_ccpp = sorted(set(distritos) - set(suma))
    if sin_ccpp:
        problemas.append(f"distritos sin centros poblados: {sin_ccpp}")
    return problemas


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    carpeta = sys.argv[1]
    salida = sys.argv[2] if len(sys.argv) > 2 else os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "fuentes", "cpv2017_directorio_centros_poblados.csv.gz",
    )
    filas, distritos, errores, metodos = extraer(carpeta)
    problemas = errores + validar(filas, distritos)
    pob = sum(f[6] for f in filas)
    print(f"centros poblados: {len(filas)}; distritos: {len(distritos)}; "
          f"población censada: {pob}; lectura directa {metodos['grupos']}, "
          f"por partición {metodos['particion']}")
    if problemas:
        print("\n".join(problemas[:200]), file=sys.stderr)
        sys.exit(f"{len(problemas)} problemas; no se escribe la salida")
    filas.sort(key=lambda f: f[0])
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(COLUMNAS)
    w.writerows(filas)
    # mtime=0 para que el .gz sea reproducible byte a byte
    with open(salida, "wb") as fh:
        with gzip.GzipFile(filename="", mode="wb", fileobj=fh, mtime=0) as gz:
            gz.write(buf.getvalue().encode("utf-8"))
    print(f"escrito {salida}")


if __name__ == "__main__":
    main()
