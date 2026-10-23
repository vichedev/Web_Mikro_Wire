# MikroWire: generador de VPN WireGuard sitio a sitio para MikroTik.
# App 100% estática: se compila con Node y se sirve con nginx sin privilegios.

# --- Etapa 1: build ---
FROM node:22-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# --- Etapa 2: producción ---
FROM nginx:stable-alpine

LABEL org.opencontainers.image.title="MikroWire" \
      org.opencontainers.image.description="Generador de VPN WireGuard sitio a sitio para routers MikroTik (RouterOS v7)" \
      org.opencontainers.image.source="https://github.com/vichedev/Web_Mikro_Wire"

# Usuario sin privilegios: nginx escucha en 8080 (puerto no privilegiado) y
# todos sus temporales van a /tmp.
RUN addgroup -g 1001 -S mikrowire && \
    adduser -S -D -H -u 1001 -s /sbin/nologin -G mikrowire mikrowire && \
    rm -f /etc/nginx/conf.d/*.conf && \
    mkdir -p /etc/nginx/snippets && \
    chown -R mikrowire:mikrowire /var/cache/nginx

COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/snippets/ /etc/nginx/snippets/
COPY nginx/conf.d/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=mikrowire:mikrowire /app/dist /usr/share/nginx/html

USER mikrowire

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
