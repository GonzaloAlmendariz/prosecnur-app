#!/bin/bash
# Entorno de la nube: R con los paquetes de api/DESCRIPTION y los hooks de git.
#
# Es el "Setup script" del entorno. En una sesión que no trae R también se corre a
# mano, desde la raíz: `bash scripts/entorno-nube.sh`. Los paquetes salen ya
# compilados de conda-forge, porque CRAN no está entre los sitios permitidos.
#
# Queda R 4.5.3 y no la 4.5.1 de api/renv.lock: con esa no cargan officer, rvg ni
# flextable de conda-forge. La versión exacta la prueba el CI, y solo ahí pasa
# scripts/tests/check-r-lock.test.mjs, que la exige.
#
# Siempre sale con 0: si algo falla, la sesión abre igual, sin R.

[ -d prosecnur-app ] && cd prosecnur-app
[ -f api/DESCRIPTION ] || exit 0
export MAMBA_ROOT_PREFIX=/opt/mamba

curl -fsSL https://conda.anaconda.org/conda-forge/linux-64/micromamba-2.10.0-1.tar.bz2 \
  | tar -xj -C /usr/local bin/micromamba

# compiler y grid ya vienen con R, BalancedSampling no está en conda-forge y
# devtools no hace falta. roxygen2 genera api/NAMESPACE.
paquetes=$(awk '/^(Imports|Suggests):/ {v=1; next} /^[^ ]/ {v=0}
  v {sub(/,$/, "", $1); print "r-" tolower($1)}' api/DESCRIPTION |
  grep -vxE 'r-(compiler|grid|balancedsampling|devtools)')
/usr/local/bin/micromamba create -y -q -n r -c conda-forge --override-channels \
  r-base=4.5.3 r-roxygen2 $paquetes
/usr/local/bin/micromamba clean -a -y -q

# R se llama por su nombre y con tildes: con el locale C falla la carga del paquete.
for b in R Rscript; do
  printf '#!/bin/bash\nexport LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8\nexec %s/envs/r/bin/%s "$@"\n' \
    "$MAMBA_ROOT_PREFIX" "$b" > "/usr/local/bin/$b"
  chmod +x "/usr/local/bin/$b"
done
localedef -i en_US -f UTF-8 en_US.UTF-8

git config --system core.hooksPath .githooks
exit 0
