import app from './app';
import { getDatabase } from './db/database';

const PORT = process.env.PORT || 8080;

async function bootstrap() {
  try {
    // Initialize database and run migrations
    await getDatabase();
    console.log('Database initialized successfully and migrations run.');

    app.listen(PORT, () => {
      console.log(`Server is listening on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to bootstrap application:', error);
    process.exit(1);
  }
}

bootstrap();
