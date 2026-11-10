import { randomUUID } from "node:crypto";
import process from "node:process";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { insertUser } from "../src/modules/users/users.repository.js";
import { insertUserCreditAccount, insertReservationConsumption } from "../src/modules/credits/credits.repository.js";
import { consumeReservationCredits, refundReservationCredits, InsufficientCreditsError, InvalidCreditReservationError } from "../src/modules/credits/credits.service.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("R04F06/R04F07 / API-140–142 internal reservation credits with isolated PostgreSQL", () => {
  let db, establishmentId;
  const users = [], accounts = [], blocks = [], marker = "consumption-" + randomUUID();
  const begin = client => client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
  async function reserve(client, amount, blockId = blocks[0], userId = users[0]) {
    return (await client.query(`INSERT INTO public.reservations
      (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent)
      VALUES ($1,$2,$3,clock_timestamp(),'confirmed',$4) RETURNING rsv_id`,
    [userId, blockId, establishmentId, amount])).rows[0].rsv_id;
  }
  async function cleanConsumptions() {
    await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
    await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[])", [users]);
  }
  async function balances() {
    return (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[]) ORDER BY cac_id", [accounts])).rows.map(row => row.cac_balance);
  }
  async function movements() {
    return (await db.owner.query("SELECT * FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[]) ORDER BY cmv_id", [accounts])).rows;
  }
  async function chargedReservation(amount = 70) {
    await begin(db.application); const id = await reserve(db.application, amount);
    const consumption = await consumeReservationCredits(db.application, id);
    await db.application.query("COMMIT"); return { id, consumption };
  }
  // Controlled database fixture, not a cancellation service or authorization check.
  async function cancelFixture(client, id, origin = "user") {
    const actorId = origin === "user" ? users[0] : origin === "administrative" ? users[1] : null;
    await client.query(`UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),
      rsv_cancellation_origin=$2,rsv_usr_cancelled_by_id=$3 WHERE rsv_id=$1`, [id, origin, actorId]);
    return actorId;
  }
  async function waitForLock(pid) {
    const deadline = performance.now() + 1500;
    while (performance.now() < deadline) {
      if ((await db.owner.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open();
    for (const label of ["holder", "other"]) {
      const id = await insertUser(db.owner, { name: "Fixture", lastName: "Consumo", phone: "+34 000",
        email: `${marker}-${label}@example.test` }, "unused-fixture-hash");
      users.push(id); await insertUserCreditAccount(db.owner, id);
      accounts.push((await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [id])).rows[0].cac_id);
    }
    establishmentId = (await db.owner.query(`INSERT INTO public.establishments(est_trade_name,est_address,est_active)
      VALUES ($1,'Fixture',false) RETURNING est_id`, [marker])).rows[0].est_id;
    for (const day of [1, 2]) blocks.push((await db.owner.query(`INSERT INTO public.parking_blocks
      (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,$2,$3,2,70,false) RETURNING pbl_id`, [establishmentId, `2030-03-0${day}T12:00Z`, `2030-03-0${day}T13:00Z`])).rows[0].pbl_id);
  });
  beforeEach(async () => {
    await db.application.query("ROLLBACK"); await cleanConsumptions();
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_id=ANY($1::bigint[])", [accounts]);
  });
  afterAll(async () => {
    try {
      if (db?.before) {
        await db.application.query("ROLLBACK"); await cleanConsumptions();
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [users]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
        if (establishmentId) await db.owner.query("DELETE FROM public.establishments WHERE est_id=$1", [establishmentId]);
        await db.verifyRestored();
      }
    } finally { await db?.close(); }
  });

  it("charges the stored historical cost to the reservation holder on the caller's connection", async () => {
    await begin(db.application);
    const reservationId = await reserve(db.application, 70);
    // A subsequent resource price must not replace the reservation's historical cost.
    await db.application.query("UPDATE public.parking_blocks SET pbl_credit_cost=1 WHERE pbl_id=$1", [blocks[0]]);
    const result = await consumeReservationCredits(db.application, reservationId);
    expect(result).toMatchObject({ operationType: "reservation_consumption", direction: "debit", amount: 70,
      balanceAfter: 30, origin: "human", reasonType: null, comment: null,
      details: { reservationId, originalConsumptionId: null, transferOperationId: null, membershipPeriodId: null } });
    expect(typeof result.id).toBe("string");
    // The service has not committed either the new reservation or its debit.
    expect((await db.owner.query("SELECT rsv_id FROM public.reservations WHERE rsv_id=$1", [reservationId])).rows).toEqual([]);
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual([]);
    await db.application.query("COMMIT");
    expect(await balances()).toEqual([30, 100]);
    expect(await movements()).toEqual([expect.objectContaining({ cmv_id: result.id, cmv_cac_id: accounts[0],
      cmv_rsv_id: reservationId, cmv_usr_responsible_id: users[0], cmv_amount: 70, cmv_balance_after: 30,
      cmv_operation_type: "reservation_consumption", cmv_direction: "debit", cmv_origin: "human" })]);
  });

  it("allows an exact-balance debit without a negative balance", async () => {
    await begin(db.application); const id = await reserve(db.application, 100);
    expect((await consumeReservationCredits(db.application, id)).balanceAfter).toBe(0);
    await db.application.query("COMMIT"); expect(await balances()).toEqual([0, 100]);
  });

  it("rejects insufficient funds before any debit and rolls back the new reservation", async () => {
    await begin(db.application); const id = await reserve(db.application, 101);
    await expect(consumeReservationCredits(db.application, id)).rejects.toBeInstanceOf(InsufficientCreditsError);
    await db.application.query("ROLLBACK");
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual([]);
    expect((await db.owner.query("SELECT rsv_id FROM public.reservations WHERE rsv_id=$1", [id])).rows).toEqual([]);
  });

  it("creates no movement and changes no balance for a free reservation", async () => {
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=0 WHERE cac_id=$1", [accounts[0]]);
    await begin(db.application); const id = await reserve(db.application, 0);
    expect(await consumeReservationCredits(db.application, id)).toBeNull();
    await db.application.query("COMMIT");
    expect(await balances()).toEqual([0, 100]); expect(await movements()).toEqual([]);
    expect((await db.owner.query("SELECT rsv_credits_spent FROM public.reservations WHERE rsv_id=$1", [id])).rows).toEqual([{ rsv_credits_spent: 0 }]);
  });

  it("rejects absent and cancelled reservations without changing credits", async () => {
    const id = await reserve(db.owner, 70);
    await db.owner.query(`UPDATE public.reservations SET rsv_status='cancelled',rsv_cancelled_at=clock_timestamp(),
      rsv_cancellation_origin='user',rsv_usr_cancelled_by_id=$2 WHERE rsv_id=$1`, [id, users[0]]);
    for (const reservationId of [id, "9223372036854775807"]) {
      await begin(db.application);
      await expect(consumeReservationCredits(db.application, reservationId)).rejects.toBeInstanceOf(InvalidCreditReservationError);
      await db.application.query("ROLLBACK");
    }
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual([]);
  });

  it("rolls back the balance and reservation after a later SQL failure in the shared transaction", async () => {
    await begin(db.application); const id = await reserve(db.application, 70);
    await consumeReservationCredits(db.application, id);
    await expect(db.application.query("SELECT 1/0")).rejects.toMatchObject({ code: "22012" });
    await db.application.query("ROLLBACK");
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual([]);
    expect((await db.owner.query("SELECT rsv_id FROM public.reservations WHERE rsv_id=$1", [id])).rows).toEqual([]);
  });

  it("uses the real uniqueness constraint to reject a second consumption and roll back its balance update", async () => {
    await begin(db.application); const id = await reserve(db.application, 30);
    const original = await consumeReservationCredits(db.application, id); await db.application.query("COMMIT");
    await begin(db.application);
    await expect(consumeReservationCredits(db.application, id)).rejects.toMatchObject({ code: "23505", constraint: "cmv_reservation_consumption_uq" });
    await db.application.query("ROLLBACK");
    expect(await balances()).toEqual([70, 100]);
    expect(await movements()).toEqual([expect.objectContaining({ cmv_id: original.id, cmv_rsv_id: id, cmv_amount: 30, cmv_balance_after: 70 })]);
  });

  it("rereads the balance after a real account lock wait and prevents two concurrent charges from overspending", async () => {
    const firstId = await reserve(db.owner, 70), secondId = await reserve(db.owner, 70, blocks[1]);
    const second = new pg.Client(db.config.app); await second.connect();
    try {
      const pid = (await second.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      await begin(db.application); await begin(second);
      await consumeReservationCredits(db.application, firstId);
      const pending = consumeReservationCredits(second, secondId).then(value => ({ value }), error => ({ error }));
      await waitForLock(pid); await db.application.query("COMMIT");
      expect((await pending).error).toBeInstanceOf(InsufficientCreditsError); await second.query("ROLLBACK");
      expect(await balances()).toEqual([30, 100]);
      expect(await movements()).toEqual([expect.objectContaining({ cmv_rsv_id: firstId, cmv_amount: 70, cmv_balance_after: 30 })]);
    } finally { await db.application.query("ROLLBACK"); await second.query("ROLLBACK"); await second.end(); }
  });

  it.each(["user", "administrative", "resource_cancellation", "account_deactivation"])("refunds historical consumption with the actual %s origin and preserves the original movement", async origin => {
    const { id, consumption } = await chargedReservation(), original = (await movements())[0];
    await begin(db.application); const actorId = await cancelFixture(db.application, id, origin);
    await db.application.query("UPDATE public.parking_blocks SET pbl_credit_cost=999 WHERE pbl_id=$1", [blocks[0]]);
    const result = await refundReservationCredits(db.application, id);
    expect(result).toMatchObject({ operationType: "reservation_refund", direction: "credit", amount: 70,
      balanceAfter: 100, origin: actorId === null ? "system" : "human",
      details: { reservationId: id, originalConsumptionId: consumption.id, transferOperationId: null, membershipPeriodId: null } });
    expect(result.id).not.toBe(consumption.id);
    expect(await balances()).toEqual([30, 100]); expect(await movements()).toEqual([original]);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [id])).rows[0].rsv_status).toBe("confirmed");
    await db.application.query("COMMIT");
    expect(await balances()).toEqual([100, 100]);
    expect(await movements()).toEqual([original, expect.objectContaining({ cmv_id: result.id, cmv_cac_id: original.cmv_cac_id,
      cmv_amount: original.cmv_amount, cmv_balance_after: 100, cmv_rsv_id: id,
      cmv_cmv_original_consumption_id: consumption.id, cmv_usr_responsible_id: actorId })]);
  });

  it("does not refund a free reservation with no consumption", async () => {
    const { id, consumption } = await chargedReservation(0); expect(consumption).toBeNull();
    await begin(db.application); await cancelFixture(db.application, id);
    expect(await refundReservationCredits(db.application, id)).toBeNull(); await db.application.query("COMMIT");
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual([]);
  });

  it("rejects a paid reservation without consumption and lets the caller roll back cancellation", async () => {
    const id = await reserve(db.owner, 70);
    await begin(db.application); await cancelFixture(db.application, id);
    await expect(refundReservationCredits(db.application, id)).rejects.toBeInstanceOf(InvalidCreditReservationError);
    await db.application.query("ROLLBACK");
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual([]);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [id])).rows[0].rsv_status).toBe("confirmed");
  });

  it("rejects a refund while the reservation is still confirmed", async () => {
    const { id } = await chargedReservation();
    await begin(db.application);
    await expect(refundReservationCredits(db.application, id)).rejects.toBeInstanceOf(InvalidCreditReservationError);
    await db.application.query("ROLLBACK"); expect(await balances()).toEqual([30, 100]);
    expect(await movements()).toHaveLength(1);
  });

  it.each(["account", "amount", "free"])("rejects an inconsistent original consumption (%s) without crediting a different account or amount", async mismatch => {
    const id = await reserve(db.owner, mismatch === "free" ? 0 : 70);
    // FK/CHECK alone allow these inconsistent fixtures; the service must reject them.
    await insertReservationConsumption(db.owner, { accountId: mismatch === "account" ? accounts[1] : accounts[0],
      userId: users[0], reservationId: id, amount: mismatch === "amount" ? 71 : 70, balanceAfter: 30 });
    const original = await movements();
    await begin(db.application); await cancelFixture(db.application, id);
    await expect(refundReservationCredits(db.application, id)).rejects.toBeInstanceOf(InvalidCreditReservationError);
    await db.application.query("ROLLBACK");
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual(original);
  });

  it("rejects a second refund using the existing unique indexes and rolls back its tentative credit", async () => {
    const { id } = await chargedReservation();
    await begin(db.application); await cancelFixture(db.application, id);
    await refundReservationCredits(db.application, id); await db.application.query("COMMIT");
    const original = await movements(); await begin(db.application);
    await expect(refundReservationCredits(db.application, id)).rejects.toMatchObject({ code: "23505" });
    await db.application.query("ROLLBACK");
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toEqual(original);
  });

  it("rolls back cancellation and refund after a later SQL failure and can recover in a new transaction", async () => {
    const { id } = await chargedReservation(), original = await movements();
    await begin(db.application); await cancelFixture(db.application, id);
    await refundReservationCredits(db.application, id);
    await expect(db.application.query("SELECT 1/0")).rejects.toMatchObject({ code: "22012" });
    await db.application.query("ROLLBACK");
    expect(await balances()).toEqual([30, 100]); expect(await movements()).toEqual(original);
    expect((await db.owner.query("SELECT rsv_status FROM public.reservations WHERE rsv_id=$1", [id])).rows[0].rsv_status).toBe("confirmed");
    await begin(db.application); await cancelFixture(db.application, id);
    await refundReservationCredits(db.application, id); await db.application.query("COMMIT");
    expect(await balances()).toEqual([100, 100]); expect(await movements()).toHaveLength(2);
  });

  it("serializes overlapping refunds for the same reservation and persists exactly one credit", async () => {
    const { id } = await chargedReservation();
    const second = new pg.Client(db.config.app); await second.connect();
    try {
      const pid = (await second.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      await begin(db.application); await cancelFixture(db.application, id); await refundReservationCredits(db.application, id);
      await begin(second);
      const pending = refundReservationCredits(second, id).then(value => ({ value }), error => ({ error }));
      await waitForLock(pid); await db.application.query("COMMIT");
      expect((await pending).error).toMatchObject({ code: "23505" }); await second.query("ROLLBACK");
      expect(await balances()).toEqual([100, 100]);
      expect((await movements()).map(row => [row.cmv_operation_type, row.cmv_amount, row.cmv_balance_after]))
        .toEqual([["reservation_consumption", 70, 30], ["reservation_refund", 70, 100]]);
    } finally { await db.application.query("ROLLBACK"); await second.query("ROLLBACK"); await second.end(); }
  });

  it("coordinates a refund with a concurrent consumption on the same account without losing updates", async () => {
    const { id } = await chargedReservation(), secondId = await reserve(db.owner, 50, blocks[1]);
    const second = new pg.Client(db.config.app); await second.connect();
    try {
      const pid = (await second.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      await begin(db.application); await cancelFixture(db.application, id); await refundReservationCredits(db.application, id);
      await begin(second);
      const pending = consumeReservationCredits(second, secondId).then(value => ({ value }), error => ({ error }));
      await waitForLock(pid); await db.application.query("COMMIT");
      expect((await pending).value).toMatchObject({ amount: 50, balanceAfter: 50 }); await second.query("COMMIT");
      expect(await balances()).toEqual([50, 100]);
      expect((await movements()).map(row => [row.cmv_operation_type, row.cmv_amount, row.cmv_balance_after]))
        .toEqual([["reservation_consumption", 70, 30], ["reservation_refund", 70, 100], ["reservation_consumption", 50, 50]]);
    } finally { await db.application.query("ROLLBACK"); await second.query("ROLLBACK"); await second.end(); }
  });
});
