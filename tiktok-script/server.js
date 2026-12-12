const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { URL, URLSearchParams } = require('node:url');

loadEnvFile();

const PORT = Number(process.env.PORT || 3000);
const CLIENT_KEY = process.env.TIKTOK_CLIENT_KEY;
const CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET;
const REDIRECT_URI = process.env.TIKTOK_REDIRECT_URI || `http://localhost:${PORT}/auth/tiktok/callback`;
const TIKTOK_HANDLE = process.env.TIKTOK_USER_HANDLE || '@479ftpv';
const TOKEN_FILE = path.join(__dirname, 'data', 'tiktok-token.json');
const PUBLIC_DIR = __dirname;
const tokenState = new Map();
let cache = { expiresAt: 0, videos: [] };

function loadEnvFile() {
  try {
    const contents = require('node:fs').readFileSync(path.join(__dirname, '.env'), 'utf8');
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([^#=]+?)\s*=\s*(.*?)\s*$/);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function json(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function readToken() {
  try {
    return JSON.parse(await fs.readFile(TOKEN_FILE, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function saveToken(token) {
  await fs.mkdir(path.dirname(TOKEN_FILE), { recursive: true });
  await fs.writeFile(TOKEN_FILE, JSON.stringify(token, null, 2), { mode: 0o600 });
}

async function tiktokRequest(endpoint, options = {}) {
  const response = await fetch(`https://open.tiktokapis.com${endpoint}`, options);
  const body = await response.json();
  if (!response.ok || body.error?.code && body.error.code !== 'ok') {
    throw new Error(body.error?.message || `TikTok API respondió con ${response.status}`);
  }
  return body;
}

async function exchangeCode(code) {
  const body = new URLSearchParams({
    client_key: CLIENT_KEY,
    client_secret: CLIENT_SECRET,
    code,
    grant_type: 'authorization_code',
    redirect_uri: REDIRECT_URI
  });
  return tiktokRequest('/v2/oauth/token/', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body
  });
}

async function refreshAccessToken(token) {
  const body = new URLSearchParams({
    client_key: CLIENT_KEY,
    client_secret: CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: token.refresh_token
  });
  const refreshed = await tiktokRequest('/v2/oauth/token/', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body
  });
  const nextToken = { ...token, ...refreshed, saved_at: Date.now() };
  await saveToken(nextToken);
  return nextToken;
}

async function getValidToken() {
  let token = await readToken();
  if (!token) return null;
  const expiresAt = token.saved_at + (Number(token.expires_in || 0) * 1000);
  if (Date.now() > expiresAt - 60_000 && token.refresh_token) token = await refreshAccessToken(token);
  return token;
}

async function getVideos() {
  const token = await getValidToken();
  if (!token) {
    const error = new Error('La cuenta aún no ha autorizado esta aplicación.');
    error.statusCode = 401;
    throw error;
  }

  const fields = [
    'id',
    'create_time',
    'cover_image_url',
    'share_url',
    'title',
    'video_description',
    'embed_link'
  ].join(',');
  const data = await tiktokRequest(`/v2/video/list/?fields=${encodeURIComponent(fields)}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token.access_token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ max_count: 20 })
  });

  return (data.data?.videos || []).map((video) => ({
    url: video.share_url,
    embedUrl: video.embed_link,
    image: video.cover_image_url,
    description: video.title || video.video_description || '',
    author: TIKTOK_HANDLE,
    date: video.create_time
      ? new Date(Number(video.create_time) * 1000).toLocaleDateString('es', {
          day: 'numeric',
          month: 'long'
        })
      : '',
    cta: 'Ver video'
  }));
}

async function serveStatic(request, response) {
  const requestedPath = new URL(request.url, `http://${request.headers.host}`).pathname;
  const relativePath = requestedPath === '/' ? 'index.html' : requestedPath.slice(1);
  if (relativePath.startsWith('.') || relativePath.startsWith('data/')) {
    return json(response, 403, { error: 'Forbidden' });
  }
  const filePath = path.resolve(PUBLIC_DIR, relativePath);
  if (!filePath.startsWith(path.resolve(PUBLIC_DIR))) return json(response, 403, { error: 'Forbidden' });

  try {
    const content = await fs.readFile(filePath);
    const extension = path.extname(filePath);
    const contentType = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8'
    }[extension] || 'application/octet-stream';
    response.writeHead(200, { 'content-type': contentType });
    response.end(content);
  } catch (error) {
    if (error.code === 'ENOENT') return json(response, 404, { error: 'Not found' });
    response.writeHead(500);
    response.end('Internal server error');
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === '/auth/tiktok') {
    if (!CLIENT_KEY) return json(response, 500, { error: 'Falta TIKTOK_CLIENT_KEY en .env' });
    const state = crypto.randomBytes(24).toString('hex');
    tokenState.set(state, Date.now() + 10 * 60 * 1000);
    const authorizeUrl = new URL('https://www.tiktok.com/v2/auth/authorize/');
    authorizeUrl.search = new URLSearchParams({
      client_key: CLIENT_KEY,
      response_type: 'code',
      scope: 'user.info.basic,video.list',
      redirect_uri: REDIRECT_URI,
      state
    });
    response.writeHead(302, { location: authorizeUrl.toString() });
    return response.end();
  }

  if (url.pathname === '/auth/tiktok/callback') {
    const stateExpiry = tokenState.get(url.searchParams.get('state'));
    if (!stateExpiry || stateExpiry < Date.now()) return json(response, 400, { error: 'OAuth state inválido o expirado.' });
    tokenState.delete(url.searchParams.get('state'));
    if (url.searchParams.get('error')) return json(response, 400, { error: url.searchParams.get('error_description') || 'Autorización cancelada.' });

    try {
      await saveToken({ ...(await exchangeCode(url.searchParams.get('code'))), saved_at: Date.now() });
      cache = { expiresAt: 0, videos: [] };
      response.writeHead(302, { location: '/' });
      return response.end();
    } catch (error) {
      return json(response, 502, { error: error.message });
    }
  }

  if (url.pathname === '/api/tiktok/videos') {
    try {
      if (cache.expiresAt > Date.now()) return json(response, 200, { videos: cache.videos, account: TIKTOK_HANDLE });
      const videos = await getVideos();
      cache = { expiresAt: Date.now() + 5 * 60 * 1000, videos };
      return json(response, 200, { videos, account: TIKTOK_HANDLE });
    } catch (error) {
      return json(response, error.statusCode || 502, { error: error.message, setupRequired: error.statusCode === 401 });
    }
  }

  return serveStatic(request, response);
});

server.listen(PORT, () => {
  console.log(`TikTok Feed: http://localhost:${PORT}`);
});
