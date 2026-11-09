import { currentSessionUser } from "../auth/auth.service.js";
import { findPersonalCreditAccount, listCreditMovements } from "./credits.repository.js";
import { toCreditMovement } from "./credits.mapper.js";

export class CreditAuthenticationError extends Error {}
export class CreditAccountNotFoundError extends Error {}

async function personalCreditAccount(context) {
  const user = await currentSessionUser(context);
  if (!user) throw new CreditAuthenticationError();
  const account = await findPersonalCreditAccount(user.id);
  if (!account) throw new CreditAccountNotFoundError();
  return account;
}

export async function getPersonalBalance(context) {
  const account = await personalCreditAccount(context);
  return { balance: account.cac_balance };
}

export async function getPersonalMovements(context, pagination) {
  const account = await personalCreditAccount(context);
  const rows = await listCreditMovements(account.cac_id, pagination);
  return { items: rows.slice(0, pagination.pageSize).map(toCreditMovement),
    pagination: { ...pagination, hasNextPage: rows.length > pagination.pageSize } };
}
