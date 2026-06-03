import bcrypt from "bcryptjs";
import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";

export async function listUsers(companyId: string, pagination: PaginationParams) {
  const { page, pageSize, sortBy = "created_at", sortOrder = "desc", keyword } = pagination;

  let query = db("users").where("users.company_id", companyId);
  if (keyword) {
    query = query.where(function (this: any) {
      this.where("username", "LIKE", `%${keyword}%`)
        .orWhere("real_name", "LIKE", `%${keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .select("id", "username", "real_name", "email", "phone", "is_active", "is_super_admin", "created_at", "updated_at")
    .orderBy(sortBy, sortOrder)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createUser(
  companyId: string,
  data: { username: string; password: string; realName: string; email?: string; phone?: string; roleIds?: string[] }
) {
  const existing = await db("users").where({ company_id: companyId, username: data.username }).first();
  if (existing) throw new AppError(400, "用户名已存在");

  const passwordHash = await bcrypt.hash(data.password, 12);

  const [user] = await db("users")
    .insert({
      company_id: companyId,
      username: data.username,
      password_hash: passwordHash,
      real_name: data.realName,
      email: data.email,
      phone: data.phone,
    })
    .returning(["id", "username", "real_name", "email", "phone", "is_active"]);

  if (data.roleIds && data.roleIds.length > 0) {
    const roleInserts = data.roleIds.map((roleId) => ({ user_id: user.id, role_id: roleId }));
    await db("user_roles").insert(roleInserts);
  }

  return user;
}

export async function getUserById(companyId: string, userId: string) {
  const user = await db("users").where({ company_id: companyId, id: userId }).first();
  if (!user) throw new AppError(404, "用户不存在");

  const roles = await db("user_roles")
    .join("roles", "roles.id", "user_roles.role_id")
    .where("user_roles.user_id", userId)
    .select("roles.id", "roles.name");

  return {
    id: user.id,
    username: user.username,
    realName: user.real_name,
    email: user.email,
    phone: user.phone,
    isActive: user.is_active,
    isSuperAdmin: user.is_super_admin,
    roles,
  };
}

export async function updateUser(
  companyId: string,
  userId: string,
  data: { username?: string; password?: string; realName?: string; email?: string; phone?: string }
) {
  const user = await db("users").where({ company_id: companyId, id: userId }).first();
  if (!user) throw new AppError(404, "用户不存在");

  const updateData: Record<string, unknown> = {};
  if (data.username) updateData.username = data.username;
  if (data.password) updateData.password_hash = await bcrypt.hash(data.password, 12);
  if (data.realName) updateData.real_name = data.realName;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.phone !== undefined) updateData.phone = data.phone;

  const [updated] = await db("users").where({ id: userId }).update(updateData).returning("*");
  return updated;
}

export async function deleteUser(companyId: string, userId: string) {
  const updated = await db("users").where({ company_id: companyId, id: userId }).update({ is_active: false });
  if (!updated) throw new AppError(404, "用户不存在");
}

export async function assignRolesToUser(companyId: string, userId: string, roleIds: string[]) {
  const user = await db("users").where({ company_id: companyId, id: userId }).first();
  if (!user) throw new AppError(404, "用户不存在");

  await db.transaction(async (trx) => {
    await trx("user_roles").where({ user_id: userId }).delete();
    if (roleIds.length > 0) {
      const inserts = roleIds.map((roleId) => ({ user_id: userId, role_id: roleId }));
      await trx("user_roles").insert(inserts);
    }
  });
}
