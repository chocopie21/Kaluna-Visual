import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'portfolio-api-middleware',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          // Check if request is an API request (same-origin dev server only; no wildcard CORS)
          if (!req.url || !req.url.startsWith('/api/')) {
            return next();
          }

          const MAX_BODY_BYTES = 110 * 1024 * 1024; // 110 MB cap for local video uploads
          const uploadDir = path.resolve(process.cwd(), 'public/uploads');

          const sendJson = (statusCode, payload) => {
            res.statusCode = statusCode;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(payload));
          };

          const sendError = (err) => {
            const status = err && err.statusCode ? err.statusCode : 500;
            sendJson(status, { error: err?.message || 'Internal Server Error' });
          };

          const resolveUploadPath = (relativeFile) => {
            if (!relativeFile || typeof relativeFile !== 'string') return null;
            const resolved = path.resolve(uploadDir, relativeFile);
            if (!resolved.startsWith(uploadDir + path.sep)) return null;
            return resolved;
          };

          const extractUploadKey = (value) => {
            const raw = typeof value === 'string' ? value : value?.url;
            if (!raw || typeof raw !== 'string') return null;
            const clean = raw.split('?')[0].split('#')[0].replace(/^\/+/, '');
            if (!clean.startsWith('uploads/')) return null;
            const rel = clean.slice('uploads/'.length);
            return rel && !rel.includes('..') ? rel : null;
          };

          const collectProjectUploadKeys = (proj) => {
            const keys = new Set();
            if (!proj || typeof proj !== 'object') return keys;
            for (const candidate of [proj.mediaUrl, proj.poster]) {
              const key = extractUploadKey(candidate);
              if (key) keys.add(key);
            }
            if (Array.isArray(proj.gallery)) {
              for (const item of proj.gallery) {
                const key = extractUploadKey(item);
                if (key) keys.add(key);
              }
            }
            return keys;
          };

          // Helper to parse JSON body with strict byte cap
          const getRequestBody = () => {
            return new Promise((resolve, reject) => {
              const chunks = [];
              let totalBytes = 0;
              let aborted = false;

              req.on('data', chunk => {
                if (aborted) return;
                totalBytes += chunk.length;
                if (totalBytes > MAX_BODY_BYTES) {
                  aborted = true;
                  const err = new Error('Payload too large');
                  err.statusCode = 413;
                  reject(err);
                  req.resume();
                  return;
                }
                chunks.push(chunk);
              });

              req.on('end', () => {
                if (aborted) return;
                try {
                  const raw = Buffer.concat(chunks).toString('utf8');
                  resolve(raw ? JSON.parse(raw) : {});
                } catch {
                  const err = new Error('Invalid JSON body');
                  err.statusCode = 400;
                  reject(err);
                }
              });

              req.on('error', err => {
                if (!aborted) reject(err);
              });
            });
          };

          // API Endpoints
          if (req.url === '/api/upload' && req.method === 'POST') {
            getRequestBody()
              .then(body => {
                const { name, data } = body;
                if (typeof name !== 'string' || typeof data !== 'string' || !name.trim() || !data) {
                  sendJson(400, { error: 'Missing name or data' });
                  return;
                }

                // Extract base64 data (Format: data:image/jpeg;base64,/9j/...)
                const base64Data = data.split(';base64,').pop();
                const buffer = Buffer.from(base64Data, 'base64');

                if (!fs.existsSync(uploadDir)) {
                  fs.mkdirSync(uploadDir, { recursive: true });
                }

                // Sanitize basename and enforce uploadDir containment
                const baseName = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
                const safeName = baseName && baseName !== '.' && baseName !== '..' ? baseName : 'upload.bin';
                const filename = `${Date.now()}_${safeName}`;
                const filepath = resolveUploadPath(filename);

                if (!filepath) {
                  sendJson(400, { error: 'Invalid upload filename' });
                  return;
                }

                fs.writeFileSync(filepath, buffer);
                sendJson(200, { url: `/uploads/${filename}` });
              })
              .catch(sendError);
            return;
          }

          if (req.url === '/api/projects' && req.method === 'POST') {
            getRequestBody()
              .then(body => {
                const dataPath = path.resolve(process.cwd(), 'public/data.json');
                let projects = [];

                if (fs.existsSync(dataPath)) {
                  const fileContent = fs.readFileSync(dataPath, 'utf8');
                  projects = JSON.parse(fileContent);
                }

                let savedProject = { ...body };

                // Handle edit vs create
                const projectIndex = projects.findIndex(p => p.id === body.id);
                if (projectIndex > -1) {
                  projects[projectIndex] = { ...projects[projectIndex], ...body };
                  savedProject = projects[projectIndex];
                } else {
                  const newProject = {
                    id: Date.now().toString(),
                    ...body
                  };
                  projects.unshift(newProject);
                  savedProject = newProject;
                }

                fs.writeFileSync(dataPath, JSON.stringify(projects, null, 2), 'utf8');
                sendJson(200, { success: true, project: savedProject });
              })
              .catch(sendError);
            return;
          }

          if (req.url === '/api/projects/delete' && req.method === 'POST') {
            getRequestBody()
              .then(body => {
                const { id } = body;
                if (!id) {
                  sendJson(400, { error: 'Missing project id' });
                  return;
                }

                const dataPath = path.resolve(process.cwd(), 'public/data.json');
                if (fs.existsSync(dataPath)) {
                  const fileContent = fs.readFileSync(dataPath, 'utf8');
                  const projects = JSON.parse(fileContent);
                  const projectToDelete = projects.find(p => p.id === id);
                  const remainingProjects = projects.filter(p => p.id !== id);

                  if (projectToDelete) {
                    // Preserve any upload file still referenced by another project
                    const stillReferenced = new Set();
                    for (const proj of remainingProjects) {
                      for (const key of collectProjectUploadKeys(proj)) {
                        stillReferenced.add(key);
                      }
                    }

                    for (const key of collectProjectUploadKeys(projectToDelete)) {
                      if (stillReferenced.has(key)) continue;
                      const localPath = resolveUploadPath(key);
                      if (localPath && fs.existsSync(localPath)) {
                        try {
                          fs.unlinkSync(localPath);
                        } catch (e) {
                          console.error('Failed to delete media file', e);
                        }
                      }
                    }
                  }

                  fs.writeFileSync(dataPath, JSON.stringify(remainingProjects, null, 2), 'utf8');
                }

                sendJson(200, { success: true });
              })
              .catch(sendError);
            return;
          }

          if (req.url === '/api/projects/reorder' && req.method === 'POST') {
            getRequestBody()
              .then(body => {
                const dataPath = path.resolve(process.cwd(), 'public/data.json');
                if (Array.isArray(body)) {
                  fs.writeFileSync(dataPath, JSON.stringify(body, null, 2), 'utf8');
                  sendJson(200, { success: true });
                } else {
                  sendJson(400, { error: 'Body must be a JSON array' });
                }
              })
              .catch(sendError);
            return;
          }

          if (req.url === '/api/analytics' && req.method === 'GET') {
            try {
              const analyticsPath = path.resolve(process.cwd(), 'public/analytics.json');
              if (fs.existsSync(analyticsPath)) {
                const fileContent = fs.readFileSync(analyticsPath, 'utf8');
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(fileContent || '{}');
              } else {
                sendJson(200, {});
              }
            } catch (err) {
              sendError(err);
            }
            return;
          }

          if (req.url === '/api/analytics' && req.method === 'POST') {
            getRequestBody()
              .then(body => {
                const analyticsPath = path.resolve(process.cwd(), 'public/analytics.json');
                fs.writeFileSync(analyticsPath, JSON.stringify(body, null, 2), 'utf8');
                sendJson(200, { success: true });
              })
              .catch(sendError);
            return;
          }

          // Default fallback
          res.statusCode = 404;
          res.end('Not Found');
        });
      }
    }
  ],
  assetsInclude: ['**/*.glb']
});
