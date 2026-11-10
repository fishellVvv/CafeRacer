import { randomUUID } from "node:crypto";
import process from "node:process";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PostgresSandbox } from "./support/postgres-sandbox.js";
import { installTestEnvironment } from "./support/postgres-target.js";
import { insertUser } from "../src/modules/users/users.repository.js";
import { insertAuthenticatedSession } from "../src/modules/auth/auth.repository.js";
import * as usersRepository from "../src/modules/users/users.repository.js";
import * as parkingRepository from "../src/modules/parking/parking.repository.js";
import * as creditsRepository from "../src/modules/credits/credits.repository.js";
import * as creditsService from "../src/modules/credits/credits.service.js";
import * as reservationsRepository from "../src/modules/reservations/reservations.repository.js";

describe.skipIf(process.env.CAFERACER_POSTGRES_INTEGRATION !== "1")("I05.2 / R10F01–F02 / API-223–228,239 / personal confirmation with real PostgreSQL", () => {
  let db, restore, pool, confirmReservation, saveParkingBlock;
  const marker = "confirmation-" + randomUUID(), holders = new Map(), contexts = new Map(), sessions = new Map();
  const venues = [], blocks = [], accounts = [];
  const starts = ["2030-06-01T08:00:00Z", "2030-06-02T08:00:00Z"], ends = ["2030-06-01T09:00:00Z", "2030-06-02T09:00:00Z"];
  const tables = ["reservations", "credit_accounts", "credit_movements", "operation_records", "parking_blocks"];
  const target = blockId => ({ resourceType: "parking", resourceId: blockId });
  const confirm = (label = "alice", blockId = blocks[0]) => confirmReservation(contexts.get(label), sessions.get(label), target(blockId));
  const balance = async (label = "alice") => (await db.owner.query("SELECT cac_balance FROM public.credit_accounts WHERE cac_usr_id=$1", [holders.get(label)])).rows[0].cac_balance;
  const business = () => db.snapshot(tables);
  async function clearBusiness() {
    await db.owner.query("DELETE FROM public.operation_records WHERE orc_pbl_id=ANY($1::bigint[])", [blocks]);
    await db.owner.query("DELETE FROM public.credit_movements WHERE cmv_cac_id=ANY($1::bigint[])", [accounts]);
    await db.owner.query("DELETE FROM public.reservations WHERE rsv_usr_id=ANY($1::bigint[])", [[...holders.values()]]);
  }
  async function waitForLock(pid) {
    const deadline = performance.now() + 2000;
    while (performance.now() < deadline) {
      if ((await db.application.query("SELECT cardinality(pg_blocking_pids($1))>0 AS waiting", [pid])).rows[0].waiting) return;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    throw new Error("Expected PostgreSQL lock wait was not observed");
  }

  beforeAll(async () => {
    db = await new PostgresSandbox().open(); restore = installTestEnvironment(db.config.app);
    ({ pool } = await import("../src/db/pool.js"));
    ({ confirmReservation } = await import("../src/modules/reservations/reservations.service.js"));
    ({ saveParkingBlock } = await import("../src/modules/parking/parking.service.js"));
    for (let index = 0; index < 2; index++) venues.push((await db.owner.query(`INSERT INTO public.establishments
      (est_trade_name,est_address,est_active,est_latitude,est_longitude) VALUES ($1,'Fixture',true,40,-3) RETURNING est_id`, [marker])).rows[0].est_id);
    for (const label of ["alice", "bob", "manager", "admin"]) {
      const id = await insertUser(db.owner, { name: label, lastName: "Reserva", phone: "+34 000", email: `${marker}-${label}@example.test` }, "unused-fixture-hash");
      holders.set(label, id); await creditsRepository.insertUserCreditAccount(db.owner, id);
      accounts.push((await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1", [id])).rows[0].cac_id);
      sessions.set(label, `${marker}-${label}`);
    }
    for (let index = 0; index < 2; index++) blocks.push((await db.owner.query(`INSERT INTO public.parking_blocks
      (pbl_est_id,pbl_starts_at,pbl_ends_at,pbl_capacity,pbl_credit_cost,pbl_cancelled)
      VALUES ($1,$2,$3,2,70,false) RETURNING pbl_id`, [venues[0], starts[index], ends[index]])).rows[0].pbl_id);
  });
  beforeEach(async () => {
    await db.owner.query("ROLLBACK"); await db.application.query("ROLLBACK"); await clearBusiness();
    await db.owner.query("UPDATE public.establishments SET est_active=true WHERE est_id=ANY($1::bigint[])", [venues]);
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=100 WHERE cac_id=ANY($1::bigint[])", [accounts]);
    for (let index = 0; index < blocks.length; index++) await db.owner.query(`UPDATE public.parking_blocks SET
      pbl_est_id=$2,pbl_starts_at=$3,pbl_ends_at=$4,pbl_capacity=2,pbl_credit_cost=70,pbl_cancelled=false WHERE pbl_id=$1`,
    [blocks[index], venues[0], starts[index], ends[index]]);
    await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions.values()]]);
    for (const [label, id] of holders) {
      const administrativeRole = label === "admin" ? "general_administrator" : label === "manager" ? "establishment_manager" : null;
      const managedEstablishmentId = label === "manager" ? venues[0] : null;
      await db.owner.query("UPDATE public.users SET usr_active=true,usr_administrative_role=$2,usr_est_managed_id=$3 WHERE usr_id=$1", [id, administrativeRole, managedEstablishmentId]);
      const user = { id, name: label, administrativeRole, managedEstablishmentId }, now = Date.now(); contexts.set(label, user);
      await insertAuthenticatedSession(db.owner, sessions.get(label), { user, createdAt: now, authenticatedAt: now, lastActivityAt: now,
        cookie: { expires: new Date(now + 3600000).toISOString() } });
    }
  });
  afterAll(async () => {
    try {
      await pool?.end();
      if (db?.before) {
        await db.owner.query("ROLLBACK"); await clearBusiness();
        await db.owner.query("DELETE FROM public.http_sessions WHERE sid=ANY($1::varchar[])", [[...sessions.values()]]);
        await db.owner.query("DELETE FROM public.credit_accounts WHERE cac_id=ANY($1::bigint[])", [accounts]);
        await db.owner.query("DELETE FROM public.parking_blocks WHERE pbl_id=ANY($1::bigint[])", [blocks]);
        await db.owner.query("DELETE FROM public.users WHERE usr_id=ANY($1::bigint[])", [[...holders.values()]]);
        await db.owner.query("DELETE FROM public.establishments WHERE est_id=ANY($1::bigint[])", [venues]);
        await db.verifyRestored();
      }
    } finally { restore?.(); await db?.close(); }
  });

  it.each([0, 70, 100])("confirms exactly one owned place and its %i credit consumption in one transaction, without membership", async amount => {
    await db.owner.query("UPDATE public.parking_blocks SET pbl_credit_cost=$1 WHERE pbl_id=$2", [amount, blocks[0]]);
    const reservation = await confirm();
    expect(reservation).toMatchObject({ rsv_id: expect.any(String), rsv_usr_id: holders.get("alice"), rsv_pbl_id: blocks[0],
      rsv_evt_id: null, rsv_ord_id: null, rsv_est_historical_id: venues[0], rsv_status: "confirmed", rsv_credits_spent: amount,
      rsv_cancelled_at: null, rsv_cancellation_origin: null });
    expect(reservation.rsv_confirmed_at).toBeInstanceOf(Date); expect(await balance()).toBe(100 - amount);
    const movements = (await db.owner.query("SELECT * FROM public.credit_movements ORDER BY cmv_id")).rows;
    expect(movements).toHaveLength(amount ? 1 : 0);
    if (amount) expect(movements[0]).toMatchObject({ cmv_rsv_id: reservation.rsv_id, cmv_amount: amount, cmv_balance_after: 100 - amount,
      cmv_usr_responsible_id: holders.get("alice"), cmv_operation_type: "reservation_consumption", cmv_direction: "debit" });
    expect((await parkingRepository.findParkingBlock(venues[0], blocks[0])).confirmed).toBe(1);
    expect((await business()).data.operation_records.count).toBe(0);
  });

  it.each(["manager", "admin"])("treats %s as the personal holder and accepts no third-party or caller-supplied business values", async label => {
    const before = await business();
    for (const addition of [{ userId: holders.get("bob") }, { creditCost: 0 }, { capacity: 2 }, { status: "confirmed" }]) {
      await expect(confirmReservation(contexts.get(label), sessions.get(label), { ...target(blocks[0]), ...addition })).rejects.toMatchObject({ reason: "invalidInput" });
    }
    expect(await business()).toEqual(before);
    const reservation = await confirm(label); expect(reservation.rsv_usr_id).toBe(holders.get(label));
    expect(await balance(label)).toBe(30); expect(await balance("bob")).toBe(100);
  });

  it("rejects insufficient balance without a confirmed reservation, debit or lost place", async () => {
    await db.owner.query("UPDATE public.credit_accounts SET cac_balance=69 WHERE cac_usr_id=$1", [holders.get("alice")]);
    const before = await business();
    await expect(confirm()).rejects.toBeInstanceOf(creditsService.InsufficientCreditsError);
    expect(await business()).toEqual(before);
  });

  it("requires a current authenticated session and active holder even for a missing resource", async () => {
    const before = await business();
    await expect(confirmReservation(null, sessions.get("alice"), target(blocks[0]))).rejects.toMatchObject({ reason: "authentication" });
    await expect(confirmReservation(contexts.get("alice"), sessions.get("bob"), target("9223372036854775807"))).rejects.toMatchObject({ reason: "authentication" });
    await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [holders.get("alice")]);
    await expect(confirm()).rejects.toMatchObject({ reason: "forbidden" });
    expect(await business()).toEqual(before);
  });

  it.each(["missing", "inactive", "cancelled", "started"])("rejects a %s resource without effects", async state => {
    if (state === "inactive") await db.owner.query("UPDATE public.establishments SET est_active=false WHERE est_id=$1", [venues[0]]);
    if (state === "cancelled") await db.owner.query("UPDATE public.parking_blocks SET pbl_cancelled=true WHERE pbl_id=$1", [blocks[0]]);
    if (state === "started") await db.owner.query("UPDATE public.parking_blocks SET pbl_starts_at=clock_timestamp() WHERE pbl_id=$1", [blocks[0]]);
    const before = await business();
    await expect(confirm("alice", state === "missing" ? "9223372036854775807" : blocks[0])).rejects.toMatchObject({ reason: state === "missing" ? "notFound" : "unavailable" });
    expect(await business()).toEqual(before);
  });

  it("permits a new independent reservation after cancelled history without occupying or charging that history", async () => {
    // Persisted history fixture only; cancellation remains outside this unit.
    const previous = (await db.owner.query(`INSERT INTO public.reservations
      (rsv_usr_id,rsv_pbl_id,rsv_est_historical_id,rsv_confirmed_at,rsv_status,rsv_credits_spent,rsv_cancelled_at,rsv_cancellation_origin)
      VALUES ($1,$2,$3,'2026-01-01T00:00Z','cancelled',0,'2026-01-02T00:00Z','resource_cancellation') RETURNING *`,
    [holders.get("alice"), blocks[0], venues[0]])).rows[0];
    const result = await confirm(); expect(result.rsv_id).not.toBe(previous.rsv_id); expect(await balance()).toBe(30);
    expect((await db.owner.query("SELECT * FROM public.reservations WHERE rsv_id=$1", [previous.rsv_id])).rows).toEqual([previous]);
  });

  it("serializes two different holders competing for the last place on independent connections", async () => {
    await db.owner.query("UPDATE public.parking_blocks SET pbl_capacity=1 WHERE pbl_id=$1", [blocks[0]]);
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservationsRepository.insertParkingReservation, lock = parkingRepository.lockParkingBlock;
    vi.spyOn(reservationsRepository, "insertParkingReservation").mockImplementationOnce(async (...args) => {
      const reservation = await insert(...args); held.resolve(); await release.promise; return reservation;
    });
    let calls = 0;
    vi.spyOn(parkingRepository, "lockParkingBlock").mockImplementation(async (...args) => {
      if (++calls === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    const one = confirm(), result = one.then(value => ({ value }), error => ({ error })); let two;
    try { await held.promise; two = confirm("bob").then(value => ({ value }), error => ({ error })); await waitForLock(await waiting.promise); }
    finally { release.resolve(); }
    expect((await result).value.rsv_usr_id).toBe(holders.get("alice")); expect((await two).error).toMatchObject({ reason: "full" });
    expect(await balance()).toBe(30); expect(await balance("bob")).toBe(100);
    expect((await business()).data.reservations.count).toBe(1); expect((await business()).data.credit_movements.count).toBe(1);
  });

  it("serializes repeated confirmations from the same holder and never charges a duplicate", async () => {
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservationsRepository.insertParkingReservation, lock = usersRepository.lockAdministrationUsers;
    vi.spyOn(reservationsRepository, "insertParkingReservation").mockImplementationOnce(async (...args) => {
      const reservation = await insert(...args); held.resolve(); await release.promise; return reservation;
    });
    let calls = 0;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementation(async (...args) => {
      if (++calls === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid);
      return lock(...args);
    });
    const one = confirm(), result = one.then(value => ({ value }), error => ({ error })); let two;
    try { await held.promise; two = confirm().then(value => ({ value }), error => ({ error })); await waitForLock(await waiting.promise); }
    finally { release.resolve(); }
    expect((await result).value.rsv_id).toBeDefined(); expect((await two).error).toMatchObject({ reason: "duplicate" });
    await expect(confirm()).rejects.toMatchObject({ reason: "duplicate" });
    expect(await balance()).toBe(30); expect((await business()).data.credit_movements.count).toBe(1);
  });

  it("uses the updated resource price after a real block lock wait", async () => {
    const waiting = Promise.withResolvers(), lock = parkingRepository.lockParkingBlock;
    vi.spyOn(parkingRepository, "lockParkingBlock").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    await db.owner.query("BEGIN"); await db.owner.query("SELECT pbl_id FROM public.parking_blocks WHERE pbl_id=$1 FOR UPDATE", [blocks[0]]);
    const result = confirm().then(value => ({ value }), error => ({ error }));
    try {
      await waitForLock(await waiting.promise);
      await db.owner.query("UPDATE public.parking_blocks SET pbl_credit_cost=80 WHERE pbl_id=$1", [blocks[0]]); await db.owner.query("COMMIT");
    } finally { await db.owner.query("ROLLBACK"); }
    expect((await result).value.rsv_credits_spent).toBe(80); expect(await balance()).toBe(20);
  });

  it("revalidates holder activity after waiting for its root lock", async () => {
    const waiting = Promise.withResolvers(), lock = usersRepository.lockAdministrationUsers;
    vi.spyOn(usersRepository, "lockAdministrationUsers").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    await db.owner.query("BEGIN"); await db.owner.query("SELECT usr_id FROM public.users WHERE usr_id=$1 FOR UPDATE", [holders.get("alice")]);
    const result = confirm().then(value => ({ value }), error => ({ error }));
    try {
      await waitForLock(await waiting.promise);
      await db.owner.query("UPDATE public.users SET usr_active=false WHERE usr_id=$1", [holders.get("alice")]); await db.owner.query("COMMIT");
    } finally { await db.owner.query("ROLLBACK"); }
    expect((await result).error).toMatchObject({ reason: "forbidden" }); expect(await balance()).toBe(100);
    expect((await business()).data.reservations.count).toBe(0);
  });

  it("restarts discovery after administrative reassignment, preserving the current establishment and cost", async () => {
    const found = Promise.withResolvers(), release = Promise.withResolvers(), discover = parkingRepository.findParkingBlockEstablishment;
    vi.spyOn(parkingRepository, "findParkingBlockEstablishment").mockImplementationOnce(async (...args) => {
      const id = await discover(...args); found.resolve(); await release.promise; return id;
    });
    const result = confirm().then(value => ({ value }), error => ({ error }));
    try {
      await found.promise;
      await saveParkingBlock(contexts.get("admin"), sessions.get("admin"), venues[0], { establishmentId: venues[1], creditCost: 80 }, blocks[0]);
    } finally { release.resolve(); }
    expect((await result).value).toMatchObject({ rsv_est_historical_id: venues[1], rsv_credits_spent: 80 }); expect(await balance()).toBe(20);
  });

  it("prevents the existing parking editor from reducing capacity below concurrently confirmed reservations", async () => {
    await confirm("bob");
    const held = Promise.withResolvers(), release = Promise.withResolvers(), waiting = Promise.withResolvers();
    const insert = reservationsRepository.insertParkingReservation, lock = parkingRepository.lockParkingBlock;
    vi.spyOn(reservationsRepository, "insertParkingReservation").mockImplementationOnce(async (...args) => {
      const reservation = await insert(...args); held.resolve(); await release.promise; return reservation;
    });
    let calls = 0;
    vi.spyOn(parkingRepository, "lockParkingBlock").mockImplementation(async (...args) => {
      if (++calls === 2) waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    const confirmation = confirm().then(value => ({ value }), error => ({ error })); let editing;
    try {
      await held.promise;
      editing = saveParkingBlock(contexts.get("admin"), sessions.get("admin"), venues[0], { capacity: 1 }, blocks[0]).then(value => ({ value }), error => ({ error }));
      await waitForLock(await waiting.promise);
    } finally { release.resolve(); }
    expect((await confirmation).value.rsv_id).toBeDefined(); expect((await editing).error).toMatchObject({ reason: "conflict" });
    expect((await parkingRepository.findParkingBlock(venues[0], blocks[0])).pbl_capacity).toBe(2);
  });

  it("rechecks the deadline after waiting for the credit account instead of trusting the earlier availability", async () => {
    await db.owner.query("UPDATE public.parking_blocks SET pbl_starts_at=clock_timestamp()+interval '2 seconds' WHERE pbl_id=$1", [blocks[0]]);
    const waiting = Promise.withResolvers(), lock = creditsRepository.lockPersonalCreditAccount;
    vi.spyOn(creditsRepository, "lockPersonalCreditAccount").mockImplementationOnce(async (...args) => {
      waiting.resolve((await args[0].query("SELECT pg_backend_pid() AS pid")).rows[0].pid); return lock(...args);
    });
    await db.owner.query("BEGIN"); await db.owner.query("SELECT cac_id FROM public.credit_accounts WHERE cac_usr_id=$1 FOR UPDATE", [holders.get("alice")]);
    const result = confirm().then(value => ({ value }), error => ({ error }));
    try {
      await waitForLock(await waiting.promise);
      await db.owner.query(`SELECT pg_sleep(GREATEST(0,EXTRACT(epoch FROM (pbl_starts_at-clock_timestamp())))+0.02)
        FROM public.parking_blocks WHERE pbl_id=$1`, [blocks[0]]);
      await db.owner.query("COMMIT");
    } finally { await db.owner.query("ROLLBACK"); }
    expect((await result).error).toMatchObject({ reason: "unavailable" }); expect(await balance()).toBe(100);
    expect((await business()).data.reservations.count).toBe(0);
  });

  it.each(["consumption", "finalCheck"])("rolls back reservation, debit and balance after a controlled %s failure following real SQL effects", async stage => {
    const before = await business();
    if (stage === "consumption") {
      const insert = creditsRepository.insertReservationConsumption;
      vi.spyOn(creditsRepository, "insertReservationConsumption").mockImplementationOnce(async (...args) => { await insert(...args); throw new Error("Controlled failure after real debit"); });
    } else {
      const check = reservationsRepository.parkingReservationIsOpen;
      vi.spyOn(reservationsRepository, "parkingReservationIsOpen").mockImplementationOnce(async (...args) => { await check(...args); throw new Error("Controlled failure after consumption"); });
    }
    await expect(confirm()).rejects.toThrow(/Controlled failure/u); expect(await business()).toEqual(before);
  });
});
