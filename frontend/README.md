# Frontend

FairPrice Chefs SPM Frontend - Built with React, TypeScript, and Vite.

## 🚀 Quick Start

### 1. Install Dependencies

```bash
bun install 
```

or

```bash
bun i 
```

### 2. Configure Environment Variables

Create a `.env.local` file in the `frontend/` directory:

```bash
cp .env.local.example .env.local
```

**Required Configuration:**

Open `.env.local` and fill in the following values:

- **`VITE_SUPABASE_URL`**: Your Supabase project URL (e.g., `https://your-project.supabase.co`)
- **`VITE_SUPABASE_ANON_KEY`**: Your Supabase anonymous/public key
- **`SUPABASE_SERVICE_KEY`**: Your Supabase service role key (for admin operations)

You can find these values in your Supabase project dashboard under **Settings → API**.

> ⚠️ **Important**: Never commit `.env.local` to version control. It's already in `.gitignore`.

### 3. Run Development Server

```bash
bun run dev
```

The app will be available at [http://localhost:5173](http://localhost:5173)

---

## 🧪 Testing

### Recommended: Run E2E Tests with Database Backup

To avoid flooding the production database with test data, use the backup/restore scripts:

**Mac/Linux:**

```bash
cd ../ci
chmod -x e2e-with-backup.sh # ensure permissions first
./e2e-with-backup.sh
```

**Windows (PowerShell):**

```powershell
cd ../ci
.\e2e-with-backup.ps1
```

These scripts will:


1. 📦 Backup the MongoDB database
2. 🧪 Run all E2E tests
3. 🔄 Restore the database to its original state

> **Note**: Make sure your backend services are running (`docker-compose up -d`) and the frontend dev server is running on port 5173.

---

### Manual Testing (Advanced)

If you need more control over test execution:

```bash
# Run all tests
bunx playwright test

# Run specific test file
bunx playwright test playwright/tests/task-lifecycle.spec.ts

# Run in headed mode (see browser)
bunx playwright test --headed

# Run specific browser
bunx playwright test --project=chromium

# Debug mode with Playwright Inspector
bunx playwright test --debug

# Generate tests with Codegen
bunx playwright codegen http://localhost:5173
```

**View test reports:**

```bash
bunx playwright show-report playwright/reports
```


> ⚠️ **Warning**: Manual test runs do NOT backup/restore the database. You may need to manually clean up test data afterwards.

---

## 📁 Project Structure

```text
frontend/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/          # Page components
│   ├── hooks/          # Custom React hooks
│   ├── lib/            # Utilities and configurations
│   └── main.tsx         # Root component
├── playwright/
│   ├── tests/          # E2E test files
│   ├── .auth/          # Authenticated session states
│   └── reports/        # Test reports (HTML)
├── public/             # Static assets
└── playwright.config.ts # Playwright configuration
```

---

## 🛠️ Available Scripts

| Command | Description |
|---------|-------------|
| `bun run dev` | Start development server |
| `bun run build` | Build for production |
| `bun run preview` | Preview production build locally |
| `bun run lint` | Run ESLint |
| `bunx playwright test` | Run E2E tests (manual) |
| `bunx playwright test --ui` | Open Playwright UI mode |
| `bunx playwright codegen` | Generate test code interactively |

---

## 🔧 Additional Configuration

### TypeScript

This project uses TypeScript with strict mode enabled. Configuration files:

- `tsconfig.json` - Base TypeScript config
- `tsconfig.app.json` - App-specific config
- `tsconfig.node.json` - Node/Vite config


### Tailwind CSS

Tailwind is configured via `tailwind.config.js`. Custom components are defined using `shadcn/ui`.

### Vite

Vite configuration is in `vite.config.ts`. It includes:

- React plugin
- Path aliases (`@/` → `src/`)
- Proxy configuration for backend API


---

## 🐛 Troubleshooting

**Port 5173 already in use?**

```bash
# Kill the process using the port (Windows)
netstat -ano | findstr :5173
taskkill /PID <PID> /F

# Kill the process using the port (Mac/Linux)
lsof -ti:5173 | xargs kill -9
```

**Playwright auth state missing?**

```bash
bunx playwright test --project=setup
```

**Environment variables not loading?**

- Ensure `.env.local` exists and has the correct format
- Restart the dev server after changing environment variables
- Vite only exposes variables prefixed with `VITE_`


---

## 📚 Documentation References

- [React Documentation](https://react.dev/)
- [Vite Documentation](https://vitejs.dev/)
- [Playwright Documentation](https://playwright.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Supabase Documentation](https://supabase.com/docs)
