# MikroWire

Generador de VPN **WireGuard sitio a sitio entre routers MikroTik** (RouterOS v7+).
Une las LAN de varias sedes y entrega un script listo para pegar en cada router.

Todo corre en el navegador: las llaves se generan localmente y nunca salen de él.

## Funcionalidades

- **Topologías**: punto a punto, o central + sucursales (con reenvío opcional entre sucursales).
- **Mapa de red** del enlace: quién inicia cada conexión, IPs de túnel y LAN de cada sede.
- **Un script por router**: interfaz, peers, rutas, firewall, excepción de NAT y MSS clamp.
- **Seguro para routers en producción**:
  - *Leer este router*: un comando de solo lectura detecta interfaces, IPs, rutas y WireGuard existentes, sugiere la LAN y avisa de choques.
  - El script de instalación **comprueba el router antes de tocar nada** (nombre de interfaz, puerto, redes que chocan con rutas existentes, WAN) y, si algo choca, termina sin hacer cambios.
  - Solo añade elementos nuevos marcados con `s2s:<interfaz>`; el script de **Desinstalar** borra exactamente eso.
- **Ayuda contextual** (botón *¿Qué es?* en cada campo) y **manual de usuario** integrado.

## Despliegue con Docker

```bash
docker compose up -d --build
```

La app queda en **<http://localhost:8391>**.

- Imagen multi-etapa: compila con Node 22 y sirve con nginx sin privilegios (usuario `mikrowire`, puerto interno `8080`).
- Contenedor endurecido: sistema de archivos de solo lectura, `cap_drop: ALL`, `no-new-privileges`.
- Cabeceras de seguridad estrictas (CSP, X-Frame-Options, etc.) en todas las respuestas.
- Health check en `/health`.

Para cambiar el puerto publicado, edita `ports` en [docker-compose.yml](docker-compose.yml) (`"<puerto>:8080"`).

> Si lo expones fuera de tu red, sírvelo detrás de HTTPS (proxy inverso) y activa la cabecera HSTS en [nginx/snippets/security-headers.conf](nginx/snippets/security-headers.conf).

## Desarrollo

Requiere Node 20.19+ o 22.12+.

```bash
npm install
npm run dev      # servidor de desarrollo
npm run build    # build de producción en dist/
npm run lint
```

## Estructura

| Ruta | Contenido |
| --- | --- |
| `src/lib/site.js` | Modelo del enlace, validación y detección de choques |
| `src/lib/output.js` | Scripts RouterOS: comprobar, instalar, verificar, desinstalar |
| `src/lib/scan.js` | Lectura de la configuración existente del router |
| `src/lib/network.js` | Utilidades IPv4 |
| `src/lib/wireguard.js` | Llaves X25519, PSK y puertos aleatorios |
| `src/components/` | Interfaz (mapa, paneles, modales de ayuda, manual) |
| `nginx/` | Configuración de nginx para producción |

---

Desarrollado por **InigualitySof - MAAT**.
