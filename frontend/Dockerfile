# Lo usa Coolify: solo descarga la imagen que GitHub ya construyó con
# `Dockerfile.build`. Sin RUN ni COPY a propósito: compilar aquí deja sin
# recursos al servidor que atiende a los clientes (HU151, docs/deploy.md).
# IMAGE_TAG es el commit; la fija `scripts/deploy.js --tag`.
ARG IMAGE_TAG
FROM ghcr.io/marcostor13/maya-bar-frontend:${IMAGE_TAG}

# Coolify lee este archivo para saber si la app trae healthcheck propio, así que
# se repite el de `Dockerfile.build`.
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=6   CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
