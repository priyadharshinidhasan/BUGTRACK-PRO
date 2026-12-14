process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.UPLOAD_DIR = 'uploads';
// Use a locally installed mongod if MONGOMS_SYSTEM_BINARY is exported; otherwise mongodb-memory-server downloads one.
