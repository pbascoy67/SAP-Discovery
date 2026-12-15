import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

const app = createApp();

app.listen(PORT, HOST, () => {
  console.log(`FDE SAP Discovery Intelligence 1.0 escuchando en http://${HOST}:${PORT}`);
});
