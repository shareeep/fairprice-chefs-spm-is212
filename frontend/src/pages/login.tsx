import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();

  // Redirect if already logged in
  useEffect(() => {
    if (user && !loading) {
      navigate("/home");
      // sessionStorage.setItem("userId",user.id)
    }
  }, [user, loading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const result = await login(email, password);
    if (result.error) {
      setError(result.error);
    }
    // Navigation is handled by the useEffect above when user state changes
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-gradient-to-br from-pink-100 via-rose-100 to-orange-100">
      {/* Decorative animated blobs */}
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-pink-300/40 blur-3xl animate-pulse"
        style={{ animationDuration: "3.5s" }}
      />
      <div
        className="pointer-events-none absolute right-[-60px] top-20 h-96 w-96 rounded-full bg-fuchsia-300/30 blur-3xl animate-pulse"
        style={{ animationDelay: "0.4s", animationDuration: "4.2s" }}
      />
      <div
        className="pointer-events-none absolute bottom-[-80px] left-1/3 h-[28rem] w-[28rem] rounded-full bg-amber-300/30 blur-3xl animate-pulse"
        style={{ animationDelay: "0.8s", animationDuration: "4.8s" }}
      />

      {/* Content container */}
      <div className="relative mx-auto flex max-w-6xl items-center gap-8 px-6 py-8 md:grid md:grid-cols-2 min-h-dvh">
        {/* Left: Welcome hero */}
        <div className="space-y-5 animate-in fade-in-0 slide-in-from-left-6 duration-700">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Welcome to{" "}
            <span className="bg-gradient-to-r from-fuchsia-600 to-rose-600 bg-clip-text text-transparent">
              FairPrice SPM
            </span>
            !
          </h1>

          <p className="max-w-prose text-lg text-black/70">
            Streamline your project management with our comprehensive solution
            designed for efficiency and collaboration.
          </p>

          <ul className="grid gap-2 text-sm text-black/60">
            <li>✨ Intuitive project tracking and management</li>
            <li>🚀 Real-time collaboration features</li>
            <li>📊 Advanced analytics and reporting</li>
          </ul>
        </div>

        {/* Right: Login card */}
        <div className="animate-in fade-in-0 slide-in-from-right-6 duration-700">
          <Card className="mx-auto w-full max-w-md backdrop-blur-md bg-white/40 border-white/60 shadow-xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-center text-2xl">Sign In</CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@fairprice.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                {error && (
                  <div className="text-sm text-red-600 bg-red-50/80 p-3 rounded-md border border-red-200/60 backdrop-blur-sm">
                    {error}
                  </div>
                )}

                <div className="text-right">
                  <a
                    href="#"
                    className="text-sm text-fuchsia-700 hover:underline"
                  >
                    Forgot password?
                  </a>
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Signing in..." : "Continue"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Login;
