import nacl from "tweetnacl";

const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));

// Bytes aleatorios criptográficamente seguros (nunca Math.random para material
// sensible). tweetnacl ya usa crypto.getRandomValues por debajo.
const randomBytes = (n) => nacl.randomBytes(n);

// Genera un par de llaves Curve25519 (X25519), igual que `wg genkey` / `wg pubkey`.
// Todo ocurre en el navegador: las llaves nunca salen de aquí.
export function generateKeyPair() {
  const priv = randomBytes(32);

  // "Clamping" que aplica WireGuard a la clave privada
  priv[0] &= 248;
  priv[31] &= 127;
  priv[31] |= 64;

  const pub = nacl.scalarMult.base(priv);

  return {
    privateKey: toBase64(priv),
    publicKey: toBase64(pub),
  };
}

// Equivalente a `wg genpsk`: 32 bytes aleatorios en base64.
// La Pre-Shared Key añade una capa simétrica extra sobre el handshake, lo que
// da resistencia frente a un futuro atacante con computación cuántica
// ("harvest now, decrypt later").
export function generatePresharedKey() {
  return toBase64(randomBytes(32));
}

// Valida el formato de una llave WireGuard (32 bytes en base64 = 44 chars).
export function isValidWgKey(key) {
  return /^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$/.test((key || "").trim());
}

// Puerto UDP aleatorio criptográficamente seguro en rango alto/efímero.
// Evita los puertos bien conocidos, el 51820 por defecto de WireGuard (lo
// primero que escanea cualquier bot) y los que ya usen otras interfaces.
export function randomPort(avoid = []) {
  const blocked = new Set([51820, ...avoid.map(Number)]);
  const buf = new Uint32Array(1);
  const min = 10000;
  const max = 65535;
  for (;;) {
    crypto.getRandomValues(buf);
    const port = min + (buf[0] % (max - min + 1));
    if (!blocked.has(port)) return String(port);
  }
}
