import { createApp } from '../index.js';
import { connectDatabase } from '../db/client.js';

// Initialize the app
const app = createApp();

export default async function handler(req, res) {
    // Ensure database connection
    try {
        await connectDatabase();
    } catch (error) {
        console.error('Failed to connect to database during Vercel function initialization:', error);
        // We do not throw here so that the Express app can start and handle the request.
        // This ensures that CORS headers are applied even if the database is down,
        // preventing "Failed to fetch" (CORS) errors on the client.
    }

    // Forward to Express app
    return app(req, res);
}
