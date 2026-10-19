# py.mpstar.ma — JupyterLite (chantier 0.70) : un site statique, construit ici
# et servi par nginx. Le calcul se fait dans le navigateur (Pyodide) ; le
# conteneur ne sert que des fichiers.
#
# Les versions sont des contraintes (AGENTS.md) : JupyterLite 0.8.6 et son noyau
# Pyodide 0.8.6, qui épingle Pyodide 314.0.6. Rien ne se télécharge à
# l'exécution : Pyodide entier est recopié dans le site, PyPI est fermé
# (prd/0.70-jupyterlite/releve.md).

FROM python:3.13-slim-bookworm@sha256:a1165e272e578941b84abc79e4ab38a0305cd12803a5c4247979ac7655f4d641 AS construction
ENV PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
RUN pip install jupyterlite-core==0.8.6 jupyterlite-pyodide-kernel==0.8.6
# La distribution complète : le navigateur ne charge que ce qu'il importe.
ADD --checksum=sha256:fd25b21567f83f83b0b8bb1780a5458c6d4dd10bb07a22004424194022037f00 \
    https://github.com/pyodide/pyodide/releases/download/314.0.6/pyodide-314.0.6.tar.bz2 /tmp/pyodide.tar.bz2
WORKDIR /lite
# Le noyau installe au démarrage `pyodide-kernel`, qui demande `comm` : absent
# de Pyodide, il viendrait de PyPI, qui est fermé. Une roue de `pypi/` est
# recopiée dans le site et indexée pour piplite. `ADD` d'une URL pose le
# fichier en 0600 : nginx ne le lirait pas.
ADD --chmod=0644 --checksum=sha256:c615d91d75f7f04f095b30d1c1711babd43bdc6419c1be9886a85f2f4e489417 \
    https://files.pythonhosted.org/packages/60/97/891a0971e1e4a8c5d2b20bbe0e524dc04548d2307fee33cdeba148fd4fc7/comm-0.2.3-py3-none-any.whl pypi/
COPY jupyter-lite.json overrides.json ./
# Les fichiers sortent datés de 1985 (construction reproductible) : un
# navigateur tiendrait alors une page pour fraîche pendant des années, sans la
# redemander. Datés de la construction, leurs validateurs changent avec elle.
RUN jupyter lite build --pyodide /tmp/pyodide.tar.bz2 --output-dir /site \
 && rm /tmp/pyodide.tar.bz2 \
 && find /site -exec touch {} +

FROM nginx:1.30-alpine@sha256:970364228b1e4f932abc22d321932816782cca8a20b85a77552a7cfe9acfb3b5
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=construction /site /usr/share/nginx/html
# L'habillage (lot 3) : la feuille, et les polices du socle — les fichiers de
# public/fonts, et leurs @font-face tirés de app/fonts.css, une seule source
# (contextes `polices` et `feuilles`, passés par le compose).
COPY habillage.css /usr/share/nginx/html/azcpge/
# La page d'exécution des cellules du socle (0.70.1).
COPY executeur/ /usr/share/nginx/html/azcpge/executeur/
COPY --from=polices fira-*.woff2 /usr/share/nginx/html/azcpge/fonts/
COPY --from=feuilles fonts.css /tmp/fonts.css
RUN sed 's#url(/fonts/#url(fonts/#' /tmp/fonts.css > /usr/share/nginx/html/azcpge/polices.css && rm /tmp/fonts.css
