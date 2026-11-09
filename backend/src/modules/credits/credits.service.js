import { currentSessionUser } from "../auth/auth.service.js";
import { findPersonalCreditAccount } from "./credits.repository.js";

export class CreditAuthenticationError extends Error {}
export class CreditAccountNotFoundError extends Error {}

export async function getPersonalBalance(context) {
  const user = await currentSessionUser(context);
  if (!user) throw new CreditAuthenticationError();
  const account = await findPersonalCreditAccount(user.id);
  if (!account) throw new CreditAccountNotFoundError();
  return { balance: account.cac_balance };
}
