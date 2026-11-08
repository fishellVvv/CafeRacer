// Persist through the native Session API using the transaction's repository writer.
export async function saveSession(req, write) {
  const store = req.sessionStore;
  req.sessionStore = { set: (sid, session, done) => { write(sid, session).then(() => done(), done); } };
  try { await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve())); }
  finally { req.sessionStore = store; }
}

export async function regenerateSession(req, remove) {
  const store = req.sessionStore, adapter = Object.create(store);
  // Native regeneration keeps its cookie/SID generation; deletion uses the same transaction.
  adapter.destroy = (sid, done) => { remove(sid).then(() => done(), done); };
  req.sessionStore = adapter;
  try { await new Promise((resolve, reject) => req.session.regenerate(error => error ? reject(error) : resolve())); }
  finally { req.sessionStore = store; }
}
