import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../../config";
import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";

interface JwtPayload {
  userId: string;
  companyId: string;
  username: string;
}

export async function login(companyCode: string, username: string, password: string) {
  const company = await db("companies").where({ code: companyCode, is_active: true }).first();
  if (!company) {
    throw new AppError(401, "公司不存在或已停用");
  }

  const user = await db("users").where({ company_id: company.id, username, is_active: true }).first();
  if (!user) {
    throw new AppError(401, "用户名或密码错误");
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new AppError(401, "用户名或密码错误");
  }

  await db("users").where({ id: user.id }).update({ last_login_at: db.fn.now() });

  const payload: JwtPayload = {
    userId: user.id,
    companyId: company.id,
    username: user.username,
  };

  const accessToken = jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as string & { __brand: never },
  } as jwt.SignOptions);

  const refreshToken = jwt.sign(
    { ...payload, type: "refresh" },
    config.jwt.secret,
    { expiresIn: config.jwt.refreshExpiresIn as string & { __brand: never } } as jwt.SignOptions
  );

  // Load roles and permissions
  const roles = await db("user_roles")
    .join("roles", "roles.id", "user_roles.role_id")
    .where("user_roles.user_id", user.id)
    .select("roles.id", "roles.name");

  const roleIds = roles.map((r) => r.id);
  const permissions = roleIds.length > 0
    ? await db("role_permissions")
        .join("permissions", "permissions.id", "role_permissions.permission_id")
        .whereIn("role_permissions.role_id", roleIds)
        .select("permissions.code", "permissions.name", "permissions.category", "permissions.resource")
    : [];

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      username: user.username,
      realName: user.real_name,
      isSuperAdmin: !!(user.is_super_admin),
    },
    company: {
      id: company.id,
      code: company.code,
      name: company.name,
      currency: company.currency,
    },
    roles,
    permissions,
  };
}

export async function refreshToken(token: string) {
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload & { type?: string };
    if (decoded.type !== "refresh") {
      throw new AppError(401, "非法的刷新令牌");
    }
    const { type, ...payload } = decoded;
    const accessToken = jwt.sign(payload as JwtPayload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn as string & { __brand: never },
    } as jwt.SignOptions);
    return { accessToken };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, "刷新令牌已过期");
  }
}

export async function getCurrentUser(userId: string) {
  const user = await db("users")
    .join("companies", "companies.id", "users.company_id")
    .where("users.id", userId)
    .select("users.*", "companies.name as company_name", "companies.code as company_code")
    .first();

  if (!user) {
    throw new AppError(404, "用户不存在");
  }

  return {
    id: user.id,
    username: user.username,
    realName: user.real_name,
    email: user.email,
    phone: user.phone,
    isSuperAdmin: user.is_super_admin,
    company: { id: user.company_id, code: user.company_code, name: user.company_name },
  };
}
