import { currentSessionUser } from "../auth/auth.service.js";
import { findPersonalCreditAccount, findEstablishmentCreditAccount, listCreditMovements } from "./credits.repository.js";
import { toCreditMovement } from "./credits.mapper.js";

export class CreditAuthenticationError extends Error {}
export class CreditAccountNotFoundError extends Error {}
export class CreditAuthorizationError extends Error {}

async function activeCreditUser(context) {
  const user = await currentSessionUser(context);
  if (!user) throw new CreditAuthenticationError();
  return user;
}

async function personalCreditAccount(context) {
  const user = await activeCreditUser(context);
  const account = await findPersonalCreditAccount(user.id);
  if (!account) throw new CreditAccountNotFoundError();
  return account;
}

export async function getPersonalBalance(context) {
  const account = await personalCreditAccount(context);
  return { balance: account.cac_balance };
}

// The administrative router revalidates the active general administrator.
export async function getUserBalance(userId) {
  const account = await findPersonalCreditAccount(userId);
  if (!account) throw new CreditAccountNotFoundError();
  return { balance: account.cac_balance };
}

export async function getUserMovements(userId, pagination) {
  const account = await findPersonalCreditAccount(userId);
  if (!account) throw new CreditAccountNotFoundError();
  return accountMovements(account.cac_id, pagination);
}

async function establishmentCreditAccount(context, establishmentId) {
  const user = await activeCreditUser(context);
  if (user.administrativeRole !== "general_administrator" &&
      (user.administrativeRole !== "establishment_manager" || user.managedEstablishmentId !== establishmentId)) {
    throw new CreditAuthorizationError();
  }
  const account = await findEstablishmentCreditAccount(establishmentId);
  if (!account) throw new CreditAccountNotFoundError();
  return account;
}

export async function getEstablishmentBalance(context, establishmentId) {
  const account = await establishmentCreditAccount(context, establishmentId);
  return { balance: account.cac_balance };
}

export async function getPersonalMovements(context, pagination) {
  const account = await personalCreditAccount(context);
  return accountMovements(account.cac_id, pagination);
}

export async function getEstablishmentMovements(context, establishmentId, pagination) {
  const account = await establishmentCreditAccount(context, establishmentId);
  return accountMovements(account.cac_id, pagination);
}

async function accountMovements(accountId, pagination) {
  const rows = await listCreditMovements(accountId, pagination);
  return { items: rows.slice(0, pagination.pageSize).map(toCreditMovement),
    pagination: { ...pagination, hasNextPage: rows.length > pagination.pageSize } };
}
