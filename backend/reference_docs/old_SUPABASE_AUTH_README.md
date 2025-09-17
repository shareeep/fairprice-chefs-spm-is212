# FairPrice - React + Supabase Authentication

This project demonstrates a complete authentication system using React, Vite, and Supabase. It includes login, registration, protected routes, and a dashboard.

## 🚀 Getting Started

### Prerequisites

- [Bun](https://bun.sh/) package manager
- [Supabase](https://supabase.com/) account

### Installation

1. **Clone the repository** (if not already done)
2. **Install dependencies:**

   ```bash
   bun install
   ```

### Supabase Setup

1. **Create a Supabase Project:**
   - Go to [https://supabase.com/dashboard](https://supabase.com/dashboard)
   - Click "New project"
   - Fill in your project details
   - Wait for the project to be created

2. **Get your project credentials:**
   - In your Supabase dashboard, go to **Settings > API**
   - Copy the **Project URL** and **anon/public key**

3. **Configure environment variables:**
   - Open the `.env.local` file in your project root
   - Replace the placeholder values with your actual Supabase credentials:

   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

4. **Set up authentication in Supabase:**
   - In your Supabase dashboard, go to **Authentication > Settings**
   - Configure your site URL (e.g., `http://localhost:5173` for development)
   - Optionally configure email templates and providers

### Running the Application

1. **Start the development server:**

   ```bash
   bun run dev
   ```

2. **Open your browser:**
   - Navigate to `http://localhost:5173`
   - You should be redirected to the login page

## 📁 Project Structure

```bash
src/
├── components/
│   ├── Dashboard.tsx      # Main dashboard for authenticated users
│   ├── Login.tsx          # Login form component
│   ├── Register.tsx       # Registration form component
│   └── ProtectedRoute.tsx # Route wrapper for authentication
├── contexts/
│   ├── AuthContext.ts     # Authentication context definition
│   ├── AuthContext.tsx    # Authentication provider component
│   └── index.ts          # Context exports
├── hooks/
│   └── useAuth.ts        # Custom hook for authentication
├── lib/
│   └── supabase.ts       # Supabase client configuration
├── App.tsx               # Main application component with routing
├── auth.css              # Styles for authentication components
└── main.tsx              # Application entry point
```

## 🔐 Authentication Features

### Login (`/login`)

- Email and password authentication
- Form validation
- Error handling
- Automatic redirect to dashboard on success
- Link to registration page

### Registration (`/register`)

- Email and password signup
- Password confirmation
- Email verification (check your email after registration)
- Form validation and error handling
- Link to login page

### Dashboard (`/dashboard`)

- Protected route (requires authentication)
- User information display
- Sign out functionality
- Placeholder for your app features

### Protected Routes

- Automatic redirect to login for unauthenticated users
- Loading states during authentication checks
- Seamless user experience

## 🛠 How It Works

### Authentication Flow

1. **Initialization:**
   - The `AuthProvider` wraps the entire app
   - On load, it checks for an existing session
   - Sets up listeners for authentication state changes

2. **Login/Registration:**
   - Users can sign up or sign in through the respective forms
   - Supabase handles the authentication process
   - Email verification is required for new accounts

3. **Protected Access:**
   - The `ProtectedRoute` component checks authentication status
   - Unauthenticated users are redirected to login
   - Authenticated users can access protected pages

4. **State Management:**
   - The `useAuth` hook provides access to user state
   - Automatic updates when authentication state changes
   - Loading states during authentication checks

### Key Components

- **AuthContext**: Manages authentication state globally
- **useAuth**: Custom hook for accessing auth state and methods
- **ProtectedRoute**: Wrapper for routes that require authentication
- **Supabase Client**: Configured client for Supabase operations

## 🔧 Customization

### Adding New Features

1. **Database Tables:**
   - Create tables in your Supabase dashboard
   - Set up Row Level Security (RLS) policies
   - Use the Supabase client to interact with your data

2. **Additional Auth Methods:**
   - Add social login providers in Supabase settings
   - Implement provider-specific login buttons
   - Update the AuthContext with new methods

3. **User Profiles:**
   - Create a profiles table linked to auth.users
   - Add profile management to the dashboard
   - Implement profile update functionality

### Styling

- Modify `auth.css` for authentication pages
- Update `App.css` for general styling
- Add component-specific CSS files as needed

## 🔒 Security Best Practices

1. **Environment Variables:**
   - Never commit `.env.local` to version control
   - Use different projects for development and production
   - Regularly rotate your Supabase keys

2. **Row Level Security:**
   - Enable RLS on all database tables
   - Create policies that restrict data access
   - Test your policies thoroughly

3. **Email Verification:**
   - Require email verification for new accounts
   - Handle unverified users appropriately
   - Set up proper email templates

## 📚 Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [React Router Documentation](https://reactrouter.com/)
- [Vite Documentation](https://vitejs.dev/)
- [Bun Documentation](https://bun.sh/docs)

## 🐛 Troubleshooting

### Common Issues

1. **Environment Variables Not Loading:**
   - Ensure `.env.local` is in the project root
   - Restart the development server after changes
   - Check that variables start with `VITE_`

2. **Supabase Connection Issues:**
   - Verify your project URL and API key
   - Check your project status in Supabase dashboard
   - Ensure your project isn't paused

3. **Email Verification Issues:**
   - Check your email spam folder
   - Verify site URL in Supabase settings
   - Check authentication settings

4. **Build Issues:**
   - Clear node_modules and reinstall: `rm -rf node_modules && bun install`
   - Check for TypeScript errors
   - Ensure all dependencies are installed

## 🚀 Next Steps

Now that you have authentication set up, you can:

1. **Add Database Tables:** Create tables for your app's data
2. **Implement Features:** Build your app's core functionality
3. **Add User Profiles:** Extend user management capabilities
4. **Deploy:** Deploy to Vercel, Netlify, or your preferred platform
5. **Scale:** Add real-time features, file storage, and more

Happy coding! 🎉
