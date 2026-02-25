import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import Logo from "@/components/Logo";
import { supabase } from "@/lib/supabase";
import { Loader2 } from "lucide-react";

export default function AuthPage() {
  const [location] = useLocation();
  const isLogin = location === "/login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();
  const { toast } = useToast();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast({ title: "Welcome back!", description: "You've been signed in." });
        navigate("/dashboard");
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: "https://paadie.com/auth/callback",
          },
        });
        if (error) throw error;

        const user = data.user;
        if (user) {
          const { error: profileErr } = await supabase
            .from("profiles")
            .insert({
              id: user.id,
              username: username.trim() || null,
              reliability_score: 100,
              tier: 1,
              is_banned: false,
            });

          if (profileErr) throw profileErr;
        }

        toast({
          title: "Account created",
          description: "If email verification is enabled, check your inbox.",
        });
        navigate("/dashboard");
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F9FC] px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <Logo size="md" />
          </div>
          <CardTitle className="text-2xl font-bold" data-testid="text-auth-title">
            {isLogin ? "Sign in to PAADIE" : "Create your PAADIE account"}
          </CardTitle>
          <CardDescription>
            {isLogin
              ? "Enter your credentials to access your account."
              : "Join structured savings pools built on trust."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Optional for now"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  data-testid="input-username"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                data-testid="input-email"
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
                minLength={6}
                autoComplete={isLogin ? "current-password" : "new-password"}
                data-testid="input-password"
              />
            </div>
            <Button type="submit" className="w-full h-12 text-base" disabled={loading} data-testid="button-submit-auth">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLogin ? "Sign In" : "Create Account"}
            </Button>
          </form>
          <div className="mt-6 text-center text-sm text-muted-foreground">
            {isLogin ? (
              <p>
                Don't have an account?{" "}
                <a href="/signup" className="text-primary font-medium hover:underline" data-testid="link-signup">
                  Sign up
                </a>
              </p>
            ) : (
              <p>
                Already have an account?{" "}
                <a href="/login" className="text-primary font-medium hover:underline" data-testid="link-login">
                  Sign in
                </a>
              </p>
            )}
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            By continuing, you agree to the{" "}
            <a href="/terms" className="underline hover:text-primary" data-testid="link-terms-auth">
              Terms of Service
            </a>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
