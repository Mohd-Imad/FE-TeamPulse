import mongoose from 'mongoose';

function normalizeMongoUri(raw) {
  let uri = String(raw || '').trim();
  if (
    (uri.startsWith('"') && uri.endsWith('"')) ||
    (uri.startsWith("'") && uri.endsWith("'"))
  ) {
    uri = uri.slice(1, -1).trim();
  }
  return uri;
}

function buildConnectOptions(uri) {
  const options = {};
  try {
    const parsed = new URL(uri);
    const hasDbInPath = Boolean(parsed.pathname && parsed.pathname !== '/');
    if (!hasDbInPath) {
      options.dbName = process.env.MONGODB_DB || 'teampulse';
      if (parsed.username && !parsed.searchParams.has('authSource')) {
        options.authSource = 'admin';
      }
    }
  } catch {
    // Multi-host connection strings may not parse via WHATWG URL; pass through to mongoose.
  }
  return options;
}

export async function connectDb() {
  const candidates = [
    ['MONGODB_URI', normalizeMongoUri(process.env.MONGODB_URI)],
    ['MONGO_URL', normalizeMongoUri(process.env.MONGO_URL)],
  ];
  const matched = candidates.find(([, val]) => val.length > 0);
  const sourceVar = matched ? matched[0] : 'default';
  const uri = matched ? matched[1] : 'mongodb://127.0.0.1:27017/teampulse';

  if (!/^mongodb(?:\+srv)?:\/\//i.test(uri)) {
    const preview = uri.includes('://')
      ? `${uri.slice(0, uri.indexOf('://') + 3)}...`
      : uri.slice(0, 24);
    throw new Error(
      `Invalid ${sourceVar} (length=${uri.length}, starts with ${JSON.stringify(preview)}). Expected "mongodb://" or "mongodb+srv://".`
    );
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, buildConnectOptions(uri));
  return mongoose.connection;
}
