# PURELIS Botanicals

Production-oriented ecommerce storefront and admin console for PURELIS.

## Architecture

- `frontend/` contains the existing React/Vite storefront and admin UI.
- `backend/` contains the Express API, Drizzle schema, PostgreSQL services, session authentication, Stripe integration, email route, and product-file storage.
- `products_data/{productId}/` contains backend-managed product image files served through `/files/...`.
- `frontend/src/services/queryClient.ts` is the single HTTP request boundary. It reads `VITE_API_ORIGIN` and `VITE_API_BASE_PATH`, includes the session cookie, and emits global success/error toast events.

## Development

1. Configure the environment values from `.env.example`. `DATABASE_URL` is required.
2. The Stripe Replit integration must be connected for payment intents and webhook synchronization.
3. Apply the schema and seed the imported catalog:

   ```bash
   npm run db:push -- --force
   npm run db:seed
   npm run db:sync-images
   ```

4. Start the combined API/static server with `npm start`, or use the configured Replit workflow.

The development database seed includes the imported catalog and demo accounts. Set `VITE_ADMIN_EMAIL` and `VITE_ADMIN_PASSWORD` before seeding if different credentials are required; never commit real credentials.