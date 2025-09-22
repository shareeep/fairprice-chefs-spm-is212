import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Sparkles } from "lucide-react";

export default function Login() {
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
      <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-14 md:grid-cols-2 md:items-center">
        {/* Left: Welcome hero */}
       <div className="space-y-5 animate-in fade-in-0 slide-in-from-left-6 duration-700">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-black/10 text-fuchsia-600">
            <Sparkles className="h-6 w-6" />
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Welcome to <span className="bg-gradient-to-r from-fuchsia-600 to-rose-600 bg-clip-text text-transparent">Jira 2</span>!
          </h1>

          <p className="max-w-prose text-lg text-black/70">
            lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
          </p>

          <ul className="grid gap-2 text-sm text-black/60">
            <li> lorem ipsum </li>
            <li> lorem ipsum </li>
            <li> lorem ipsum </li>
          </ul>
        </div>

        {/* Right: Login card */}
        <div className="animate-in fade-in-0 slide-in-from-right-6 duration-700">
          <Card className="mx-auto w-full max-w-md backdrop-blur-md bg-white/40 border-white/60 shadow-xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-center text-2xl">Login / Register</CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="you@example.com" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" placeholder="••••••••" />
              </div>

              <div className="text-right">
                <a href="#" className="text-sm text-fuchsia-700 hover:underline">
                  Forgot password?
                </a>
              </div>

              <Button className="w-full">Continue</Button>

              <div className="pt-2 text-center text-sm text-black/60">
                Or login with
              </div>
              <div className="flex justify-center gap-3">
                <Button variant="outline" size="icon" aria-label="Login with Facebook">f</Button>
                <Button variant="outline" size="icon" aria-label="Login with Google">g</Button>
                <Button variant="outline" size="icon" aria-label="Login with LinkedIn">in</Button>
              </div>
            </CardContent>

            <CardFooter className="grid gap-2 text-center">
              <p className="text-sm text-black/70">
                New here? Just enter your email & password to create an account.
              </p>
              <p className="text-sm">
                Skip login?{" "}
                <Link to="/board" className="text-fuchsia-700 hover:underline">
                  Go to Task Board →
                </Link>
              </p>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
