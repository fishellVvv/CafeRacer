-- I00.2: minimal fictitious integration data, not a commercial catalogue.
-- docs/05: 5.1.5, 5.1.8, 5.4.2; API-B01: active establishments only.
-- Run through minimal-demo.mjs: the caller supplies BEGIN, checks and COMMIT/ROLLBACK.
-- No fixed identities, credentials, service catalogue or changes to existing rows.
WITH inserted_establishments AS (
    INSERT INTO public.establishments (
        est_trade_name, est_address, est_active, est_description,
        est_latitude, est_longitude
    ) VALUES
        ('Demostración Álamo', 'Dirección ficticia de integración 1', TRUE,
         'Establecimiento ficticio para comprobar la consulta inicial.', 40.000000, -4.000000),
        ('Demostración Olmo', 'Dirección ficticia de integración 2', FALSE,
         NULL, NULL, NULL)
    RETURNING est_id
)
INSERT INTO public.credit_accounts (cac_est_id)
SELECT est_id FROM inserted_establishments
RETURNING cac_id, cac_est_id, cac_balance;
