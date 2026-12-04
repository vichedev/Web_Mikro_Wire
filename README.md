# MikroWire

Generador de configuraciones **WireGuard sitio a sitio** para **MikroTik (RouterOS v7)** y **Debian 13**.
Eliges el modo, rellenas los extremos y copias o descargas cada script. Todas las configuraciones se
regeneran solas al escribir y se validan antes de mostrarse.

Todo corre en el navegador: las claves X25519 y las PSK se generan localmente, **no se guardan** (ni
siquiera en el navegador) y nunca se envían por Internet. IPv4 y rutas estáticas.

## Modos

| Modo | Qué genera |
| --- | --- |
| **Punto a punto** | MikroTik A (servidor, escucha) ↔ MikroTik B (peer, inicia). Un `.rsc` por extremo. Las claves y la PSK se pueden regenerar o escribir a mano. |
| **Punto multipunto** | Un concentrador MikroTik y varias sedes MikroTik (hub & spoke), cada sede con su propia PSK. Un `.rsc` para el concentrador y uno por sede. Opción de rutas entre sedes. |
| **Debian ↔ MikroTik** | Punto a punto; el receptor público puede ser el Debian o el MikroTik. Instalador `.sh` y `.conf` para Debian, `.rsc` para MikroTik. |
| **Debian ↔ Debian** | Punto a punto; el receptor es A o B. Un instalador `.sh` y un `.conf` por servidor. |

### MikroTik (`.rsc`)

Interfaz WireGuard, IP del túnel, peer (`public-key`, `allowed-address`, `preshared-key` y, en quien
inicia, `endpoint-address`/`endpoint-port`/`persistent-keepalive`), rutas estáticas a las redes remotas
y, en el receptor, una regla `input` UDP en la posición 0 del firewall. Se pega en Winbox → *New Terminal*.

### Debian 13 (`.sh` y `.conf`)

El instalador se ejecuta como root (`sudo bash archivo.sh`): instala `wireguard-tools` e `iproute2` con
apt (se omite si WireGuard ya está instalado), escribe `/etc/wireguard/<interfaz>.conf` **sin
sobrescribir** una interfaz o archivo existentes, activa opcionalmente el forwarding IPv4 persistente y
arranca `wg-quick@<interfaz>` con systemd. **No modifica el firewall** (nftables/iptables): permite tú el
puerto UDP en el receptor y el forwarding entre redes.

### Antes de aplicar

Revisa rutas de retorno en los gateways LAN, que no haya redes solapadas, reglas de firewall y
forwarding, y que el puerto esté libre. Los scripts contienen claves privadas: no los compartas.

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
| `src/App.jsx` | Cabecera, selector de modo y los cuatro modos |
| `src/components/modes/` | Un componente por modo y piezas comunes (`kit.jsx`) |
| `src/lib/generators.js` | Validación y generación de los scripts de los cuatro modos |
| `src/lib/wireguard.js` | Claves X25519 y PSK |
| `src/components/ui.jsx` | Piezas de interfaz (campos, botones, terminal) |
| `nginx/` | Configuración de nginx para producción |

---

Desarrollado por **InigualitySof - MAAT**.
