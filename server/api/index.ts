import { createApp } from '../index.js';
import { connectDatabase } from '../db/client.js';

// Initialize the app
const app = createApp();

export default async function handler(req, res) {
    // Ensure database connection
    await connectDatabase();

    // Forward to Express app
    return app(req, res);
}
