process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
process.env.BCRYPT_ROUNDS = '4';
process.env.EXPOSE_RESET_TOKEN = 'true';

export async function startServer() {
  const { createApp } = await import('../app.js');
  const server = await new Promise((resolve) => { const s = createApp().listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, { token, body } = {}) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json().catch(() => ({}));
    return { ...json, status: res.status };
  };
  return { server, call, close: () => new Promise((r) => server.close(r)) };
}

/** Real DB for integration tests: TEST_MONGODB_URI if given, otherwise an in-memory replica set (transactions enabled). */
export async function startDb() {
  const { connectDB } = await import('../config/db.js');
  if (process.env.TEST_MONGODB_URI) {
    await connectDB(process.env.TEST_MONGODB_URI);
    return { stop: async () => (await import('mongoose')).default.disconnect() };
  }
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDB(repl.getUri());
  return { stop: async () => { (await import('mongoose')).default.disconnect(); await repl.stop(); } };
}
