FROM node:24-alpine@sha256:ebfe2f90462722a7a4de65e91990e97fe0d401c70e0e762c5b53302f905ec1c1 AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Optional: serve under a subpath like /webmail. Baked into emitted asset URLs
# at build time, so it cannot be changed without rebuilding.
ARG NEXT_PUBLIC_BASE_PATH=
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH
# Optional: avoid next-intl rewrite loops when served under a subpath.
# Baked in at build time.
ARG NEXT_PUBLIC_LOCALE_PREFIX=
ENV NEXT_PUBLIC_LOCALE_PREFIX=$NEXT_PUBLIC_LOCALE_PREFIX
# Optional: fallback UI locale (e.g. tr, de, fr) used when the visitor's
# Accept-Language header does not match any supported locale. Baked in at
# build time because next-intl wires it into client-side routing too.
ARG NEXT_PUBLIC_DEFAULT_LOCALE=
ENV NEXT_PUBLIC_DEFAULT_LOCALE=$NEXT_PUBLIC_DEFAULT_LOCALE
# Commit SHA shown in the About screen. .dockerignore excludes .git, so
# `git rev-parse` inside the build can't find it - CI must pass it in.
ARG GIT_COMMIT=unknown
ENV GIT_COMMIT=$GIT_COMMIT
# `1` quand le typecheck vient de passer avant la construction (0.10.10,
# `scripts/bascule.sh`) : `next build` ne le refait pas. Vide par défaut.
ARG TYPES_VERIFIES=
ENV TYPES_VERIFIES=$TYPES_VERIFIES
# Le cache de compilation de Next survit d'une construction à l'autre
# (0.10.10) : seul ce qui a changé se recompile. Il vit dans le cache de
# BuildKit, hors de l'image ; `docker builder prune --filter
# type=exec.cachemount` le vide.
#
# Le tas de Node, porté à 4 Go pour la seule construction : le plafond par
# défaut de V8 (~2 Go) a été franchi le 19 nov. 2026, deux routes de plus
# suffisant. La machine en a 12 ; le conteneur en ligne garde le sien.
RUN --mount=type=cache,id=azcpge-next-cache,target=/app/.next/cache NODE_OPTIONS=--max-old-space-size=4096 npx next build --webpack

FROM node:24-alpine@sha256:ebfe2f90462722a7a4de65e91990e97fe0d401c70e0e762c5b53302f905ec1c1 AS runner

LABEL org.opencontainers.image.title="Bulwark Webmail"
LABEL org.opencontainers.image.description="Modern webmail client built with Next.js and the JMAP protocol"
LABEL org.opencontainers.image.source="https://github.com/bulwarkmail/webmail"
LABEL org.opencontainers.image.url="https://github.com/bulwarkmail/webmail"
LABEL org.opencontainers.image.licenses="AGPL-3.0-only"
LABEL org.opencontainers.image.vendor="rbm.systems"

WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk upgrade --no-cache && \
    npm uninstall -g npm && \
    rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npx && \
    addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# **Typst, le compositeur du bulletin** (chantier 0.04, lot 9).
#
# Binaire autonome — statique, sans dépendance glibc — donc il tourne tel quel
# sur Alpine ; vérifié sur la version posée (0.15.1). Il entre dans l'image
# plutôt que de s'y monter : monté, la version du poste changerait sous le
# conteneur sans bascule, et un bulletin ne se recomposerait plus pareil.
#
# `scripts/bascule.sh` le dépose dans le contexte, avec sa version et son
# empreinte à côté.
COPY .build/typst /usr/local/bin/typst
COPY .build/typst.version .build/typst.sha256 /app/typst/

# **Les polices du centre, et ses paquets.**
#
# `typst/` entre tel quel : `polices/` reçoit les `.ttf`/`.otf` du centre,
# `paquets/` les paquets épinglés — le nôtre sous `local/`, ceux du catalogue
# sous `preview/`, recopiés par `scripts/paquets-typst.mjs`. Rien n'est téléchargé à la
# composition — un document officiel ne dépend pas d'un service extérieur au
# moment où on l'imprime.
COPY typst/ /app/typst/

# Les programmes officiels (0.25.1), copiés d'azprose : le cahier de textes en
# propose les notions. Lus au démarrage, jamais écrits.
COPY --chown=nextjs:nodejs data/programmes/ /app/data/programmes/

# Liberation — metric-compatible avec Arial, donc un bulletin imprimé ici et
# relu ailleurs garde ses sauts de ligne. Le paquet Alpine sert de source ; on
# ne recopie pas ses fichiers, on ajoute son dossier au chemin de recherche.
RUN apk add --no-cache font-liberation

# **Ghostscript, qui allège les copies scannées** (chantier 0.99, lot 6 ;
# Sadik, 23 déc. 2026). Une application de scan rend ses pages à 300 ppi ; la
# correction les lit à 150. Ramenée à 150 ppi avant d'être rangée, une copie
# pèse trois fois moins, sans rien perdre de ce que la correction lit. Il
# tourne hors ligne, sur le fichier qu'on lui donne, et n'appelle personne.
RUN apk add --no-cache ghostscript

# **Ce que Typst cherche, et où.** Ces variables sont les siennes — `typst
# info` les rend, ce qui permet de vérifier la pose sans deviner.
ENV TYPST_FONT_PATHS="/app/typst/polices:/usr/share/fonts/liberation"
# Seuls les chemins déclarés comptent, plus les quatre polices embarquées : une
# police installée un jour pour autre chose ne doit pas déplacer une mise en
# page qui fait foi.
# `true`, et non `1` : Typst attend un booléen nommé et refuse le reste. La
# route d'état l'a pris — `typst info` affichait pourtant « System fonts on »
# sans se plaindre, et seul `compile` tranchait.
ENV TYPST_IGNORE_SYSTEM_FONTS=true
ENV TYPST_PACKAGE_PATH="/app/typst/paquets"
# **Second verrou contre un `@preview` non recopié.** Typst 0.15 n'a pas de
# mode hors-ligne : un import oublié tente encore l'appel réseau, mais il ne peut pas aboutir —
# la composition échoue au lieu de dépendre en silence d'un service extérieur.
ENV TYPST_PACKAGE_CACHE_PATH="/app/typst/cache-interdit"


RUN mkdir -p /app/data/settings /app/data/admin /app/data/admin-state /app/data/telemetry && chown -R nextjs:nodejs /app/data
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]
