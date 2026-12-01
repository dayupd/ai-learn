import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// 这个文件只做"密码 ⇄ 哈希"，不碰数据库、不碰 cookie。
// 好处：可以被单独测试，也不会把 Next.js 的请求上下文卷进来。

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;
const SCHEME = "scrypt";

/**
 * 为什么用 scrypt 而不是 bcrypt：
 *   bcrypt 是原生模块，Windows + pnpm 下要编译（本项目已在这上面栽过一次）；
 *   scrypt 是 Node 内置的，零依赖，本身就是为了抗 GPU 暴力破解设计的。
 *
 * 存储格式：scrypt$<salt 的 hex>$<hash 的 hex>
 *   把算法名也存进去，将来换算法时可以新旧共存、逐个升级。
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LENGTH);
  return `${SCHEME}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== SCHEME || !saltHex || !hashHex) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const derived = await scrypt(password, salt, expected.length);

  // 必须用 timingSafeEqual：普通 === 会在第一个不同字符处提前返回，
  // 攻击者能靠响应时间差一点点试出哈希。长度不同要先挡掉，否则它会抛异常。
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}
