import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for FairPrice SPM E2E tests
 * All Playwright files organized in ./playwright/ directory
 * See https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  // Look for test files in the "playwright/tests" directory
  testDir: './playwright/tests',
  
  // Output directories - keep everything in playwright/
  outputDir: './playwright/results',
  
  // Run tests in files in parallel
  fullyParallel: true,
  
  // Fail the build on CI if you accidentally left test.only in the source code
  forbidOnly: !!process.env.CI,
  
  // Retry on CI only
  retries: process.env.CI ? 2 : 0,
  
  // Opt out of parallel tests on CI
  workers: process.env.CI ? 1 : undefined,
  
  // Reporter to use
  reporter: [
    ['html', { outputFolder: './playwright/reports' }],
    ['list'],
  ],
  
  // Shared settings for all the projects below
  use: {
    // Base URL to use in actions like `await page.goto('/')`
    baseURL: 'http://localhost:5173',
    
    // Collect trace when retrying the failed test
    trace: 'on-first-retry',
    
    // Screenshot on failure
    screenshot: 'only-on-failure',
    
    // Video on failure
    video: 'retain-on-failure',
  },

  // Configure projects for major browsers
  projects: [
    // Setup project - runs first to authenticate all users
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    
    // Authenticated browser tests (Manager) - CHROMIUM ONLY for faster testing
    {
      name: 'chromium',
      use: { 
        ...devices['Desktop Chrome'],
        // Default to manager auth state
        storageState: './playwright/.auth/manager.json',
      },
      dependencies: ['setup'],
    },

    // Uncomment these to test on multiple browsers (will create duplicate projects)
    // {
    //   name: 'firefox',
    //   use: { 
    //     ...devices['Desktop Firefox'],
    //     // Default to manager auth state
    //     storageState: './playwright/.auth/manager.json',
    //   },
    //   dependencies: ['setup'],
    // },

    // {
    //   name: 'webkit',
    //   use: { 
    //     ...devices['Desktop Safari'],
    //     // Default to manager auth state
    //     storageState: './playwright/.auth/manager.json',
    //   },
    //   dependencies: ['setup'],
    // },

    // Test against mobile viewports
    // {
    //   name: 'Mobile Chrome',
    //   use: { 
    //     ...devices['Pixel 5'],
    //     storageState: './playwright/.auth/manager.json',
    //   },
    //   dependencies: ['setup'],
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { 
    //     ...devices['iPhone 12'],
    //     storageState: './playwright/.auth/manager.json',
    //   },
    //   dependencies: ['setup'],
    // },
  ],

  // Run your local dev server before starting the tests
  webServer: {
    command: 'bun run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
