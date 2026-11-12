import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'

const workFactor = 16_384
const blockSize = 8
const parallelization = 1
const keyLength = 64

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const derivedKey = await deriveKey(password, salt, workFactor, blockSize, parallelization)
  return [
    'scrypt',
    workFactor,
    blockSize,
    parallelization,
    salt.toString('base64url'),
    derivedKey.toString('base64url'),
  ].join('$')
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, n, r, p, saltText, keyText, extra] = storedHash.split('$')
  const work = Number(n)
  const block = Number(r)
  const parallel = Number(p)
  if (
    algorithm !== 'scrypt' ||
    extra !== undefined ||
    !Number.isInteger(work) ||
    work < 16_384 ||
    work > 262_144 ||
    block !== blockSize ||
    parallel !== parallelization ||
    !saltText ||
    !keyText
  ) {
    return false
  }

  try {
    const salt = Buffer.from(saltText, 'base64url')
    const expected = Buffer.from(keyText, 'base64url')
    if (salt.length !== 16 || expected.length !== keyLength) return false
    const actual = await deriveKey(password, salt, work, block, parallel)
    return timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}

function deriveKey(
  password: string,
  salt: Buffer,
  cost: number,
  blockSize: number,
  parallelization: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      keyLength,
      { N: cost, r: blockSize, p: parallelization, maxmem: 64 * 1024 * 1024 },
      (error, derivedKey) => (error ? reject(error) : resolve(derivedKey)),
    )
  })
}
