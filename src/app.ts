import express from 'express';
import cors from 'cors';
import * as path from 'path';
import * as fs from 'fs';
import visitRoutes from './routes/visitRoutes';

const app = express();

app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/visits', visitRoutes);

// Locate public/dist path robustly for both dev (ts-node) and production (dist/)
const publicPath = fs.existsSync(path.join(__dirname, 'public/dist'))
  ? path.join(__dirname, 'public/dist')
  : fs.existsSync(path.join(__dirname, '../public/dist'))
    ? path.join(__dirname, '../public/dist')
    : path.join(process.cwd(), 'public/dist');

app.use(express.static(publicPath));

// Fallback to index.html for SPA if needed (not strictly required, but friendly)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  const indexPath = path.join(publicPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Frontend asset index.html not found. Please build the frontend.');
  }
});

export default app;
