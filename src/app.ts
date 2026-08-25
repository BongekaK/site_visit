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

// Define candidate paths in order of preference
const candidatePaths = [
  path.join(__dirname, '../public'),
  path.join(__dirname, 'public'),
  path.join(process.cwd(), 'public'),
  path.join(process.cwd(), 'dist/public')
];

// Dynamically resolve the static directory containing index.html
let publicPath = '';
for (const candidate of candidatePaths) {
  if (fs.existsSync(path.join(candidate, 'index.html'))) {
    publicPath = candidate;
    break;
  }
}

// Fallback to whichever directory exists if none contains index.html
if (!publicPath) {
  for (const candidate of candidatePaths) {
    if (fs.existsSync(candidate)) {
      publicPath = candidate;
      break;
    }
  }
}

// Default fallback to the first candidate path if none exist at all
if (!publicPath) {
  publicPath = candidatePaths[0];
}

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
