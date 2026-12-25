import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(root = __dirname){
  const app = express();
  for (const directory of ['css', 'js', 'assets/sprites']) {
    app.use('/' + directory, express.static(path.join(root, directory), { dotfiles: 'ignore', index: false }));
  }
  app.get(['/', '/index.html'], (req, res) => {
    res.sendFile(path.join(root, 'index.html'));
  });
  app.get('/favicon.ico', (req, res) => res.sendStatus(204));
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  const host = '0.0.0.0';
  const root = process.env.GAME_ROOT && path.resolve(process.env.GAME_ROOT);
  createApp(root).listen(port, host, () => {
    console.log(`Hollow Meridian listening on http://${host}:${port}`);
  });
}
