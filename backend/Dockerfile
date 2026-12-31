# Lo usa Coolify: solo descarga la imagen que GitHub ya construyó con
# `Dockerfile.build`. Sin RUN ni COPY a propósito: compilar aquí deja sin
# recursos al servidor que atiende a los clientes (HU151, docs/deploy.md).
# IMAGE_TAG es el commit; la fija `scripts/deploy.js --tag`.
ARG IMAGE_TAG
FROM ghcr.io/marcostor13/maya-bar-backend:${IMAGE_TAG}
